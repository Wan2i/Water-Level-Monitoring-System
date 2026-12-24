<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\AlertLog */
class AlertResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'           => $this->al_id,
            'device_id'    => $this->device_id,
            'device_name'  => $this->whenLoaded('device', fn () => $this->device?->name),
            'severity'     => $this->whenLoaded('severity', fn () => $this->severity?->description),
            'water_level'  => (float) $this->water_level,
            'triggered_at' => $this->triggered_at?->toIso8601String(),
        ];
    }
}
