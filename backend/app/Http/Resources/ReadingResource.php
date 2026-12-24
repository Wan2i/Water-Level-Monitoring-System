<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\SensorReading */
class ReadingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        // 'decimal:2' casts yield strings ("12.50"). Cast to float so the
        // TypeScript side receives `number`, not `string`.
        return [
            'id'                  => $this->sr_id,
            'device_id'           => $this->device_id,
            'distance'            => (float) $this->distance,
            'water_level'         => (float) $this->water_level,
            'water_level_percent' => (float) $this->water_level_percent,
            'rain_sensor_value'   => (float) $this->rain_sensor_value,
            'rain_condition'      => $this->whenLoaded('rainCondition', fn () => $this->rainCondition?->description),
            'status'              => $this->whenLoaded('measurementStatus', fn () => $this->measurementStatus?->status),
            'recorded_at'         => $this->recorded_at?->toIso8601String(),
            'received_at'         => $this->received_at?->toIso8601String(),
        ];
    }
}
