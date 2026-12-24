<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AlertResource;
use App\Models\AlertLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AlertController extends Controller
{
    // GET /api/alerts?device_id=&per_page=
    public function index(Request $request): AnonymousResourceCollection
    {
        $params = $request->validate([
            'device_id' => ['nullable', 'integer', 'exists:devices,device_id'],
            'per_page'  => ['nullable', 'integer', 'between:1,100'],
        ]);

        $alerts = AlertLog::with(['severity', 'device'])
            ->when($params['device_id'] ?? null, fn ($q, $id) => $q->where('device_id', $id))
            ->orderByDesc('triggered_at')
            ->paginate($params['per_page'] ?? 20);

        return AlertResource::collection($alerts);
    }
}
