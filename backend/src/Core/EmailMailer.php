<?php

declare(strict_types=1);

namespace Sng\Core;

$vendorAutoload = __DIR__ . '/../../vendor/autoload.php';
if (file_exists($vendorAutoload)) {
    require_once $vendorAutoload;
} else {
    require_once __DIR__ . '/../../vendor/phpmailer/src/Exception.php';
    require_once __DIR__ . '/../../vendor/phpmailer/src/PHPMailer.php';
    require_once __DIR__ . '/../../vendor/phpmailer/src/SMTP.php';
}

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;

final class EmailMailer
{
    public static function sendOtpEmail(array $config, string $toEmail, string $otpCode, string $recipientName = 'Merchant'): array
    {
        $smtp = $config['smtp'] ?? [];
        $user = trim((string) ($smtp['username'] ?? ''));
        $pass = trim((string) ($smtp['password'] ?? ''));

        if ($user === '' || $pass === '' || str_contains($user, 'your-gmail') || str_contains($pass, 'YOUR_GMAIL_APP_PASSWORD')) {
            return [
                'sent' => false,
                'error' => 'SMTP credentials are not configured yet in backend/config/config.php.',
            ];
        }

        $mail = new PHPMailer(true);
        try {
            $mail->isSMTP();
            $mail->Host = (string) ($smtp['host'] ?? 'smtp.gmail.com');
            $mail->SMTPAuth = true;
            $mail->Username = $user;
            $mail->Password = $pass;
            $enc = strtolower((string) ($smtp['encryption'] ?? 'tls'));
            $mail->SMTPSecure = $enc === 'ssl' ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
            $mail->Port = (int) ($smtp['port'] ?? 587);
            $mail->CharSet = 'UTF-8';

            $fromEmail = (string) ($smtp['from_email'] ?? $user);
            $fromName = (string) ($smtp['from_name'] ?? 'SNG POS Security');
            $mail->setFrom($fromEmail, $fromName);
            $mail->addAddress($toEmail, $recipientName);

            $mail->isHTML(true);
            $mail->Subject = "{$otpCode} is your SNG POS login verification code";
            $mail->Body = self::buildOtpHtml($otpCode, $recipientName);
            $mail->AltBody = "Hello {$recipientName},\n\nYour SNG POS login OTP is: {$otpCode}\nThis code expires in 10 minutes.\n\nIf you did not request this, ignore this email.";

            $mail->send();
            return ['sent' => true];
        } catch (MailException $e) {
            return [
                'sent' => false,
                'error' => 'PHPMailer error: ' . $mail->ErrorInfo,
            ];
        }
    }

    private static function buildOtpHtml(string $otpCode, string $recipientName): string
    {
        $safeName = htmlspecialchars($recipientName, ENT_QUOTES, 'UTF-8');
        $safeOtp = htmlspecialchars($otpCode, ENT_QUOTES, 'UTF-8');

        return <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#F6F8FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <div style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E6EAF2;border-radius:20px;padding:28px;">
    <div style="font-size:22px;font-weight:900;font-style:italic;color:#1560E0;margin-bottom:14px;">SNG POS</div>
    <h2 style="margin:0 0 8px;font-size:18px;color:#111827;">Your login verification code</h2>
    <p style="margin:0 0 20px;font-size:14px;color:#5F6B7A;line-height:1.5;">
      Hi {$safeName}, enter the 6-digit code below to finish signing in to your SNG POS counter.
    </p>
    <div style="background:#EEF5FF;border:1px solid #C5DBFA;border-radius:16px;padding:18px;text-align:center;margin-bottom:20px;">
      <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#1560E0;">{$safeOtp}</span>
    </div>
    <p style="margin:0;font-size:12.5px;color:#5F6B7A;">
      This code expires in 10 minutes. Never share it with anyone.
    </p>
  </div>
</body>
</html>
HTML;
    }
}
