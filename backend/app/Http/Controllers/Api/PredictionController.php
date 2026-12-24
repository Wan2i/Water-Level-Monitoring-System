<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PredictionResource;
use App\Models\Device;
use App\Services\GeminiPredictionService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PredictionController extends Controller
{
    // GET /api/devices/{device}/predictions
    public function index(Device $device): AnonymousResourceCollection
    {
        return PredictionResource::collection(
            $device->predictionResults()->orderByDesc('generated_at')->limit(10)->get()
        );
    }

    // POST /api/devices/{device}/predictions  (generates a new one via Gemini)
    public function store(Device $device, GeminiPredictionService $gemini): JsonResponse|PredictionResource
    {
        try {
            $prediction = $gemini->predict($device);
        } catch (ConnectionException | RequestException $e) {
            report($e);   // full detail goes to storage/logs, not to the client

            return response()->json(['message' => 'AI service is unavailable. Try again shortly.'], 502);
        }

        return (new PredictionResource($prediction))->response()->setStatusCode(201);
    }
}
