CREATE DATABASE  IF NOT EXISTS `smart_attendance` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `smart_attendance`;
-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: smart_attendance
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `active_sessions`
--

DROP TABLE IF EXISTS `active_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `active_sessions` (
  `session_id` int NOT NULL AUTO_INCREMENT,
  `student_id` varchar(20) NOT NULL,
  `lecture_id` int NOT NULL,
  `check_in_time` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `hall_number` varchar(10) NOT NULL,
  PRIMARY KEY (`session_id`),
  KEY `lecture_id` (`lecture_id`),
  KEY `idx_active_session` (`student_id`,`lecture_id`,`check_in_time`),
  CONSTRAINT `active_sessions_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`) ON DELETE CASCADE,
  CONSTRAINT `active_sessions_ibfk_2` FOREIGN KEY (`lecture_id`) REFERENCES `lectures` (`lecture_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `active_sessions`
--

LOCK TABLES `active_sessions` WRITE;
/*!40000 ALTER TABLE `active_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `active_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `attendance`
--

DROP TABLE IF EXISTS `attendance`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attendance` (
  `attendance_id` int NOT NULL AUTO_INCREMENT,
  `student_id` varchar(20) NOT NULL,
  `lecture_id` int NOT NULL,
  `scan_time` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `attendance_date` date DEFAULT NULL,
  `status` enum('present','late','absent','excused','partial','attended','checked_in') DEFAULT 'present',
  `verified_by_esp` tinyint(1) DEFAULT '1',
  `check_in_time` timestamp NULL DEFAULT NULL,
  `check_out_time` timestamp NULL DEFAULT NULL,
  `duration_minutes` int DEFAULT NULL,
  PRIMARY KEY (`attendance_id`),
  KEY `idx_attendance_student` (`student_id`),
  KEY `idx_attendance_lecture` (`lecture_id`),
  KEY `idx_attendance_date` (`attendance_date`),
  CONSTRAINT `attendance_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`),
  CONSTRAINT `attendance_ibfk_2` FOREIGN KEY (`lecture_id`) REFERENCES `lectures` (`lecture_id`)
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attendance`
--

LOCK TABLES `attendance` WRITE;
/*!40000 ALTER TABLE `attendance` DISABLE KEYS */;
INSERT INTO `attendance` VALUES (22,'S006',20,'2026-04-08 22:30:58','2026-04-09','attended',1,'2026-04-09 10:55:00','2026-04-09 12:25:00',90),(23,'S007',20,'2026-04-08 22:30:58','2026-04-09','attended',1,'2026-04-09 11:20:00','2026-04-09 12:28:00',68),(24,'S008',20,'2026-04-08 22:30:58','2026-04-09','partial',1,'2026-04-09 11:00:00','2026-04-09 11:40:00',40),(25,'S009',20,'2026-04-08 22:30:58','2026-04-09','checked_in',1,'2026-04-09 10:50:00',NULL,NULL);
/*!40000 ALTER TABLE `attendance` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `lecture_overrides`
--

DROP TABLE IF EXISTS `lecture_overrides`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lecture_overrides` (
  `override_id` int NOT NULL AUTO_INCREMENT,
  `original_lecture_id` int NOT NULL,
  `override_date` date NOT NULL,
  `new_start_time` time DEFAULT NULL,
  `new_end_time` time DEFAULT NULL,
  `new_hall_number` varchar(10) DEFAULT NULL,
  `status` enum('cancelled','rescheduled','hall_changed') NOT NULL,
  `is_permanent` tinyint(1) DEFAULT '0',
  `created_by` varchar(50) DEFAULT 'doctor',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`override_id`),
  KEY `original_lecture_id` (`original_lecture_id`),
  KEY `idx_override_date` (`override_date`,`original_lecture_id`),
  CONSTRAINT `lecture_overrides_ibfk_1` FOREIGN KEY (`original_lecture_id`) REFERENCES `lectures` (`lecture_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lecture_overrides`
--

LOCK TABLES `lecture_overrides` WRITE;
/*!40000 ALTER TABLE `lecture_overrides` DISABLE KEYS */;
/*!40000 ALTER TABLE `lecture_overrides` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `lectures`
--

DROP TABLE IF EXISTS `lectures`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lectures` (
  `lecture_id` int NOT NULL AUTO_INCREMENT,
  `schedule_id` int DEFAULT NULL,
  `subject_name` varchar(100) NOT NULL,
  `hall_number` varchar(10) NOT NULL,
  `lecture_date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `status` enum('upcoming','ongoing','completed','cancelled') DEFAULT 'upcoming',
  `required_duration_minutes` int DEFAULT '60',
  `grace_period_minutes` int DEFAULT '15',
  PRIMARY KEY (`lecture_id`),
  KEY `schedule_id` (`schedule_id`),
  KEY `idx_lectures_date_time` (`lecture_date`,`start_time`,`end_time`),
  CONSTRAINT `lectures_ibfk_1` FOREIGN KEY (`schedule_id`) REFERENCES `schedule` (`schedule_id`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lectures`
--

LOCK TABLES `lectures` WRITE;
/*!40000 ALTER TABLE `lectures` DISABLE KEYS */;
INSERT INTO `lectures` VALUES (19,19,'Artificial Intelligence','Hall 1','2026-04-09','09:00:00','10:30:00','ongoing',60,15),(20,28,'Computer Science','Hall 1','2026-04-09','09:00:00','10:30:00','ongoing',60,15),(21,35,'Computer Science','Hall 1','2026-04-09','09:00:00','10:30:00','ongoing',60,15),(22,42,'Computer Science','Hall 1','2026-04-09','09:00:00','10:30:00','ongoing',60,15),(23,20,'Software Engineering','Hall 2','2026-04-09','10:45:00','12:15:00','ongoing',60,15),(24,21,'Computer Science','Hall 1','2026-04-09','13:00:00','14:30:00','ongoing',60,15);
/*!40000 ALTER TABLE `lectures` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `schedule`
--

DROP TABLE IF EXISTS `schedule`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `schedule` (
  `schedule_id` int NOT NULL AUTO_INCREMENT,
  `day_of_week` enum('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday') NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `hall_number` varchar(10) NOT NULL,
  `subject_name` varchar(100) NOT NULL,
  `instructor_name` varchar(100) DEFAULT NULL,
  `semester` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`schedule_id`),
  KEY `idx_schedule_day_time` (`day_of_week`,`start_time`)
) ENGINE=InnoDB AUTO_INCREMENT=43 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `schedule`
--

LOCK TABLES `schedule` WRITE;
/*!40000 ALTER TABLE `schedule` DISABLE KEYS */;
INSERT INTO `schedule` VALUES (10,'Monday','09:00:00','10:30:00','Hall 1','Mathematics','Dr. Ahmed Hassan',NULL),(11,'Monday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah Kamel',NULL),(12,'Monday','13:00:00','14:30:00','Hall 1','Computer Science','Dr. Omar Farouk',NULL),(13,'Tuesday','09:00:00','10:30:00','Hall 1','Database Systems','Prof. John Doe',NULL),(14,'Tuesday','10:45:00','12:15:00','Hall 3','Operating Systems','Dr. Mohamed Ali',NULL),(15,'Tuesday','13:00:00','14:30:00','Hall 2','Mathematics','Dr. Ahmed Hassan',NULL),(16,'Wednesday','09:00:00','10:30:00','Hall 2','Physics','Prof. Sarah Kamel',NULL),(17,'Wednesday','10:45:00','12:15:00','Hall 1','Data Structures','Dr. Omar Farouk',NULL),(18,'Wednesday','13:00:00','14:30:00','Hall 3','Computer Networks','Prof. John Doe',NULL),(19,'Thursday','09:00:00','10:30:00','Hall 1','Artificial Intelligence','Dr. Mohamed Ali',NULL),(20,'Thursday','10:45:00','12:15:00','Hall 2','Software Engineering','Prof. Sarah Kamel',NULL),(21,'Thursday','13:00:00','14:30:00','Hall 1','Computer Science','Dr. Omar Farouk',NULL),(22,'Monday','09:00:00','10:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(23,'Monday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(24,'Monday','13:00:00','14:30:00','Hall 1','Computer Science','Dr. Omar',NULL),(25,'Tuesday','09:00:00','10:30:00','Hall 1','Database Systems','Prof. John',NULL),(26,'Tuesday','13:00:00','14:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(27,'Wednesday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(28,'Thursday','09:00:00','10:30:00','Hall 1','Computer Science','Dr. Omar',NULL),(29,'Monday','09:00:00','10:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(30,'Monday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(31,'Monday','13:00:00','14:30:00','Hall 1','Computer Science','Dr. Omar',NULL),(32,'Tuesday','09:00:00','10:30:00','Hall 1','Database Systems','Prof. John',NULL),(33,'Tuesday','13:00:00','14:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(34,'Wednesday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(35,'Thursday','09:00:00','10:30:00','Hall 1','Computer Science','Dr. Omar',NULL),(36,'Monday','09:00:00','10:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(37,'Monday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(38,'Monday','13:00:00','14:30:00','Hall 1','Computer Science','Dr. Omar',NULL),(39,'Tuesday','09:00:00','10:30:00','Hall 1','Database Systems','Prof. John',NULL),(40,'Tuesday','13:00:00','14:30:00','Hall 1','Mathematics','Dr. Ahmed',NULL),(41,'Wednesday','10:45:00','12:15:00','Hall 2','Physics','Prof. Sarah',NULL),(42,'Thursday','09:00:00','10:30:00','Hall 1','Computer Science','Dr. Omar',NULL);
/*!40000 ALTER TABLE `schedule` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `students`
--

DROP TABLE IF EXISTS `students`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `students` (
  `student_id` varchar(20) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(100) DEFAULT NULL,
  `department` varchar(50) DEFAULT NULL,
  `qr_code_data` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `qr_code_data` (`qr_code_data`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `students`
--

LOCK TABLES `students` WRITE;
/*!40000 ALTER TABLE `students` DISABLE KEYS */;
INSERT INTO `students` VALUES ('S001','Ahmed Ali','ahmed.ali@university.edu','Computer Science','qr_ahmed_001','2026-04-08 22:27:10'),('S002','Sara Hassan','sara.hassan@university.edu','Computer Science','qr_sara_002','2026-04-08 22:27:10'),('S003','Omar Khaled','omar.khaled@university.edu','Engineering','qr_omar_003','2026-04-08 22:27:10'),('S004','Fatima Zayed','fatima.zayed@university.edu','Computer Science','qr_fatima_004','2026-04-08 22:27:10'),('S005','Youssef Ibrahim','youssef.ibrahim@university.edu','Engineering','qr_youssef_005','2026-04-08 22:27:10'),('S006','Mariam Tarek','mariam.tarek@university.edu','Information Technology','qr_mariam_006','2026-04-08 22:27:10'),('S007','Khaled Mahmoud','khaled.mahmoud@university.edu','Computer Science','qr_khaled_007','2026-04-08 22:27:10'),('S008','Nour Ahmed','nour.ahmed@university.edu','Information Technology','qr_nour_008','2026-04-08 22:27:10'),('S009','Hassan Eid','hassan.eid@university.edu','Engineering','qr_hassan_009','2026-04-08 22:27:10'),('S010','Laila Mohamed','laila.mohamed@university.edu','Computer Science','qr_laila_010','2026-04-08 22:27:10'),('S011','Mostafa Reda','mostafa.reda@university.edu','Engineering','qr_mostafa_011','2026-04-08 22:27:10'),('S012','Aya Khaled','aya.khaled@university.edu','Computer Science','qr_aya_012','2026-04-08 22:27:10'),('S013','Seif El-Din','seif@university.edu','Information Technology','qr_seif_013','2026-04-08 22:27:10'),('S014','Nada Walid','nada.walid@university.edu','Computer Science','qr_nada_014','2026-04-08 22:27:10'),('S015','Ziad Ahmed','ziad.ahmed@university.edu','Engineering','qr_ziad_015','2026-04-08 22:27:10');
/*!40000 ALTER TABLE `students` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'smart_attendance'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-04-09  0:39:32
