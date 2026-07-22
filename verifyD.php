<?php
/**
 * Public verify URL (QR / share link).
 * Example: /e-visa/verifyD.php?t=TOKEN
 * Serves the same result page; js/app.js reads ?t= and loads the record.
 */
header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
readfile(dirname(__DIR__) . DIRECTORY_SEPARATOR . 'index.html');
