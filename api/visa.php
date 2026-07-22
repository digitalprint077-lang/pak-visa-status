<?php
require __DIR__ . '/config.php';

$q = trim((string) ($_GET['q'] ?? $_GET['ref'] ?? ''));
$record = find_visa($q);
if (!$record) {
    json_out(['error' => 'No record found'], 404);
}
json_out($record);
