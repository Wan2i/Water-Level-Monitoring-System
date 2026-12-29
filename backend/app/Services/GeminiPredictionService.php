<?php

namespace App\Services;

use App\Models\Device;
use App\Models\PredictionResult;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class GeminiPredictionService
{
    private const HISTORY = 6;
    private const STEP_SECONDS = 30;
    private const STEPS = 3;

    /**
     * @throws \Illuminate\Http\Client\ConnectionException
     * @throws \Illuminate\Http\Client\RequestException
     */
    public function predict(Device $device): Collection
    {
        $apiKey = config('services.gemini.key')
            ?? throw new RuntimeException('GEMINI_API_KEY is not configured.');

        // Newest 6, then flipped to oldest-first
        $readings = $device->sensorReadings()
            ->where('recorded_at', '>=', now()->subMinutes(4))
            ->where('recorded_at', '<=', now()->addSeconds(5))
            ->orderByDesc('recorded_at')
            ->limit(self::HISTORY)
            ->get()->reverse()->values();

        if ($readings->count() < self::HISTORY
            || $readings->last()->recorded_at->lt(now()->subMinute())) {
            throw ValidationException::withMessages(['device' => 'Not enough fresh readings.']);
        }

        $span = $readings->last()->recorded_at->getTimestamp()
            - $readings->first()->recorded_at->getTimestamp();

        if ($span > 190) {
            throw ValidationException::withMessages([
                'device' => 'Readings have a gap. Waiting for continuous data.',
            ]);
        }

        $anchor = $readings->last()->recorded_at;

        $series = $readings->map(fn ($r) => [
            'seconds'  => $r->recorded_at->getTimestamp() - $anchor->getTimestamp(),
            'level_cm' => (float) $r->water_level,
            'percent'  => (float) $r->water_level_percent,
        ])->all();

        $prompt = implode("\n", [
            'You are a flood early-warning analyst.',
            'Readings, oldest first (seconds relative to the latest): ' . json_encode($series),
            sprintf('Warning at %.0f%%, critical at %.0f%%.',
                config('water.level.warning_percent'), config('water.level.critical_percent')),
            'Return exactly 3 predictions, in order, for +30, +60 and +90 seconds.',
        ]);

        $model = config('services.gemini.model');

        $response = Http::withHeaders(['x-goog-api-key' => $apiKey])
            ->timeout(25)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                'contents' => [['parts' => [['text' => $prompt]]]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'responseSchema' => [
                        'type' => 'ARRAY',
                        'minItems' => self::STEPS,
                        'maxItems' => self::STEPS,
                        'items' => [
                            'type' => 'OBJECT',
                            'properties' => [
                                'level_cm' => ['type' => 'NUMBER'],
                                'risk'     => ['type' => 'STRING', 'enum' => ['Low', 'Medium', 'High']],
                            ],
                            'required' => ['level_cm', 'risk'],
                        ],
                    ],
                ],
            ])
            ->throw();

        $payload = json_decode((string) $response->json('candidates.0.content.parts.0.text'), true);

        // Never trust model output
        $valid = Validator::make(['items' => $payload], [
            'items'            => ['required', 'array', 'list', 'size:' . self::STEPS],
            'items.*.level_cm' => ['required', 'numeric', 'min:0'],
            'items.*.risk'     => ['required', 'in:Low,Medium,High'],
        ])->validate();

        $now = now();

        // All three rows or none
        return DB::transaction(fn () => new Collection(array_map(
            fn (array $item, int $i) => PredictionResult::create([
                'device_id'             => $device->device_id,
                'predicted_water_level' => $item['level_cm'],
                'predicted_time'        => $anchor->copy()->addSeconds(($i + 1) * self::STEP_SECONDS),
                'predicted_risk'        => $item['risk'],
                'generated_at'          => $now,
            ]),
            $valid['items'],
            range(0, self::STEPS - 1),
        )));
    }
}