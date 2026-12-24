#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <time.h>

// ==========================================
// 1. SYSTEM CONFIGURATION
// ==========================================

#define SIMULATION_MODE false

const char *WIFI_SSID = "Darth Vader Pantry";
// Darth Vader Pantry : qwertyuiop
const char *WIFI_PASSWORD = "qwertyuiop";

// TODO: Change to your actual backend API URL
const char *API_URL = "http://172.17.250.8:8000/api/readings";

// TODO: Change to your actual devices.device_key
const char *DEVICE_KEY = "18e19dc260df45130a4781e0333666e815751d8241ce82eb8acfefbe38a5331c";

// IMPORTANT: Use the actual devices.device_id
const int DEVICE_ID = 1;

// ==========================================
// 2. DATABASE LOOKUP IDs
// ==========================================

// measurement_status table
const int STATUS_NORMAL = 1;
const int STATUS_LOW = 2;
const int STATUS_HIGH = 3;
const int STATUS_CRITICAL = 4;
const int STATUS_SENSOR_ERROR = 5;

// rain_condition table
const int DRY = 1;
const int RAIN_LIGHT = 2;
const int RAIN_HEAVY = 3;
const int ERROR = 4;

// ==========================================
// 3. GPIO CONFIGURATION
// ==========================================

#define TRIG_PIN 5
#define ECHO_PIN 18

#define WATER_SENSOR_PIN 34
#define RAIN_SENSOR_PIN 35

#define BUZZER_PIN 23

// ==========================================
// 4. TANK CALIBRATION
// ==========================================

const float D_EMPTY = 13.1;
const float D_FULL = 9.5;

// Tank usable water depth
const float TANK_HEIGHT = D_EMPTY - D_FULL;

// Water level thresholds
const float LOW_THRESHOLD = 20.0;
const float HIGH_THRESHOLD = 60.0;
const float CRITICAL_THRESHOLD = 72.0;

// ==========================================
// 5. SENSOR CALIBRATION
// ==========================================

// Water sensor threshold.
const int WATER_THRESHOLD = 2034;

// Rain sensor thresholds.
const int DRY_THRESHOLD = 4096;
const int RAIN_LIGHT_THRESHOLD = 2000;
const int RAIN_HEAVY_THRESHOLD = 1500;

// ==========================================
// 6. TIMING
// ==========================================

const unsigned long SEND_INTERVAL = 5000;

unsigned long previousSend = 0;

// ==========================================
// 7. WIFI CONNECTION
// ==========================================

void connectWiFi()
{
    if (SIMULATION_MODE)
        return;

    Serial.print("Connecting to WiFi");

    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    unsigned long startTime = millis();

    while (WiFi.status() != WL_CONNECTED && millis() - startTime < 15000)
    {
        delay(500);
        Serial.print(".");
    }

    Serial.println();

    if (WiFi.status() == WL_CONNECTED)
    {
        Serial.println("WiFi connected!");
        Serial.print("IP: ");
        Serial.println(WiFi.localIP());

        // Malaysia timezone: UTC+8
        configTime(
            8 * 3600,
            0,
            "pool.ntp.org",
            "time.google.com");
    }
    else
    {
        Serial.println("WiFi connection failed!");
    }
}

// ==========================================
// 8. TIMESTAMP
// ==========================================

String getTimestamp()
{
    struct tm timeInfo;

    if (!getLocalTime(&timeInfo, 0))
    {
        return "";
    }

    char buffer[25];

    strftime(buffer, sizeof(buffer), "%Y-%m-%d %H:%M:%S", &timeInfo);

    return String(buffer);
}

// ==========================================
// 9. ULTRASONIC SENSOR
// ==========================================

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

        unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);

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

    // Sort readings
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

    // Median calculation
    if (validCount % 2 == 1)
    {
        return readings[validCount / 2];
    }

    return (readings[validCount / 2 - 1] + readings[validCount / 2]) / 2.0;
}

// ==========================================
// 10. WATER LEVEL CALCULATION
// ==========================================

// Actual water depth in cm
float calculateWaterLevel(float distance)
{
    if (distance < 0)
    {
        return -1;
    }

    float waterLevel = D_EMPTY - distance;

    waterLevel = constrain(waterLevel, 0.0, TANK_HEIGHT);

    return waterLevel;
}

// Water percentage
float calculateWaterPercentage(float waterLevel)
{
    if (waterLevel < 0)
    {
        return -1;
    }

    float percentage = (waterLevel / TANK_HEIGHT) * 100.0;

    return constrain(percentage, 0.0, 100.0);
}

// ==========================================
// 11. WATER LEVEL SENSOR
// ==========================================

int readWaterSensor()
{
    return analogRead(WATER_SENSOR_PIN);
}

bool detectWater(int sensorValue)
{
    return sensorValue >= WATER_THRESHOLD;
}

// ==========================================
// 12. RAIN SENSOR
// ==========================================

int readRainSensor()
{
    return analogRead(RAIN_SENSOR_PIN);
}

// Return rain_condition ID
int determineRainCondition(int rainValue)
{
    if (rainValue >= DRY_THRESHOLD)
    {
        return DRY;
    }

    if (rainValue >= RAIN_LIGHT_THRESHOLD)
    {
        return RAIN_LIGHT;
    }

    if (rainValue >= RAIN_HEAVY_THRESHOLD)
    {
        return RAIN_HEAVY;
    }

    return ERROR;
}

// ==========================================
// 13. MEASUREMENT STATUS
// ==========================================

// Return measurement_status ID
int determineMeasurementStatus(float waterPercentage, bool sensorError)
{
    if (sensorError)
    {
        return STATUS_SENSOR_ERROR;
    }

    if (waterPercentage >= CRITICAL_THRESHOLD)
    {
        return STATUS_CRITICAL;
    }

    if (waterPercentage >= HIGH_THRESHOLD)
    {
        return STATUS_HIGH;
    }

    if (waterPercentage <= LOW_THRESHOLD)
    {
        return STATUS_LOW;
    }

    return STATUS_NORMAL;
}

// ==========================================
// 14. BUZZER
// ==========================================

const unsigned int BUZZER_FREQ_HZ = 2000;

bool controlBuzzer(float waterPercentage, bool sensorError)
{
    bool alarm = !sensorError && waterPercentage >= CRITICAL_THRESHOLD;

    if (alarm)
    {
        tone(BUZZER_PIN, BUZZER_FREQ_HZ);
    }
    else
    {
        noTone(BUZZER_PIN);
    }

    return alarm;
}

// ==========================================
// 15. JSON GENERATION
// ==========================================

String generateJSON(
    float distance,
    float waterLevel,
    float waterPercentage,
    int rainValue,
    int rainCondition,
    int measurementStatus)
{
    JsonDocument doc;

    doc["device_id"] = DEVICE_ID;

    // sensor_reading columns
    if (distance >= 0)
    {
        doc["distance"] = distance;
        doc["water_level"] = waterLevel;
        doc["water_level_percent"] = waterPercentage;
    }
    else
    {
        doc["distance"] = nullptr;
        doc["water_level"] = nullptr;
        doc["water_level_percent"] = nullptr;
    }

    // A raw value near 0 means unpowered or disconnected, not heavy rain.
    if (rainValue > 5)
    {
        doc["rain_sensor_value"] = rainValue;
        doc["rc_id"] = rainCondition;
    }
    else
    {
        doc["rain_sensor_value"] = nullptr;
        doc["rc_id"] = nullptr;
    }

    doc["measurement_id"] = measurementStatus;

    // Device-side timestamp
    String timestamp = getTimestamp();

    if (timestamp.length() > 0)
    {
        doc["recorded_at"] = timestamp;
    }

    String payload;

    serializeJson(doc, payload);

    return payload;
}

// ==========================================
// 16. SEND DATA TO BACKEND
// ==========================================

void sendData(String payload)
{
    Serial.println();
    Serial.println("JSON PAYLOAD:");
    Serial.println(payload);

    // Simulation mode:
    // Print JSON without HTTP transmission.
    if (SIMULATION_MODE)
    {
        Serial.println("SIMULATION: HTTP skipped.");
        return;
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        static unsigned long lastRetry = 0;

        if (millis() - lastRetry >= 30000)
        {
            lastRetry = millis();
            WiFi.disconnect();
            WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
        }

        Serial.println("No WiFi, skipping send.");
        return;
    }

    HTTPClient http;

    http.begin(API_URL);

    http.addHeader("Content-Type", "application/json");
    http.addHeader("Accept", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);

    int responseCode = http.POST(payload);

    Serial.print("HTTP Response: ");
    Serial.println(responseCode);

    if (responseCode > 0)
    {
        Serial.println(http.getString());
    }
    else
    {
        Serial.println("HTTP transmission failed.");
    }

    http.end();
}

// ==========================================
// 17. SETUP
// ==========================================

void setup()
{
    Serial.begin(115200);

    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);

    pinMode(WATER_SENSOR_PIN, INPUT);
    pinMode(RAIN_SENSOR_PIN, INPUT);

    pinMode(BUZZER_PIN, OUTPUT);

    digitalWrite(TRIG_PIN, LOW);
    digitalWrite(BUZZER_PIN, LOW);

    analogReadResolution(12);

    if (!SIMULATION_MODE)
    {
        connectWiFi();
        configTime(8 * 3600, 0, "pool.ntp.org", "time.google.com");
    }

    Serial.println();
    Serial.println("==============================");
    Serial.println("WATER LEVEL MONITORING SYSTEM");
    Serial.println("==============================");

    Serial.print("Mode: ");

    Serial.println(
        SIMULATION_MODE ? "SIMULATION" : "REAL HARDWARE");
}

// ==========================================
// 18. MAIN LOOP
// ==========================================

void loop()
{
    unsigned long currentMillis = millis();

    if (currentMillis - previousSend >= SEND_INTERVAL)
    {
        previousSend = currentMillis;

        // Read sensors
        float distance = readDistance();

        int waterRaw = readWaterSensor();

        int rainValue = readRainSensor();

        // Check ultrasonic sensor
        bool sensorError = distance < 0 || distance > D_EMPTY + 1.0;

        // Calculate water measurements
        float waterLevel =
            calculateWaterLevel(distance);

        float waterPercentage = calculateWaterPercentage(waterLevel);

        // Read water sensor for verification
        bool waterDetected =
            detectWater(waterRaw);

        // Determine rainfall condition
        int rainCondition =
            determineRainCondition(rainValue);

        // Determine measurement status
        int measurementStatus = determineMeasurementStatus(waterPercentage, sensorError);

        // Control buzzer
        bool buzzerState =
            controlBuzzer(
                waterPercentage,
                sensorError);

        // ==================================
        // SERIAL MONITOR
        // ==================================

        Serial.println();
        Serial.println("========== SENSOR READINGS ==========");

        if (sensorError)
        {
            Serial.println("Ultrasonic: ERROR");
        }
        else
        {
            Serial.print("Distance: ");
            Serial.print(distance);
            Serial.println(" cm");

            Serial.print("Water Level: ");
            Serial.print(waterLevel);
            Serial.println(" cm");

            Serial.print("Water Percentage: ");
            Serial.print(waterPercentage);
            Serial.println("%");
        }

        Serial.print("Water Sensor Raw: ");
        Serial.println(waterRaw);

        Serial.print("Water Detected: ");
        Serial.println(waterDetected ? "YES" : "NO");

        Serial.print("Rain Sensor Raw: ");
        Serial.print(rainValue);

        if (rainValue <= 5)
        {
            Serial.println("  FAULT (no signal)");
        }
        else
        {
            Serial.println();
        }

        Serial.print("Rain Condition ID: ");

        if (rainValue <= 5)
        {
            Serial.println("N/A");
        }
        else
        {
            Serial.println(rainCondition);
        }

        Serial.print("Measurement Status ID: ");
        Serial.println(measurementStatus);

        Serial.print("Buzzer: ");
        Serial.println(buzzerState ? "ON" : "OFF");

        Serial.println("=====================================");

        // Generate JSON
        String payload = generateJSON(
            distance,
            waterLevel,
            waterPercentage,
            rainValue,
            rainCondition,
            measurementStatus);

        // Send JSON
        sendData(payload);
    }
}
