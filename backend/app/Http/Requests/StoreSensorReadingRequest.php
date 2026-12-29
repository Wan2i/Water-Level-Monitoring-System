<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSensorReadingRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Temporary: allow requests during development.
        return true;
    }

    public function rules(): array
    {
        return [
            'device_id' => [
                'required',
                'integer',
                'exists:devices,device_id',
            ],

            'distance' => [
                'required',
                'numeric',
                'min:0',
            ],

            'water_level' => [
                'required',
                'numeric',
                'min:0',
            ],

            'water_level_percent' => [
                'required',
                'numeric',
                'between:0,100',
            ],

            'rain_sensor_value' => [
                'required',
                'numeric',
            ],

            'recorded_at' => [
                'nullable',
                'date',
                'before_or_equal:+1 minute',
            ],
        ];
    }
}