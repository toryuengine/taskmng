<?php
// 分類の有効・無効を切り替えるAPI（POST）：type, id, is_active（1=有効、0=無効）
// 分類は物理削除しない。無効にしても、その分類を使っている課題はそのまま残る

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();

// 分類の種類・ID・切り替え後の状態を確認する
$type = $body['type'] ?? null;
$def = require_master_type($type);
$id = require_body_id($body);
$isActive = parse_int_value($body['is_active'] ?? null);
if ($isActive !== 0 && $isActive !== 1) {
    throw new ApiException('有効・無効の値が正しくありません');
}

$pdo = get_pdo();

// 対象の分類があることを確認する。無ければ404
if (fetch_master($pdo, $type, $id) === null) {
    send_error($def['label'] . 'が見つかりません', 404);
}

// 有効・無効だけを更新する（IDで1件だけ）
$stmt = $pdo->prepare('UPDATE ' . $def['table'] . ' SET is_active = ? WHERE id = ?');
$stmt->execute([$isActive, $id]);

send_success(fetch_master($pdo, $type, $id));
