// =============================================
// SMART ATTENDANCE SYSTEM - COMPLETE BACKEND
// Run with: node server.js
// =============================================

const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Database connection - CHANGE PASSWORD HERE
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root123',  // CHANGE THIS to your MySQL password
    database: 'smart_attendance'
});

// Connect to database
db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err);
        process.exit(1);
    }
    console.log('✅ Connected to MySQL database!');
    
    // Clean up stale sessions on startup
    db.query('CALL cleanup_stale_sessions()', (err) => {
        if (err) console.log('Note: cleanup_stale_sessions procedure not yet created');
    });
});

// =============================================
// CHECK-IN API (First Scan - Student Enters)
// =============================================
app.post('/api/checkin', (req, res) => {
    const { qr_data, hall_number } = req.body;
    
    if (!qr_data || !hall_number) {
        return res.status(400).json({ success: false, message: 'Missing qr_data or hall_number' });
    }
    
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 8);
    const currentDate = now.toISOString().slice(0, 10);
    
    console.log(`[CHECK-IN] QR: ${qr_data}, Hall: ${hall_number}, Time: ${currentTime}`);
    
    // Check for lecture overrides first
    const overrideQuery = `
        SELECT lo.new_start_time, lo.new_end_time, lo.new_hall_number, lo.status,
               l.lecture_id, l.subject_name, l.start_time as original_start, 
               l.end_time as original_end, l.required_duration_minutes
        FROM lecture_overrides lo
        JOIN lectures l ON lo.original_lecture_id = l.lecture_id
        WHERE lo.override_date = ? 
        AND (lo.new_hall_number = ? OR l.hall_number = ?)
        AND lo.status != 'cancelled'
    `;
    
    db.query(overrideQuery, [currentDate, hall_number, hall_number], (err, overrides) => {
        if (err) {
            console.error('Override query error:', err);
            return res.json({ success: false, message: 'Database error' });
        }
        
        if (overrides && overrides.length > 0) {
            const override = overrides[0];
            const lectureData = {
                lecture_id: override.lecture_id,
                subject_name: override.subject_name,
                start_time: override.new_start_time || override.original_start,
                end_time: override.new_end_time || override.original_end,
                hall_number: override.new_hall_number || hall_number,
                required_duration_minutes: override.required_duration_minutes
            };
            processCheckIn(lectureData, qr_data, currentTime, res);
        } else {
            // Check normal schedule
            const lectureQuery = `
                SELECT lecture_id, subject_name, start_time, end_time, required_duration_minutes
                FROM lectures
                WHERE hall_number = ? 
                AND lecture_date = ?
                AND start_time <= ?
                AND end_time >= ?
                AND status = 'upcoming'
            `;
            
            db.query(lectureQuery, [hall_number, currentDate, currentTime, currentTime], (err, lectures) => {
                if (err) {
                    console.error('Lecture query error:', err);
                    return res.json({ success: false, message: 'Database error' });
                }
                
                if (lectures.length === 0) {
                    return res.json({ success: false, message: 'No active lecture in this hall' });
                }
                
                processCheckIn(lectures[0], qr_data, currentTime, res);
            });
        }
    });
});

function processCheckIn(lecture, qr_data, currentTime, res) {
    // Find student
    db.query('SELECT student_id, name FROM students WHERE qr_code_data = ?', [qr_data], (err, students) => {
        if (err) {
            console.error('Student query error:', err);
            return res.json({ success: false, message: 'Database error' });
        }
        
        if (students.length === 0) {
            return res.json({ success: false, message: 'Student not found' });
        }
        
        const student = students[0];
        
        // Check if already checked in (active session exists)
        db.query('SELECT * FROM active_sessions WHERE student_id = ? AND lecture_id = ?', 
            [student.student_id, lecture.lecture_id], (err, existing) => {
            
            if (existing && existing.length > 0) {
                return res.json({ 
                    success: false, 
                    message: `${student.name} is already checked in to ${lecture.subject_name}` 
                });
            }
            
            // Check if already has attendance record for this lecture
            db.query('SELECT * FROM attendance WHERE student_id = ? AND lecture_id = ? AND check_out_time IS NOT NULL',
                [student.student_id, lecture.lecture_id], (err, completed) => {
                
                if (completed && completed.length > 0) {
                    return res.json({ 
                        success: false, 
                        message: `${student.name} has already completed this lecture` 
                    });
                }
                
                // Create active session
                db.query('INSERT INTO active_sessions (student_id, lecture_id, hall_number) VALUES (?, ?, ?)',
                    [student.student_id, lecture.lecture_id, lecture.hall_number], (err) => {
                    
                    if (err) {
                        console.error('Session insert error:', err);
                        return res.json({ success: false, message: 'Failed to check in' });
                    }
                    
                    // Record in attendance table with check_in_time
                    db.query(`INSERT INTO attendance (student_id, lecture_id, check_in_time, attendance_date, status) 
                             VALUES (?, ?, NOW(), CURDATE(), 'checked_in')`,
                        [student.student_id, lecture.lecture_id], (err) => {
                        
                        if (err) {
                            console.error('Attendance insert error:', err);
                        }
                        
                        const isLate = currentTime > lecture.start_time;
                        const lateMessage = isLate ? ' (Late arrival)' : '';
                        
                        res.json({
                            success: true,
                            student_name: student.name,
                            student_id: student.student_id,
                            subject: lecture.subject_name,
                            hall: lecture.hall_number,
                            action: 'check_in',
                            check_in_time: currentTime,
                            message: `✅ Welcome ${student.name}! Checked in to ${lecture.subject_name} at ${currentTime}${lateMessage}`
                        });
                    });
                });
            });
        });
    });
}

// =============================================
// CHECK-OUT API (Second Scan - Student Leaves)
// =============================================
app.post('/api/checkout', (req, res) => {
    const { qr_data, hall_number } = req.body;
    
    if (!qr_data || !hall_number) {
        return res.status(400).json({ success: false, message: 'Missing qr_data or hall_number' });
    }
    
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 8);
    
    console.log(`[CHECK-OUT] QR: ${qr_data}, Hall: ${hall_number}, Time: ${currentTime}`);
    
    db.query('SELECT student_id, name FROM students WHERE qr_code_data = ?', [qr_data], (err, students) => {
        if (err || students.length === 0) {
            return res.json({ success: false, message: 'Student not found' });
        }
        
        const student = students[0];
        
        // Find active session
        db.query(`SELECT as.*, l.required_duration_minutes, l.subject_name, l.start_time, l.end_time
                 FROM active_sessions as
                 JOIN lectures l ON as.lecture_id = l.lecture_id
                 WHERE as.student_id = ? AND as.hall_number = ?`,
            [student.student_id, hall_number], (err, sessions) => {
            
            if (err) {
                console.error('Session query error:', err);
                return res.json({ success: false, message: 'Database error' });
            }
            
            if (sessions.length === 0) {
                return res.json({ 
                    success: false, 
                    message: `${student.name} has no active check-in. Please check in first.` 
                });
            }
            
            const session = sessions[0];
            const checkInTime = new Date(session.check_in_time);
            const durationMinutes = Math.floor((now - checkInTime) / 60000);
            const requiredDuration = session.required_duration_minutes || 60;
            
            // Determine status based on duration
            let status = 'partial';
            let statusMessage = '';
            
            if (durationMinutes >= requiredDuration) {
                status = 'attended';
                statusMessage = `attended the full lecture (${durationMinutes} minutes)`;
            } else if (durationMinutes >= requiredDuration * 0.5) {
                status = 'partial';
                statusMessage = `stayed for ${durationMinutes} minutes (partial attendance)`;
            } else {
                status = 'left_early';
                statusMessage = `left early after only ${durationMinutes} minutes`;
            }
            
            // Update attendance record
            db.query(`UPDATE attendance 
                     SET check_out_time = NOW(), 
                         duration_minutes = ?,
                         status = ?
                     WHERE student_id = ? AND lecture_id = ? AND check_out_time IS NULL`,
                [durationMinutes, status, student.student_id, session.lecture_id], (err) => {
                
                if (err) {
                    console.error('Attendance update error:', err);
                }
                
                // Remove active session
                db.query('DELETE FROM active_sessions WHERE session_id = ?', [session.session_id], (err) => {
                    
                    const icon = status === 'attended' ? '✅' : '⚠️';
                    
                    res.json({
                        success: true,
                        student_name: student.name,
                        student_id: student.student_id,
                        subject: session.subject_name,
                        action: 'check_out',
                        check_in_time: session.check_in_time,
                        check_out_time: currentTime,
                        duration_minutes: durationMinutes,
                        required_minutes: requiredDuration,
                        status: status,
                        message: `${icon} ${student.name} ${statusMessage}`
                    });
                });
            });
        });
    });
});

// =============================================
// DOCTOR DASHBOARD APIs
// =============================================

// Cancel today's lecture
app.post('/api/doctor/cancel-lecture', (req, res) => {
    const { lecture_id, cancel_reason } = req.body;
    const today = new Date().toISOString().slice(0, 10);
    
    console.log(`[DOCTOR] Cancelling lecture ${lecture_id} for ${today}`);
    
    // Check if there's already an override
    db.query('SELECT * FROM lecture_overrides WHERE original_lecture_id = ? AND override_date = ?',
        [lecture_id, today], (err, existing) => {
        
        if (existing && existing.length > 0) {
            return res.json({ success: false, message: 'This lecture already has an override for today' });
        }
        
        db.query(`INSERT INTO lecture_overrides (original_lecture_id, override_date, status, is_permanent)
                 VALUES (?, ?, 'cancelled', FALSE)`,
            [lecture_id, today], (err) => {
            
            if (err) {
                console.error('Cancel insert error:', err);
                return res.json({ success: false, message: 'Failed to cancel lecture' });
            }
            
            // Update lecture status
            db.query('UPDATE lectures SET status = "cancelled" WHERE lecture_id = ? AND lecture_date = ?',
                [lecture_id, today], (err) => {
                
                res.json({ success: true, message: 'Lecture cancelled for today' });
            });
        });
    });
});

// Reschedule lecture
app.post('/api/doctor/reschedule-lecture', (req, res) => {
    const { lecture_id, new_start_time, new_end_time, new_hall_number, is_permanent, override_date } = req.body;
    const targetDate = override_date || new Date().toISOString().slice(0, 10);
    
    console.log(`[DOCTOR] Rescheduling lecture ${lecture_id} to ${new_start_time}-${new_end_time} in ${new_hall_number}`);
    
    // Check for conflicts with other lectures in the same hall
    const conflictQuery = `
        SELECT l.lecture_id, l.subject_name, l.start_time, l.end_time
        FROM lectures l
        WHERE l.hall_number = ? 
        AND l.lecture_date = ?
        AND l.lecture_id != ?
        AND l.status != 'cancelled'
        AND (
            (l.start_time <= ? AND l.end_time > ?) OR
            (l.start_time < ? AND l.end_time >= ?) OR
            (l.start_time >= ? AND l.end_time <= ?)
        )
    `;
    
    db.query(conflictQuery, [new_hall_number, targetDate, lecture_id, new_end_time, new_start_time, 
                             new_end_time, new_start_time, new_start_time, new_end_time], 
        (err, conflicts) => {
        
        if (conflicts && conflicts.length > 0) {
            return res.json({ 
                success: false, 
                message: `Cannot reschedule! Conflict with ${conflicts[0].subject_name} at ${conflicts[0].start_time}` 
            });
        }
        
        // Check if override already exists
        db.query('SELECT * FROM lecture_overrides WHERE original_lecture_id = ? AND override_date = ?',
            [lecture_id, targetDate], (err, existing) => {
            
            if (existing && existing.length > 0) {
                // Update existing override
                db.query(`UPDATE lecture_overrides 
                         SET new_start_time = ?, new_end_time = ?, new_hall_number = ?, status = 'rescheduled'
                         WHERE original_lecture_id = ? AND override_date = ?`,
                    [new_start_time, new_end_time, new_hall_number, lecture_id, targetDate], (err) => {
                    
                    if (err) {
                        console.error('Override update error:', err);
                        return res.json({ success: false, message: 'Failed to update override' });
                    }
                    
                    res.json({ success: true, message: 'Lecture rescheduled (updated existing override)' });
                });
            } else {
                // Create new override
                db.query(`INSERT INTO lecture_overrides 
                         (original_lecture_id, override_date, new_start_time, new_end_time, new_hall_number, status, is_permanent)
                         VALUES (?, ?, ?, ?, ?, 'rescheduled', ?)`,
                    [lecture_id, targetDate, new_start_time, new_end_time, new_hall_number, is_permanent || false], (err) => {
                    
                    if (err) {
                        console.error('Override insert error:', err);
                        return res.json({ success: false, message: 'Failed to create override' });
                    }
                    
                    // Also update the lecture status for today
                    db.query('UPDATE lectures SET start_time = ?, end_time = ?, hall_number = ? WHERE lecture_id = ? AND lecture_date = ?',
                        [new_start_time, new_end_time, new_hall_number, lecture_id, targetDate], (err) => {
                        // Non-critical, ignore error
                    });
                    
                    res.json({ success: true, message: `Lecture rescheduled ${is_permanent ? 'permanently' : 'for today'}` });
                });
            }
        });
    });
});

// Get all lectures for a specific date (Doctor view)
app.get('/api/doctor/lectures/:date', (req, res) => {
    const date = req.params.date;
    
    const query = `
        SELECT l.lecture_id, l.subject_name, l.hall_number, l.start_time, l.end_time, l.status,
               lo.new_start_time, lo.new_end_time, lo.new_hall_number, lo.status as override_status
        FROM lectures l
        LEFT JOIN lecture_overrides lo ON l.lecture_id = lo.original_lecture_id AND lo.override_date = ?
        WHERE l.lecture_date = ?
        ORDER BY l.start_time
    `;
    
    db.query(query, [date, date], (err, results) => {
        if (err) {
            console.error('Lectures query error:', err);
            return res.json([]);
        }
        res.json(results || []);
    });
});

// Get active sessions in a hall
app.get('/api/active-sessions/:hall_number', (req, res) => {
    const query = `
        SELECT s.name, s.student_id, as.check_in_time, 
               TIMESTAMPDIFF(MINUTE, as.check_in_time, NOW()) as duration_minutes
        FROM active_sessions as
        JOIN students s ON as.student_id = s.student_id
        WHERE as.hall_number = ?
    `;
    
    db.query(query, [req.params.hall_number], (err, results) => {
        if (err) {
            console.error('Active sessions error:', err);
            return res.json([]);
        }
        res.json(results || []);
    });
});

// =============================================
// ADMIN DASHBOARD APIs
// =============================================

// Get today's attendance with duration
app.get('/api/attendance/today', (req, res) => {
    const query = `
        SELECT 
            s.name AS student_name,
            s.student_id,
            l.subject_name,
            l.hall_number,
            a.status,
            a.check_in_time,
            a.check_out_time,
            a.duration_minutes,
            CASE 
                WHEN a.duration_minutes >= l.required_duration_minutes THEN 'Full'
                WHEN a.duration_minutes IS NULL THEN 'Not checked out'
                ELSE 'Partial'
            END as attendance_quality
        FROM attendance a
        JOIN students s ON a.student_id = s.student_id
        JOIN lectures l ON a.lecture_id = l.lecture_id
        WHERE a.attendance_date = CURDATE()
        ORDER BY a.check_in_time DESC
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Attendance query error:', err);
            return res.json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// Get all students
app.get('/api/students', (req, res) => {
    db.query('SELECT student_id, name, email, department FROM students ORDER BY name', (err, results) => {
        if (err) {
            console.error('Students query error:', err);
            return res.json([]);
        }
        res.json(results);
    });
});

// Get attendance summary for today
app.get('/api/attendance/summary', (req, res) => {
    const query = `
        SELECT 
            COUNT(DISTINCT a.student_id) as total_checked_in,
            SUM(CASE WHEN a.status = 'attended' THEN 1 ELSE 0 END) as fully_attended,
            SUM(CASE WHEN a.status = 'partial' THEN 1 ELSE 0 END) as partial_attendance,
            SUM(CASE WHEN a.status = 'checked_in' THEN 1 ELSE 0 END) as still_inside,
            (SELECT COUNT(*) FROM students) as total_students
        FROM attendance a
        WHERE a.attendance_date = CURDATE()
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Summary query error:', err);
            return res.json({});
        }
        res.json(results[0] || {});
    });
});

// Export to CSV
app.get('/api/attendance/today/export', (req, res) => {
    const query = `
        SELECT 
            s.name AS 'Student Name',
            s.student_id AS 'ID',
            s.department AS 'Department',
            l.subject_name AS 'Subject',
            l.hall_number AS 'Hall',
            a.status AS 'Status',
            a.check_in_time AS 'Check In Time',
            a.check_out_time AS 'Check Out Time',
            a.duration_minutes AS 'Minutes Stayed'
        FROM attendance a
        JOIN students s ON a.student_id = s.student_id
        JOIN lectures l ON a.lecture_id = l.lecture_id
        WHERE a.attendance_date = CURDATE()
        ORDER BY l.start_time, s.name
    `;
    
    db.query(query, (err, results) => {
        if (err || !results || results.length === 0) {
            return res.status(404).json({ error: 'No data available for export' });
        }
        
        const headers = Object.keys(results[0]);
        const csv = [
            headers.join(','),
            ...results.map(row => headers.map(h => `"${(row[h] || '').toString().replace(/"/g, '""')}"`).join(','))
        ].join('\n');
        
        res.header('Content-Type', 'text/csv');
        res.attachment(`attendance_${new Date().toISOString().slice(0,10)}.csv`);
        res.send(csv);
    });
});

// =============================================
// UTILITY APIs
// =============================================

// Generate today's lectures (run this daily or on demand)
app.post('/api/generate-lectures', (req, res) => {
    db.query('CALL generate_todays_lectures()', (err, result) => {
        if (err) {
            console.error('Generate lectures error:', err);
            return res.json({ success: false, message: 'Failed to generate lectures' });
        }
        res.json({ success: true, message: 'Today\'s lectures generated successfully' });
    });
});

// Get current active sessions count
app.get('/api/active-count', (req, res) => {
    db.query('SELECT hall_number, COUNT(*) as count FROM active_sessions GROUP BY hall_number', (err, results) => {
        if (err) return res.json([]);
        res.json(results);
    });
});

// =============================================
// START SERVER
// =============================================

app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║     SMART ATTENDANCE SYSTEM - BACKEND RUNNING              ║
╠════════════════════════════════════════════════════════════╣
║  Server: http://localhost:${PORT}                            ║
╠════════════════════════════════════════════════════════════╣
║  APIs:                                                     ║
║    POST   /api/checkin           - Student enters          ║
║    POST   /api/checkout          - Student leaves          ║
║    GET    /api/attendance/today  - Today's attendance      ║
║    GET    /api/students          - All students            ║
║    POST   /api/generate-lectures - Generate lectures       ║
║    GET    /api/active-sessions/:hall - Active students     ║
║    POST   /api/doctor/cancel-lecture - Cancel lecture      ║
║    POST   /api/doctor/reschedule-lecture - Reschedule      ║
║    GET    /api/doctor/lectures/:date - Lectures for date   ║
╚════════════════════════════════════════════════════════════╝
    `);
});