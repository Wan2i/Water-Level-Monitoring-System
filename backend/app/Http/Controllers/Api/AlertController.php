<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AlertResource;
use App\Models\AlertLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AlertController extends Controller
{
    // GET /api/alerts?device_id=&severity=&search=&page=&per_page=
    public function index(Request $request): AnonymousResourceCollection
    {
        $params = $request->validate([
            'device_id' => ['nullable', 'integer', 'exists:devices,device_id'],
            'severity' => ['nullable', 'in:Warning,Critical'],
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $alerts = AlertLog::with(['severity', 'device'])
            ->when($params['device_id'] ?? null, fn ($q, $id) => $q->where('device_id', $id))
            ->when(
                $params['severity'] ?? null,
                fn ($q, $severity) => $q->whereHas(
                    'severity',
                    fn ($severityQuery) => $severityQuery->where('description', $severity)
                )
            )
            ->when($params['search'] ?? null, function ($q, $search): void {
                $pattern = '%'.$search.'%';

                $q->where(function ($searchQuery) use ($pattern, $search): void {
                    $searchQuery->whereHas('device', fn ($deviceQuery) => $deviceQuery
                        ->where('name', 'like', $pattern)
                        ->orWhere('location_name', 'like', $pattern));

                    if (filter_var($search, FILTER_VALIDATE_INT) !== false) {
                        $searchQuery->orWhere('al_id', (int) $search);
                    }

                    $searchQuery
                        ->orWhereHas('severity', fn ($severityQuery) => $severityQuery
                            ->where('description', 'like', $pattern))
                        ->orWhere('water_level', 'like', $pattern);
                });
            })
            ->orderByDesc('triggered_at')
            ->paginate($params['per_page'] ?? 20);

        return AlertResource::collection($alerts);
    }
}
