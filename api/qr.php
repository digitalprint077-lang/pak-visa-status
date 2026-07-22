<?php
/**
 * QR PNG proxy — works on shared hosting (uses qrserver API).
 * Usage: /api/qr.php?data=URL&size=180
 */
declare(strict_types=1);

$data = trim((string) ($_GET['data'] ?? ''));
$size = (int) ($_GET['size'] ?? 180);
$size = max(64, min(512, $size));

if ($data === '') {
    http_response_code(400);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Missing data']);
    exit;
}

$api = 'https://api.qrserver.com/v1/create-qr-code/?size=' . $size . 'x' . $size . '&data=' . rawurlencode($data);

$img = false;
if (function_exists('curl_init')) {
    $ch = curl_init($api);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $img = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code < 200 || $code >= 300) {
        $img = false;
    }
} elseif (ini_get('allow_url_fopen')) {
    $img = @file_get_contents($api);
}

if ($img === false || $img === '') {
    http_response_code(502);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'QR generation failed']);
    exit;
}

header('Content-Type: image/png');
header('Cache-Control: no-store');
echo $img;
