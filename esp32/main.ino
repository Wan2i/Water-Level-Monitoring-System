#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <time.h>

// ==========================================
// 1. SYSTEM CONFIGURATION
// ==========================================

#define SIMULATION_MODE false

// Fill these in. Never publish real credentials.
const char *WIFI_SSID = "Darth Vader Pantry";
const char *WIFI_PASSWORD = "qwertyuiop";
const char *API_URL = "http://10.145.185.8:8000/api/readings";
const char *DEVICE_KEY = "18e19dc260df45130a4781e0333666e815751d8241ce82eb8acfefbe38a5331c";

const int DEVICE_ID = 1;

// ==========================================
// 2. DATABASE LOOKUP IDs
// ==========================================

const int STATUS_NORMAL = 1;
const int STATUS_LOW = 2;
const int STATUS_HIGH = 3;
const int STATUS_CRITICAL = 4;
const int STATUS_SENSOR_ERROR = 5;

const int DRY = 1;
const int RAIN_LIGHT = 2;
const int RAIN_HEAVY = 3;
const int RAIN_ERROR = 4;

// ==========================================
// 3. GPIO CONFIGURATION
// ==========================================

#define TRIG_PIN 5
#define ECHO_PIN 18
#define WATER_SENSOR_PIN 34
#define RAIN_SENSOR_PIN 35
#define BUZZER_PIN 23

// ==========================================
// 4. CALIBRATION
// ==========================================

const float D_EMPTY = 10.14;
// previous is 13.1 cm
const float D_FULL = 7.5;
// previous is 9.5 cm
const float TANK_HEIGHT = D_EMPTY - D_FULL;

const float LOW_THRESHOLD = 20.0;
const float HIGH_THRESHOLD = 60.0;
const float CRITICAL_THRESHOLD = 72.0;

const int WATER_THRESHOLD = 2034;

// A 12-bit ADC tops out at 4095. Calibrate DRY_THRESHOLD on your sensor.
const int DRY_THRESHOLD = 3500;
const int RAIN_LIGHT_THRESHOLD = 2000;
const int RAIN_HEAVY_THRESHOLD = 1500;

// ==========================================
// 5. TIMING AND SHARED STATE
// ==========================================

const unsigned long READ_INTERVAL = 1000;
const unsigned long SEND_INTERVAL = 30000;

const unsigned int BUZZER_FREQ_HZ = 2000;
const unsigned long BEEP_ON_MS = 500;
const unsigned long BEEP_OFF_MS = 500;

// Written by loop(), read by the buzzer task
volatile bool alarmActive = false;

// ==========================================
// 6. BUZZER TASK
// ==========================================

// Runs beside loop(), so HTTP and WiFi delays cannot stall the beep
void buzzerTask(void *parameter)
{
    for (;;)
    {
        if (alarmActive)
        {
            tone(BUZZER_PIN, BUZZER_FREQ_HZ);
            vTaskDelay(pdMS_TO_TICKS(BEEP_ON_MS));
            noTone(BUZZER_PIN);
            vTaskDelay(pdMS_TO_TICKS(BEEP_OFF_MS));
        }
        else
        {
            vTaskDelay(pdMS_TO_TICKS(50));
        }
    }
}

// ==========================================
// 7. WIFI AND TIME
// ==========================================

void connectWiFi()
{
    Serial.print("Connecting to WiFi");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    unsigned long startTime = millis();

    while (WiFi.status() != WL_CONNECTED && millis() - startTime < 15000)
    {
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println(WiFi.status() == WL_CONNECTED ? "WiFi connected!" : "WiFi connection failed!");
}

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
// 8. SENSORS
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
        float distance = duration * 0.0343 / 2.0;

        if (distance >= 2 && distance <= 400)
        {
            readings[validCount++] = distance;
        }

        delay(50);
    }

    if (validCount == 0)
    {
        return -1;
    }

    // Sort, then take the median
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

    return (readings[validCount / 2 - 1] + readings[validCount / 2]) / 2.0;
}

float calculateWaterLevel(float distance)
{
    if (distance < 0)
    {
        return -1;
    }

    return constrain(D_EMPTY - distance, 0.0, TANK_HEIGHT);
}

float calculateWaterPercentage(float waterLevel)
{
    if (waterLevel < 0)
    {
        return -1;
    }

    return constrain((waterLevel / TANK_HEIGHT) * 100.0, 0.0, 100.0);
}

int determineRainCondition(int rainValue)
{
    if (rainValue >= DRY_THRESHOLD) return DRY;
    if (rainValue >= RAIN_LIGHT_THRESHOLD) return RAIN_LIGHT;
    if (rainValue >= RAIN_HEAVY_THRESHOLD) return RAIN_HEAVY;
    return RAIN_ERROR;
}

int determineMeasurementStatus(float waterPercentage, bool sensorError)
{
    if (sensorError) return STATUS_SENSOR_ERROR;
    if (waterPercentage >= CRITICAL_THRESHOLD) return STATUS_CRITICAL;
    if (waterPercentage >= HIGH_THRESHOLD) return STATUS_HIGH;
    if (waterPercentage <= LOW_THRESHOLD) return STATUS_LOW;
    return STATUS_NORMAL;
}

// ==========================================
// 9. JSON AND HTTP
// ==========================================

String generateJSON(float distance, float waterLevel, float waterPercentage,
                    int rainValue, int rainCondition, int measurementStatus)
{
    JsonDocument doc;

    doc["device_id"] = DEVICE_ID;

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

    // A raw value near 0 means unpowered or disconnected, not heavy rain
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

    String timestamp = getTimestamp();

    // if (timestamp.length() > 0)
    // {
    //     doc["recorded_at"] = timestamp;
    // }

    String payload;
    serializeJson(doc, payload);
    return payload;
}

void sendData(const String &payload)
{
    Serial.println(payload);

    if (SIMULATION_MODE)
    {
        Serial.println("SIMULATION: HTTP skipped.");
        return;
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        // Called every 30 s, so this retries every 30 s
        WiFi.disconnect();
        WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
        Serial.println("No WiFi, skipping send.");
        return;
    }

    HTTPClient http;
    http.begin(API_URL);
    http.setTimeout(5000);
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

    http.end();
}

// ==========================================
// 10. SETUP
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

    xTaskCreate(buzzerTask, "buzzer", 2048, nullptr, 1, nullptr);

    if (!SIMULATION_MODE)
    {
        connectWiFi();
        // Malaysia: UTC+8
        configTime(8 * 3600, 0, "pool.ntp.org", "time.google.com");
    }

    Serial.println("WATER LEVEL MONITORING SYSTEM");
}

// ==========================================
// 11. MAIN LOOP
// ==========================================

void loop()
{
    static unsigned long previousRead = 0;
    static unsigned long previousSend = 0;

    if (millis() - previousRead < READ_INTERVAL)
    {
        delay(10);
        return;
    }
    previousRead = millis();

    // Read and judge every second, so the alarm reacts quickly
    float distance = readDistance();
    bool sensorError = distance < 0 || distance > D_EMPTY + 1.0;
    float waterLevel = calculateWaterLevel(distance);
    float waterPercentage = calculateWaterPercentage(waterLevel);

    alarmActive = !sensorError && waterPercentage >= CRITICAL_THRESHOLD;

    // Report every 30 seconds
    if (millis() - previousSend < SEND_INTERVAL)
    {
        return;
    }
    previousSend = millis();

    int waterRaw = analogRead(WATER_SENSOR_PIN);
    int rainValue = analogRead(RAIN_SENSOR_PIN);
    int rainCondition = determineRainCondition(rainValue);
    int measurementStatus = determineMeasurementStatus(waterPercentage, sensorError);

    Serial.println("========== SENSOR READINGS ==========");
    Serial.printf("Distance: %.2f cm\n", distance);
    Serial.printf("Water: %.2f cm (%.2f%%)\n", waterLevel, waterPercentage);
    Serial.printf("Water sensor: %d (%s)\n", waterRaw,
                  waterRaw >= WATER_THRESHOLD ? "WET" : "DRY");
    Serial.printf("Rain sensor: %d%s\n", rainValue,
                  rainValue <= 5 ? " FAULT (no signal)" : "");
    Serial.printf("Status ID: %d\n", measurementStatus);
    Serial.printf("Alarm: %s\n", alarmActive ? "ACTIVE" : "OFF");

    sendData(generateJSON(distance, waterLevel, waterPercentage,
                          rainValue, rainCondition, measurementStatus));
}