
#define WATER_SENSOR_PIN 34

void setup() {
    Serial.begin(115200);

    pinMode(WATER_SENSOR_PIN, INPUT);

    Serial.println("WATER SENSOR TEST STARTED");
}

void loop() {
    int waterValue = analogRead(WATER_SENSOR_PIN);

    Serial.print("Water Sensor Value: ");
    Serial.println(waterValue);

    delay(1000);
}
