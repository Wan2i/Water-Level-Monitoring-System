
#define BUZZER_PIN 23

void setup() {
    Serial.begin(115200);
    pinMode(BUZZER_PIN, OUTPUT);

    Serial.println("BUZZER TEST STARTED");
}

void loop() {
    Serial.println("Buzzer ON");
    tone(BUZZER_PIN, 2000);
    delay(500);

    noTone(BUZZER_PIN);
    Serial.println("Buzzer OFF");
    delay(1000);
}
