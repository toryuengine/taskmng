<?php
// 課題1件の取得API（GET）：?id= の課題を、分類名つきで返す

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('GET');

// URLの課題IDを読む
$id = require_query_id();

$pdo = get_pdo();

// 課題を取得する。無ければ404
$task = fetch_task($pdo, $id);
if ($task === null) {
    send_error('課題が見つかりません', 404);
}

send_success($task);
