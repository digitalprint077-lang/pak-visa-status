<?php
require dirname(__DIR__) . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'Method not allowed'], 405);
}

$body = read_json_body();
$username = trim((string) ($body['username'] ?? $_POST['username'] ?? ''));
$password = (string) ($body['password'] ?? $_POST['password'] ?? '');

$admin = read_admin();
$adminUser = (string) ($admin['username'] ?? DEFAULT_ADMIN_USER);

if ($username === $adminUser && verify_admin_password($password, $admin)) {
    $_SESSION['pakvisa_admin'] = true;
    $_SESSION['pakvisa_user'] = $adminUser;
    json_out([
        'token' => session_id(),
        'username' => $adminUser,
    ]);
}

json_out(['error' => 'Invalid username or password'], 401);
