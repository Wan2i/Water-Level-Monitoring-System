
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>




// ==================================
// TODO: major note
// 1. create timestamp for each data sent to the backend. 
// 2. change wifi band from 5gz to 2.4gz
// 3. create rainsensor reading function and send data to backend
// 4. rework codebase
// ==================================

// 0. SETUP


// ===================================
// 1. WIFI CONFIGURATION
// ===================================

// const char *WIFI_SSID = "Darth Vader Pantry";
// const char *WIFI_PASSWORD = "qwertyuiop";
const char* WIFI_SSID = "wnzy s26+";
const char* WIFI_PASSWORD = "12345678";

const char *API_URL = "http://10.20.141.245/water_monitor/api/insert_data.php"; 

// ===================================
// 2. DEVICE CONFIGURATION
// ===================================

const char *DEVICE_ID = "tank_001";

// GPIO pins
#define TRIG_PIN 5
#define ECHO_PIN 18
#define WATER_SENSOR_PIN 19
#define BUZZER_PIN 23

// Change this depending on your sensor module.
// Some modules output LOW when water is detected.
#define WATER_ACTIVE LOW

// ===================================
// 3. TANK CALIBRATION
// ===================================

// TODO: Adjust these values based on your tank's dimensions and the sensor's placement.
// Measure these distances for your actual tank.
const float D_EMPTY = 100.0;
const float D_FULL = 20.0;

// Water level alarm threshold
const float LOW_THRESHOLD = 20.0;
const float CRITICAL_THRESHOLD = 90.0;

// Send data every 5 seconds
const unsigned long SEND_INTERVAL = 5000;

unsigned long previousSend = 0;

// ===================================
// 4. WIFI CONNECTION
// ===================================

void connectWiFi()
{
    Serial.print("Connecting to WiFi");

    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    while (WiFi.status() != WL_CONNECTED)
    {
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("WiFi connected!");

    Serial.print("ESP32 IP: ");
    Serial.println(WiFi.localIP());
}

// ===================================
// 5. ULTRASONIC SENSOR
// ===================================

float readDistance()
{
    const int SAMPLE_COUNT = 5;
    float readings[SAMPLE_COUNT];
    int validCount = 0;

    for (int i = 0; i < SAMPLE_COUNT; i++)
    {
        digitalWrite(TRIG_PIN, LOW);
        delayMicroseconds(2);

        digitalWrite(TRIG_PIN, HIGH);
        delayMicroseconds(10);
        digitalWrite(TRIG_PIN, LOW);

        unsigned long duration = pulseIn(
            ECHO_PIN,
            HIGH,
            30000);

        if (duration > 0)
        {
            float distance = duration * 0.0343 / 2.0;

            if (distance >= 2 && distance <= 400)
            {
                readings[validCount++] = distance;
            }
        }

        delay(50);
    }

    if (validCount == 0)
    {
        return -1;
    }

    // Sort readings to calculate the median.
    for (int i = 0; i < validCount - 1; i++)
    {
        for (int j = i + 1; j < validCount; j++)
        {
            if (readings[i] > readings[j])
            {
                float temp = readings[i];
                readings[i] = readings[j];
                readings[j] = temp;
            }
        }
    }

    if (validCount % 2 == 1)
    {
        return readings[validCount / 2];
    }

    return ( readings[validCount / 2 - 1] + readings[validCount / 2]) / 2.0;
}

// ===================================
// 6. WATER LEVEL CALCULATION
// ===================================

float calculateWaterLevel(float distance)
{
    if (distance < 0)
    {
        return -1;
    }

    float percentage =
        ((D_EMPTY - distance) /
         (D_EMPTY - D_FULL)) *
        100.0;

    percentage = constrain(percentage, 0.0, 100.0);

    return percentage;
}

// ===================================
// 7. WATER DETECTION SENSOR
// ===================================

bool readWaterSensor()
{
    int sensorValue = digitalRead(WATER_SENSOR_PIN);

    return sensorValue == WATER_ACTIVE;
}

// ===================================
// 8. STATUS AND BUZZER
// ===================================

String determineStatus(
    float waterLevel,
    bool waterDetected,
    bool sensorError)
{
    if (sensorError)
    {
        return "SENSOR_ERROR";
    }

    if (waterDetected || waterLevel >= CRITICAL_THRESHOLD)
    {
        return "CRITICAL";
    }

    if (waterLevel <= LOW_THRESHOLD)
    {
        return "LOW";
    }

    if (waterLevel >= 80.0)
    {
        return "HIGH";
    }

    return "NORMAL";
}

void controlBuzzer(
    float waterLevel,
    bool waterDetected,
    bool sensorError)
{
    bool alarm = !sensorError &&
                (waterDetected || waterLevel >= CRITICAL_THRESHOLD);

    digitalWrite(BUZZER_PIN, alarm ? HIGH : LOW);
}

// ===================================
// 9. SEND DATA TO PHP API
// ===================================

void sendData(
    float distance,
    float waterLevel,
    bool waterDetected,
    String status,
    bool buzzerState)
{
    if (WiFi.status() != WL_CONNECTED)
    {
        Serial.println("WiFi disconnected. Reconnecting...");
        connectWiFi();
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        return;
    }

    HTTPClient http;

    http.begin(API_URL);
    http.addHeader("Content-Type", "application/json");

    JsonDocument doc;

    doc["device_id"] = DEVICE_ID;
    doc["distance_cm"] = distance;
    doc["water_level_percent"] = waterLevel;
    doc["water_detected"] = waterDetected;
    doc["status"] = status;
    doc["buzzer_state"] = buzzerState;

    String payload;
    serializeJson(doc, payload);

    Serial.println("Sending data to server:");
    Serial.println(payload);

    int httpResponseCode = http.POST(payload);

    if (httpResponseCode > 0)
    {
        Serial.print("HTTP Response: ");
        Serial.println(httpResponseCode);

        Serial.println(http.getString());
    }
    else
    {
        Serial.print("HTTP Error: ");
        Serial.println(httpResponseCode);
    }

    http.end();
}

// ===================================
// 10. SETUP
// ===================================

void setup()
{
    Serial.begin(115200);

    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);
    pinMode(WATER_SENSOR_PIN, INPUT);
    pinMode(BUZZER_PIN, OUTPUT);

    digitalWrite(TRIG_PIN, LOW);
    digitalWrite(BUZZER_PIN, LOW);

    connectWiFi();

    Serial.println("Smart Water Monitoring Started!");
}

// ===================================
// 11. MAIN LOOP
// ===================================

void loop()
{
    unsigned long currentMillis = millis();

    if (currentMillis - previousSend >= SEND_INTERVAL)
    {
        previousSend = currentMillis;

        // Read sensors
        float distance = readDistance();
        bool waterDetected = readWaterSensor();

        bool sensorError = distance < 0;

        // Calculate water level
        float waterLevel = calculateWaterLevel(distance);

        // Determine system status
        String status = determineStatus(
            waterLevel,
            waterDetected,
            sensorError);

        // Control buzzer
        controlBuzzer(
            waterLevel,
            waterDetected,
            sensorError);

        bool buzzerState =
            !sensorError &&
            (waterDetected || waterLevel >= CRITICAL_THRESHOLD);

        // Display readings
        Serial.println("\n========== WATER MONITOR ==========");

        if (sensorError)
        {
            Serial.println("Ultrasonic sensor: ERROR");
        }
        else
        {
            Serial.print("Distance: ");
            Serial.print(distance);
            Serial.println(" cm");

            Serial.print("Water Level: ");
            Serial.print(waterLevel);
            Serial.println("%");
        }

        Serial.print("Water Detected: ");
        Serial.println(waterDetected ? "YES" : "NO");

        Serial.print("Status: ");
        Serial.println(status);

        Serial.print("Buzzer: ");
        Serial.println(buzzerState ? "ON" : "OFF");

        Serial.println("===================================");

        // Send readings to PHP backend
        sendData(
            distance,
            waterLevel,
            waterDetected,
            status,
            buzzerState);
    }
}
