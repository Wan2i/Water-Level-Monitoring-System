<?php

namespace App\Services;

use App\Models\Device;
use App\Models\PredictionResult;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use RuntimeException;

final class GeminiPredictionService
{
    /**
     * @throws \Illuminate\Http\Client\ConnectionException
     * @throws \Illuminate\Http\Client\RequestException
     */
    public function predict(Device $device): PredictionResult
    {
        $apiKey = config('services.gemini.key')
            ?? throw new RuntimeException('GEMINI_API_KEY is not configured.');

        $readings = $device->sensorReadings()
            ->with('rainCondition')
            ->where('recorded_at', '>=', now()->subMinutes(config('water.prediction_window_minutes')))
            ->orderBy('recorded_at')
            ->get()
            ->values();

        if ($readings->count() < 5) {
            throw ValidationException::withMessages([
                'device' => 'Not enough recent readings to make a prediction.',
            ]);
        }

        // Compute the trend ourselves. An LLM guessing arithmetic is the weakest
        // link in this chain, so give it the facts and let it judge risk.
        $first = $readings->first();
        $last = $readings->last();
        $minutes = max(1, abs($first->recorded_at->diffInSeconds($last->recorded_at)) / 60);
        $ratePerMinute = ((float) $last->water_level - (float) $first->water_level) / $minutes;

        // Cap the prompt at ~30 points.
        $step = max(1, intdiv($readings->count(), 30));
        $series = $readings
            ->filter(fn ($r, $i) => $i % $step === 0)
            ->map(fn ($r) => [
                'time'      => $r->recorded_at->format('H:i:s'),
                'level_cm'  => (float) $r->water_level,
                'percent'   => (float) $r->water_level_percent,
                'rain'      => $r->rainCondition?->description,
            ])
            ->values()
            ->all();

        $prompt = implode("\n", [
            'You are a flood early-warning analyst for a water monitoring system.',
            "Installation: {$device->installType?->type}, location: {$device->location_name}.",
            sprintf('Current level: %.2f cm (%.1f%%). Trend: %+.3f cm/min over %d minutes.',
                (float) $last->water_level, (float) $last->water_level_percent, $ratePerMinute, (int) $minutes),
            sprintf('Warning threshold: %.0f%%, critical threshold: %.0f%%.',
                config('water.level.warning_percent'), config('water.level.critical_percent')),
            'Recent readings (oldest first): ' . json_encode($series),
            'Predict the water level (cm) some minutes from now, between 5 and 120 minutes ahead,',
            'and classify the flood risk as Low, Medium or High.',
        ]);

        $model = config('services.gemini.model');

        $response = Http::withHeaders(['x-goog-api-key' => $apiKey])
            ->timeout(20)
            ->retry(2, 500)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                'contents' => [['parts' => [['text' => $prompt]]]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'responseSchema' => [
                        'type' => 'OBJECT',
                        'properties' => [
                            'predicted_water_level_cm' => ['type' => 'NUMBER'],
                            'minutes_ahead'            => ['type' => 'INTEGER'],
                            'risk'                     => ['type' => 'STRING', 'enum' => ['Low', 'Medium', 'High']],
                        ],
                        'required' => ['predicted_water_level_cm', 'minutes_ahead', 'risk'],
                    ],
                ],
            ])
            ->throw();

        $payload = json_decode((string) $response->json('candidates.0.content.parts.0.text'), true);

        // Never trust model output. Validate it like any other external input.
        $validated = Validator::make(is_array($payload) ? $payload : [], [
            'predicted_water_level_cm' => ['required', 'numeric', 'min:0'],
            'minutes_ahead'            => ['required', 'integer', 'between:1,240'],
            'risk'                     => ['required', 'in:Low,Medium,High'],
        ])->validate();

        return PredictionResult::create([
            'device_id'             => $device->device_id,
            'predicted_water_level' => $validated['predicted_water_level_cm'],
            'predicted_time'        => now()->addMinutes($validated['minutes_ahead']),
            'predicted_risk'        => $validated['risk'],
            'generated_at'          => now(),
        ]);
    }
}
