<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DeviceResource;
use App\Models\Device;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

class DeviceController extends Controller
{
    // GET /api/devices
    public function index(): AnonymousResourceCollection
    {
        $devices = Device::with([
            'installType',
            'latestReading.rainCondition',
            'latestReading.measurementStatus',
        ])
            ->orderBy('name')
            ->orderBy('device_id')
            ->get();

        return DeviceResource::collection($devices);
    }

    // GET /api/devices/{device}
    public function show(Device $device): JsonResource
    {
        $device->load([
            'installType',
            'latestReading.rainCondition',
            'latestReading.measurementStatus',
        ]);

        return DeviceResource::make($device);
    }

    // GET /api/devices/{device}/summary
    public function summary(Device $device, Request $request): JsonResponse
    {
        $periodEnd = now();
        $periodStart = $periodEnd->copy()->subDay();

        $device->load([
            'installType',
            'latestReading.rainCondition',
            'latestReading.measurementStatus',
        ]);

        $stats = $device->sensorReadings()
            ->whereBetween('recorded_at', [$periodStart, $periodEnd])
            ->selectRaw(
                'COUNT(*) as reading_count, AVG(water_level) as average_water_level, MIN(water_level) as minimum_water_level, MAX(water_level) as maximum_water_level'
            )
            ->first();

        return response()->json([
            'data' => [
                'device' => DeviceResource::make($device)->resolve($request),
                'period_start' => $periodStart->toIso8601String(),
                'period_end' => $periodEnd->toIso8601String(),
                'reading_count' => (int) $stats->reading_count,
                'average_water_level' => $stats->average_water_level === null
                    ? null
                    : (float) $stats->average_water_level,
                'minimum_water_level' => $stats->minimum_water_level === null
                    ? null
                    : (float) $stats->minimum_water_level,
                'maximum_water_level' => $stats->maximum_water_level === null
                    ? null
                    : (float) $stats->maximum_water_level,
            ],
        ]);
    }
}
