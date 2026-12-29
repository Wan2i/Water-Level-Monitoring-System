<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AlertLog;
use App\Models\AlertNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AlertNotificationController extends Controller
{
    public function send(Request $request, string $alertId)
    {
        // Change this to match how your project identifies admins
        // abort_unless($request->user(), 403);

        $data = $request->validate([
            'area' => 'required|string|max:200',
            'message' => 'required|string|max:3500',
        ]);

        $record = AlertNotification::firstOrCreate(['alert_id' => $alertId]);

        // Only one request can claim the alert
        $claimed = AlertNotification::whereKey($record->id)
            ->whereIn('status', ['pending', 'failed'])
            ->update($data + ['status' => 'sending']);

        abort_unless($claimed, 409, 'This notification is already sending or sent.');

        try {
            $token = config('services.telegram.token');
            $ok = Http::timeout(10)
                ->post("https://api.telegram.org/bot{$token}/sendMessage", [
                    'chat_id' => config('services.telegram.chat_id'),
                    'text' => "Area: {$data['area']}\n\n{$data['message']}",
                ])
                ->json('ok') === true;
        } catch (\Throwable $e) {
            $ok = false; // don't log $e as is: it can contain the bot token
        }

        $record->update([
            'status' => $ok ? 'sent' : 'failed',
            'sent_at' => $ok ? now() : null,
        ]);

        return response()->json(['sent' => $ok], $ok ? 200 : 502);
    }

    public function sent()
    {
        return AlertNotification::where('status', 'sent')->pluck('alert_id');
    }

    public function acknowledgedCount(): JsonResponse
    {
        $sentAlertIds = AlertNotification::query()
            ->where('status', 'sent')
            ->select('alert_id');

        $count = AlertLog::query()
            ->whereNotIn('al_id', $sentAlertIds)
            ->count();

        return response()->json(['count' => $count]);
    }
}
