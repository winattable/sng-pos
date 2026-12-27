<?php

declare(strict_types=1);

namespace Sng\Core;

final class Jwt
{
    public static function encode(array $payload, string $secret, int $ttlSeconds, string $issuer): string
    {
        $now = time();
        $claims = array_merge($payload, [
            'iss' => $issuer,
            'iat' => $now,
            'exp' => $now + $ttlSeconds,
        ]);

        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $body = self::base64UrlEncode(json_encode($claims));
        $sig = hash_hmac('sha256', "$header.$body", $secret, true);

        return "$header.$body." . self::base64UrlEncode($sig);
    }

    public static function decode(string $token, string $secret): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$headerB64, $bodyB64, $sigB64] = $parts;
        $expected = self::base64UrlEncode(hash_hmac('sha256', "$headerB64.$bodyB64", $secret, true));
        if (!hash_equals($expected, $sigB64)) {
            return null;
        }
        $payload = json_decode(self::base64UrlDecode($bodyB64), true);
        if (!is_array($payload)) {
            return null;
        }
        if (isset($payload['exp']) && time() > (int) $payload['exp']) {
            return null;
        }
        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/')) ?: '';
    }
}
