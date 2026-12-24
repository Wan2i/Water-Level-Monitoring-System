<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSensorReadingRequest;
use App\Http\Resources\ReadingResource;
use App\Models\Device;
use App\Services\ReadingIngestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReadingController extends Controller
{
    // POST /api/readings  (called by the ESP32)
    public function store(StoreSensorReadingRequest $request, ReadingIngestService $ingest): JsonResponse
    {
        $device = Device::findOrFail($request->validated('device_id'));

        if (! $device->is_active) {
            return response()->json(['message' => 'This device is inactive.'], 403);
        }

        $reading = $ingest->ingest($device, $request->validated());

        // The microcontroller needs an acknowledgement, not a full model dump.
        return response()->json([
            'message'    => 'Reading stored.',
            'reading_id' => $reading->sr_id,
        ], 201);
    }

    // GET /api/devices/{device}/readings?from=&to=&limit=  (called by React)
    public function index(Request $request, Device $device): AnonymousResourceCollection
    {
        $params = $request->validate([
            'from'  => ['nullable', 'date'],
            'to'    => ['nullable', 'date', 'after_or_equal:from'],
            'limit' => ['nullable', 'integer', 'between:1,1000'],
        ]);

        $readings = $device->sensorReadings()
            ->with(['rainCondition', 'measurementStatus'])
            ->when($params['from'] ?? null, fn ($q, $from) => $q->where('recorded_at', '>=', $from))
            ->when($params['to'] ?? null, fn ($q, $to) => $q->where('recorded_at', '<=', $to))
            ->orderByDesc('recorded_at')
            ->limit($params['limit'] ?? 100)
            ->get()
            ->reverse()      // newest N rows, returned oldest first so charts can plot directly
            ->values();

        return ReadingResource::collection($readings);
    }
}
