<?php
// 課題の結果だけを更新するAPI（POST）：id, result を受け取る
// 詳細画面の結果欄の自動保存で使う。空・空白のみは NULL（未入力）として保存し、他の項目は変更しない

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();
$id = require_body_id($body);

// result のキーそのものが無いときはエラーにする（意図せず結果を消さないため）
if (!array_key_exists('result', $body)) {
    throw new ApiException('結果が送信されていません');
}
$result = optional_long_text($body['result'], '結果');

$pdo = get_pdo();

// 課題があるか確認する。無ければ404
$stmt = $pdo->prepare('SELECT id FROM tasks WHERE id = ?');
$stmt->execute([$id]);
if ($stmt->fetch() === false) {
    send_error('課題が見つかりません', 404);
}

// 結果だけを更新する
$stmt = $pdo->prepare('UPDATE tasks SET result = ? WHERE id = ?');
$stmt->execute([$result, $id]);

// 更新後の課題を返す
send_success(fetch_task($pdo, $id));
