<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PredictionResult */
class PredictionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                    => $this->prediction_id,
            'device_id'             => $this->device_id,
            'predicted_water_level' => (float) $this->predicted_water_level,
            'predicted_time'        => $this->predicted_time?->toIso8601String(),
            'predicted_risk'        => $this->predicted_risk,
            'generated_at'          => $this->generated_at?->toIso8601String(),
        ];
    }
}
