<?php

use App\Http\Controllers\Api\AlertController;
use App\Http\Controllers\Api\AlertNotificationController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\PredictionController;
use App\Http\Controllers\Api\ReadingController;
use Illuminate\Support\Facades\Route;

// ESP32 -> Laravel (protected by the shared device key)
Route::post('/readings', [ReadingController::class, 'store'])->middleware('device.key');

// React -> Laravel (read-only dashboards)
Route::get('/devices', [DeviceController::class, 'index']);
Route::get('/devices/{device}', [DeviceController::class, 'show']);
Route::get('/devices/{device}/readings', [ReadingController::class, 'index']);
Route::get('/devices/{device}/summary', [DeviceController::class, 'summary']);
Route::get('/alerts', [AlertController::class, 'index']);

// AI: reading history is free, generating costs money, so throttle it (5 per minute per IP).
Route::get('/devices/{device}/predictions', [PredictionController::class, 'index']);
Route::post('/devices/{device}/predictions', [PredictionController::class, 'store'])->middleware('throttle:5,1');

// Telegram Notification
Route::post('/alerts/{alertId}/notify', [AlertNotificationController::class, 'send'])->middleware('throttle:5,1');
Route::get('/alert-notifications', [AlertNotificationController::class, 'sent']);
Route::get('/alert-notifications/acknowledged-count', [AlertNotificationController::class, 'acknowledgedCount']);
