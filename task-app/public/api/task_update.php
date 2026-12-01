<?php
// 課題の更新API（POST）：id, project_id, category_id, action_id, title, detail, result（任意）, status を受け取り、課題を更新する
// result を送らなかった場合は、結果を変更しない。完了日時は仕様書6.1のルールで設定する

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();
$id = require_body_id($body);
$pdo = get_pdo();

$pdo->beginTransaction();
try {
    // 更新する課題を、ほかの更新と重ならないようにロックして取得する。無ければ404
    $stmt = $pdo->prepare('SELECT id, project_id, category_id, action_id, status FROM tasks WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    $current = $stmt->fetch();
    if ($current === false) {
        throw new ApiException('課題が見つかりません', 404);
    }

    // 分類を確認する（変更前と同じ分類なら、無効でも受け付ける）
    [$projectId, $categoryId, $actionId] = validate_task_masters($pdo, $body, $current);

    // 課題名・課題詳細・状態を確認する
    $title = require_text($body['title'] ?? null, '課題名', TITLE_MAX_LENGTH);
    $detail = optional_long_text($body['detail'] ?? null, '課題詳細');
    $status = require_status($body['status'] ?? null);

    // 状態の変更から、完了日時の設定方法を決める
    $completedAt = completed_at_expression((int) $current['status'], $status);

    // 更新する列と値（result は送られたときだけ更新する）
    $sql = 'UPDATE tasks SET project_id = ?, category_id = ?, action_id = ?, title = ?, detail = ?, status = ?,'
        . ' completed_at = ' . $completedAt;
    $params = [$projectId, $categoryId, $actionId, $title, $detail, $status];
    if (array_key_exists('result', $body)) {
        $sql .= ', result = ?';
        $params[] = optional_long_text($body['result'], '結果');
    }
    $sql .= ' WHERE id = ?';
    $params[] = $id;

    // 課題を更新する
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $pdo->commit();
} catch (Throwable $e) {
    // 失敗したときは、変更を取り消す
    $pdo->rollBack();
    throw $e;
}

// 更新後の課題を返す
send_success(fetch_task($pdo, $id));
