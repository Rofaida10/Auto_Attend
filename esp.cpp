// =============================================
// SMART ATTENDANCE SYSTEM - ESP32-CAM CODE
// For Arduino IDE with ESP32 board support
// =============================================

#include <WiFi.h>
#include <HTTPClient.h>
#include <esp_camera.h>

// =============================================
// WIFI CONFIGURATION - CHANGE THESE
// =============================================
const char* ssid = "YOUR_WIFI_NAME";           // Change this
const char* password = "YOUR_WIFI_PASSWORD";   // Change this

// =============================================
// SERVER CONFIGURATION - CHANGE PC IP ADDRESS
// =============================================
const char* pcIP = "192.168.1.100";            // Change to your PC's IP address
const int pcPort = 3000;

String checkinUrl = String("http://") + pcIP + ":" + pcPort + "/api/checkin";
String checkoutUrl = String("http://") + pcIP + ":" + pcPort + "/api/checkout";

// =============================================
// HALL CONFIGURATION
// =============================================
const String hallNumber = "Hall 1";            // Change to your hall number

// =============================================
// CAMERA PIN CONFIGURATION (AI-THINKER ESP32-CAM)
// =============================================
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27
#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

// =============================================
// QR CODE SCANNING VARIABLES
// =============================================
String lastScannedQR = "";
unsigned long lastScanTime = 0;
const unsigned long SCAN_COOLDOWN = 5000;      // 5 seconds between scans

// For demo/testing - simulated QR codes
// In production, you'll get these from camera QR scanning
String testQRs[] = {"qr_ahmed_001", "qr_sara_002", "qr_omar_003"};
int testIndex = 0;

// =============================================
// SETUP FUNCTION
// =============================================
void setup() {
  Serial.begin(115200);
  Serial.println("\n\n=========================================");
  Serial.println("  SMART ATTENDANCE SYSTEM - ESP32-CAM");
  Serial.println("=========================================");
  
  // Initialize Camera
  if (!initCamera()) {
    Serial.println("Camera init failed! Check connections.");
    return;
  }
  Serial.println("✅ Camera initialized successfully");
  
  // Connect to WiFi
  connectToWiFi();
  
  Serial.println("\n✅ System ready!");
  Serial.println("=========================================");
  Serial.println("Waiting for QR code scans...");
  Serial.println("=========================================\n");
}

// =============================================
// INITIALIZE CAMERA
// =============================================
bool initCamera() {
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sscb_sda = SIOD_GPIO_NUM;
  config.pin_sscb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_QVGA;
  config.jpeg_quality = 12;
  config.fb_count = 1;
  
  esp_err_t err = esp_camera_init(&config);
  return err == ESP_OK;
}

// =============================================
// CONNECT TO WIFI
// =============================================
void connectToWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ WiFi connected!");
    Serial.print("📡 ESP32 IP: ");
    Serial.println(WiFi.localIP());
    Serial.print("🎯 Server URL: ");
    Serial.println(checkinUrl);
  } else {
    Serial.println("\n❌ WiFi connection failed!");
  }
}

// =============================================
// SEND CHECK-IN REQUEST (Student Enters)
// =============================================
void sendCheckIn(String qrData) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi not connected!");
    return;
  }
  
  HTTPClient http;
  http.begin(checkinUrl);
  http.addHeader("Content-Type", "application/json");
  
  String payload = "{";
  payload += "\"qr_data\":\"" + qrData + "\",";
  payload += "\"hall_number\":\"" + hallNumber + "\"";
  payload += "}";
  
  Serial.println("📤 Sending CHECK-IN request...");
  Serial.println("   Payload: " + payload);
  
  int httpCode = http.POST(payload);
  
  if (httpCode > 0) {
    String response = http.getString();
    Serial.println("📥 Response: " + response);
    
    // Parse response to show success/failure
    if (response.indexOf("\"success\":true") > 0) {
      Serial.println("✅ CHECK-IN SUCCESSFUL!");
    } else {
      Serial.println("❌ CHECK-IN FAILED!");
    }
  } else {
    Serial.printf("❌ HTTP Error: %d\n", httpCode);
  }
  
  http.end();
}

// =============================================
// SEND CHECK-OUT REQUEST (Student Leaves)
// =============================================
void sendCheckOut(String qrData) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi not connected!");
    return;
  }
  
  HTTPClient http;
  http.begin(checkoutUrl);
  http.addHeader("Content-Type", "application/json");
  
  String payload = "{";
  payload += "\"qr_data\":\"" + qrData + "\",";
  payload += "\"hall_number\":\"" + hallNumber + "\"";
  payload += "}";
  
  Serial.println("📤 Sending CHECK-OUT request...");
  Serial.println("   Payload: " + payload);
  
  int httpCode = http.POST(payload);
  
  if (httpCode > 0) {
    String response = http.getString();
    Serial.println("📥 Response: " + response);
    
    if (response.indexOf("\"success\":true") > 0) {
      Serial.println("✅ CHECK-OUT SUCCESSFUL!");
    } else {
      Serial.println("❌ CHECK-OUT FAILED!");
    }
  } else {
    Serial.printf("❌ HTTP Error: %d\n", httpCode);
  }
  
  http.end();
}

// =============================================
// PROCESS SCANNED QR CODE
// =============================================
void processQRCode(String qrData, bool isCheckIn) {
  unsigned long now = millis();
  
  // Prevent rapid re-scanning of same QR
  if (qrData == lastScannedQR && (now - lastScanTime) < SCAN_COOLDOWN) {
    Serial.println("⏱️ Duplicate scan ignored (cooldown)");
    return;
  }
  
  lastScannedQR = qrData;
  lastScanTime = now;
  
  if (isCheckIn) {
    sendCheckIn(qrData);
  } else {
    sendCheckOut(qrData);
  }
}

// =============================================
// DEMO FUNCTION: Simulate QR Scanning
// In production, replace with actual camera QR decoding
// =============================================
void simulateQRScan() {
  static unsigned long lastDemoTime = 0;
  static bool isCheckInMode = true;
  
  if (millis() - lastDemoTime > 15000) {  // Every 15 seconds
    lastDemoTime = millis();
    
    String qrData = testQRs[testIndex];
    String action = isCheckInMode ? "CHECK-IN" : "CHECK-OUT";
    
    Serial.println("\n-----------------------------------------");
    Serial.println("📷 [DEMO MODE] Scanning QR Code");
    Serial.println("   Student QR: " + qrData);
    Serial.println("   Action: " + action);
    Serial.println("-----------------------------------------");
    
    processQRCode(qrData, isCheckInMode);
    
    // Rotate through students and toggle mode every 2 scans
    testIndex = (testIndex + 1) % 3;
    if (testIndex == 0) {
      isCheckInMode = !isCheckInMode;
      Serial.println("\n🔄 Toggled to " + String(isCheckInMode ? "CHECK-IN" : "CHECK-OUT") + " mode for next scan\n");
    }
  }
}

// =============================================
// MAIN LOOP
// =============================================
void loop() {
  // ==========================================
  // PRODUCTION MODE: 
  // Uncomment this and implement actual QR scanning
  // ==========================================
  /*
  camera_fb_t *fb = esp_camera_fb_get();
  if (fb) {
    String qrResult = decodeQRCode(fb->buf, fb->len);
    esp_camera_fb_return(fb);
    
    if (qrResult.length() > 0) {
      // Determine if check-in or check-out
      // You can use a button to toggle mode, or query server for student status
      processQRCode(qrResult, true);  // true = check-in
    }
  }
  */
  
  // ==========================================
  // DEMO MODE (for testing without camera)
  // Remove this when using actual camera
  // ==========================================
  simulateQRScan();
  
  delay(1000);
}

// =============================================
// QR DECODING FUNCTION (to implement)
// You'll need to install a QR library like:
// https://github.com/bitarray/libqrencode
// Or use ESP32-CAM with a QR decoding library
// =============================================
String decodeQRCode(uint8_t* imageData, size_t imageLen) {
  // Implement QR decoding here
  // This requires additional libraries
  // For now, returning empty string to use demo mode
  return "";
}