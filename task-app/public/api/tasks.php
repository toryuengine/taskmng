<?php
// 課題一覧API（GET）：全課題を、project名・カテゴリー名・action名つきで返す
// 並び順は作成日時の古い順、同じ場合はIDの小さい順。カテゴリー未設定の課題も返す

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('GET');

$pdo = get_pdo();

// 課題と分類名をまとめて取得する（カテゴリーは未設定の課題があるため LEFT JOIN）
$sql = 'SELECT t.id, t.project_id, p.name AS project_name,'
    . ' t.category_id, c.name AS category_name,'
    . ' t.action_id, a.name AS action_name,'
    . ' t.title, t.status, t.completed_at, t.created_at, t.updated_at'
    . ' FROM tasks t'
    . ' INNER JOIN projects p ON p.id = t.project_id'
    . ' LEFT JOIN categories c ON c.id = t.category_id'
    . ' INNER JOIN actions a ON a.id = t.action_id'
    . ' ORDER BY t.created_at ASC, t.id ASC';
$stmt = $pdo->prepare($sql);
$stmt->execute();
$tasks = $stmt->fetchAll();

send_success($tasks);
