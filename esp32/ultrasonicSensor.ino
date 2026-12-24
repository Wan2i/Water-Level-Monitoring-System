#include <algorithm>

constexpr uint8_t  TRIG_PIN        = 5;
constexpr uint8_t  ECHO_PIN        = 18;

constexpr uint8_t  SAMPLES         = 7;
constexpr uint32_t ECHO_TIMEOUT_US = 25000;   // ~4.3 m round trip
constexpr uint16_t PING_GAP_MS     = 60;      // let old echoes die
constexpr float    MIN_CM          = 2.0f;
constexpr float    MAX_CM          = 400.0f;
constexpr float    AMBIENT_C       = 28.0f;   // set to your real temperature, or read a sensor

// Speed of sound in cm per microsecond, corrected for temperature
float soundCmPerUs(float tempC) {
    return (331.3f + 0.606f * tempC) / 10000.0f;
}

// One ping. Returns NAN when the reading is not trustworthy.
float pingOnce(float tempC) {
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    const unsigned long us = pulseIn(ECHO_PIN, HIGH, ECHO_TIMEOUT_US);
    if (us == 0) return NAN;

    const float cm = us * soundCmPerUs(tempC) / 2.0f;  // round trip
    return (cm >= MIN_CM && cm <= MAX_CM) ? cm : NAN;
}

// Median of valid samples. NAN if too few survive.
float measureCm(float tempC) {
    float valid[SAMPLES];
    uint8_t n = 0;

    for (uint8_t i = 0; i < SAMPLES; i++) {
        const float d = pingOnce(tempC);
        if (!isnan(d)) valid[n++] = d;
        delay(PING_GAP_MS);
    }

    if (n < (SAMPLES / 2) + 1) return NAN;  // require a majority

    std::sort(valid, valid + n);
    return valid[n / 2];
}

void setup() {
    Serial.begin(115200);
    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);
    digitalWrite(TRIG_PIN, LOW);
    Serial.println("ULTRASONIC TEST STARTED");
}

void loop() {
    const float cm = measureCm(AMBIENT_C);

    if (isnan(cm)) {
        Serial.println("No valid echo (check angle, surface, range, wiring)");
    } else {
        Serial.printf("Distance: %.1f cm\n", cm);
    }

    delay(200);
}