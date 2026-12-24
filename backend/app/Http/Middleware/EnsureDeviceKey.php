<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureDeviceKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('water.device_api_key');
        $given = (string) $request->header('X-Device-Key', '');

        // An unset key must never mean "open door".
        if ($expected === '' || ! hash_equals($expected, $given)) {
            return response()->json(['message' => 'Unauthorized device.'], 401);
        }

        return $next($request);
    }
}
