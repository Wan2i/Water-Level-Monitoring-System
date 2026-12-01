<?php

header("Content-Type: application/json");

echo json_encode([
    "success" => true,
    "data" => [
        "distance_cm" => 15.5,
        "water_sensor_value" => 1,
        "water_level_percent" => 75,
        "status" => "NORMAL",
        "created_at" => date("Y-m-d H:i:s")
    ]
]);