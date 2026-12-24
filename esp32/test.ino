
#define BUZZER_PIN 23

#define TRIG_PIN 5
#define ECHO_PIN 18

#define WATER_SENSOR_PIN 34
#define RAIN_SENSOR_PIN 35

void setup() {
    Serial.begin(115200);

    pinMode(BUZZER_PIN, OUTPUT);
    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);

    pinMode(WATER_SENSOR_PIN, INPUT);
    pinMode(RAIN_SENSOR_PIN, INPUT);

    Serial.println("================================");
    Serial.println("WATER MONITORING SYSTEM");
    Serial.println("COMBINED SENSOR TEST");
    Serial.println("================================");

    // Buzzer startup test
    tone(BUZZER_PIN, 2000, 300);
    delay(400);
}

float getDistance() {
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);

    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    long duration = pulseIn(ECHO_PIN, HIGH, 30000);

    if (duration == 0) {
        return -1;
    }

    return duration * 0.0343 / 2;
}

void loop() {
    float distance = getDistance();

    int waterValue = analogRead(WATER_SENSOR_PIN);
    int rainValue = analogRead(RAIN_SENSOR_PIN);

    Serial.println("\n========== SENSOR DATA ==========");

    Serial.print("Ultrasonic Distance: ");

    if (distance < 0) {
        Serial.println("No echo");
    } else {
        Serial.print(distance);
        Serial.println(" cm");
    }

    Serial.print("Water Sensor: ");
    Serial.println(waterValue);

    Serial.print("Rain Sensor: ");
    Serial.println(rainValue);

    // Test alarm only
    if (distance >= 0 && distance < 10) {
        Serial.println("TEST ALERT: OBJECT VERY CLOSE");
        tone(BUZZER_PIN, 2000);
    } else {
        noTone(BUZZER_PIN);
    }

    Serial.println("=================================");

    delay(1000);
}
