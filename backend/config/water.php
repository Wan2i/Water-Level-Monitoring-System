<?php

/*
 * Domain rules for the monitoring system.
 * Every threshold lives here, never inside a controller.
 * Values marked PLACEHOLDER must be agreed with your group.
 */
return [

    // Shared secret the ESP32 sends in the X-Device-Key header.
    'device_api_key' => env('DEVICE_API_KEY'),

    // Rain sensor analog ranges (from your design document).
    'rain' => [
        'valid_min' => 300,
        'valid_max' => 5000,
        'dry_min'   => 4096,   // >= 4096            => Dry
        'light_min' => 2000,   // >= 2000 and < 4096 => Light Rain, below => Heavy Rain
    ],

    // PLACEHOLDER: water_level_percent thresholds.
    'level' => [
        'warning_percent'  => 70.0,
        'critical_percent' => 90.0,
    ],

    // One alert per device per severity inside this window.
    'alert_cooldown_minutes' => 10,

    // Device counts as offline after this long without a reading.
    'offline_after_minutes' => 2,

    // How much history is given to the AI.
    'prediction_window_minutes' => 180,
];
