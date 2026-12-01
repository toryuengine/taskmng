<?php
// 削除した課題の一覧API（GET）：削除専用テーブル（deleted_tasks）の全件を返す
// 並び順は削除日時の新しい順、同じ場合はIDの大きい順。読み取り専用で、データは変更しない

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('GET');

$pdo = get_pdo();

// 削除した課題の控えを取得する
$sql = 'SELECT id, task_id, project_id, project_name, category_id, category_name, action_id, action_name,'
    . ' title, detail, result, status, completed_at, created_at, updated_at, deleted_at'
    . ' FROM deleted_tasks'
    . ' ORDER BY deleted_at DESC, id DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute();

send_success($stmt->fetchAll());
