<?php
// 課題の削除API（POST）：id を受け取り、課題を削除する
// 削除の前に、課題の内容を分類名つきで削除専用テーブル（deleted_tasks）へ保存する
// 保存と削除は1つのトランザクションで行い、保存に失敗したときは削除もしない

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();
$id = require_body_id($body);
$pdo = get_pdo();

$pdo->beginTransaction();
try {
    // 削除する課題をロックして、あることを確認する。無ければ404（二重に削除しても控えは増えない）
    $stmt = $pdo->prepare('SELECT id FROM tasks WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    if ($stmt->fetch() === false) {
        throw new ApiException('課題が見つかりません', 404);
    }

    // 課題の内容を、削除時点の分類名つきで削除専用テーブルへ保存する
    $copySql = 'INSERT INTO deleted_tasks'
        . ' (task_id, project_id, project_name, category_id, category_name, action_id, action_name,'
        . ' title, detail, result, status, completed_at, created_at, updated_at)'
        . ' SELECT t.id, t.project_id, p.name, t.category_id, c.name, t.action_id, a.name,'
        . ' t.title, t.detail, t.result, t.status, t.completed_at, t.created_at, t.updated_at'
        . ' FROM tasks t'
        . ' INNER JOIN projects p ON p.id = t.project_id'
        . ' LEFT JOIN categories c ON c.id = t.category_id'
        . ' INNER JOIN actions a ON a.id = t.action_id'
        . ' WHERE t.id = ?';
    $stmt = $pdo->prepare($copySql);
    $stmt->execute([$id]);

    // 控えが1件保存できたことを確認する（できていなければ削除しない）
    if ($stmt->rowCount() !== 1) {
        throw new RuntimeException('deleted_tasks への保存に失敗しました: task_id=' . $id);
    }

    // 課題を削除する（IDで1件だけ）
    $stmt = $pdo->prepare('DELETE FROM tasks WHERE id = ?');
    $stmt->execute([$id]);

    $pdo->commit();
} catch (Throwable $e) {
    // 失敗したときは、保存も削除も取り消す
    $pdo->rollBack();
    throw $e;
}

send_success(['id' => $id]);
