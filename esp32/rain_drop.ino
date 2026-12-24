#define RAIN_SENSOR_PIN 35

void setup() {
    Serial.begin(115200);

    pinMode(RAIN_SENSOR_PIN, INPUT);

    Serial.println("RAIN SENSOR TEST STARTED");
}

void loop() {
    int rainValue = analogRead(RAIN_SENSOR_PIN);

    Serial.print("Rain Sensor Value: ");
    Serial.println(rainValue);

    if (rainValue >= 3800) {
        Serial.println("Condition: DRY");
    }
    else if (rainValue >= 2000) {
        Serial.println("Condition: LIGHT RAIN");
    }
    else if (rainValue >= 300) {
        Serial.println("Condition: HEAVY RAIN");
    }
    else {
        Serial.println("Condition: CHECK SENSOR / VERY LOW READING");
    }

    Serial.println("----------------------");

    delay(5000);
}