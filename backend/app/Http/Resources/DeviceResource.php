<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Device */
class DeviceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                => $this->device_id,
            'name'              => $this->name,
            'location_name'     => $this->location_name,
            'installation_type' => $this->whenLoaded('installType', fn () => $this->installType?->type),
            'is_active'         => $this->is_active,
            'last_seen'         => $this->last_seen?->toIso8601String(),
            'is_online'         => $this->last_seen !== null
                && $this->last_seen->gt(now()->subMinutes(config('water.offline_after_minutes'))),
            'latest_reading'    => ReadingResource::make($this->whenLoaded('latestReading')),
        ];
    }
}
