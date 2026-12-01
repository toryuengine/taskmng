<?php
// 課題の状態だけを更新するAPI（POST）：id, status を受け取る
// 詳細画面の状態プルダウンの自動保存で使う。完了日時は仕様書6.1のルールで設定し、他の項目は変更しない

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();
$id = require_body_id($body);
$status = require_status($body['status'] ?? null);
$pdo = get_pdo();

$pdo->beginTransaction();
try {
    // 課題の今の状態を、ロックして取得する。無ければ404
    $stmt = $pdo->prepare('SELECT status FROM tasks WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    $current = $stmt->fetch();
    if ($current === false) {
        throw new ApiException('課題が見つかりません', 404);
    }

    // 状態の変更から、完了日時の設定方法を決める
    $completedAt = completed_at_expression((int) $current['status'], $status);

    // 状態と完了日時だけを更新する
    $stmt = $pdo->prepare('UPDATE tasks SET status = ?, completed_at = ' . $completedAt . ' WHERE id = ?');
    $stmt->execute([$status, $id]);

    $pdo->commit();
} catch (Throwable $e) {
    // 失敗したときは、変更を取り消す
    $pdo->rollBack();
    throw $e;
}

// 更新後の課題を返す（画面で完了日時・更新日時・経過を表示し直すため）
send_success(fetch_task($pdo, $id));
