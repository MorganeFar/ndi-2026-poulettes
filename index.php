<?php
$base    = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
$chemin  = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$chemin  = substr($chemin, strlen($base)) ?: '/';
$chemin  = rawurldecode($chemin);   // "Salle%201" -> "Salle 1" (avant escapeshellarg)
$verbose = ($_POST['verbose'] ?? '') === 'true';

$schema  = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$baseUrl = $schema . '://' . $_SERVER['HTTP_HOST'] . $base;

$cmd = 'node ' . escapeshellarg(__DIR__ . '/parseCURL.js')
     . ' ' . escapeshellarg($chemin)
     . ' ' . ($verbose ? 'verbose' : 'normal')
     . ' ' . escapeshellarg($baseUrl);

header('Content-Type: text/plain; charset=utf-8');
echo shell_exec($cmd . ' 2>&1');