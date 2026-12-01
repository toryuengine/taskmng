<?php
// 課題の登録API（POST）：project_id, category_id, action_id, title, detail を受け取り、課題を登録する
// 状態は「未完了」で登録する。作成日時・更新日時はDBが自動で入れる

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();
$pdo = get_pdo();

// 分類を確認する（新規登録では有効な分類だけを受け付ける）
[$projectId, $categoryId, $actionId] = validate_task_masters($pdo, $body, null);

// 課題名（必須・200文字以内）と課題詳細（任意）を確認する
$title = require_text($body['title'] ?? null, '課題名', TITLE_MAX_LENGTH);
$detail = optional_long_text($body['detail'] ?? null, '課題詳細');

// 課題を登録する
$stmt = $pdo->prepare(
    'INSERT INTO tasks (project_id, category_id, action_id, title, detail, status)'
    . ' VALUES (?, ?, ?, ?, ?, ?)'
);
$stmt->execute([$projectId, $categoryId, $actionId, $title, $detail, STATUS_OPEN]);
$newId = (int) $pdo->lastInsertId();

// 登録した課題を返す
send_success(fetch_task($pdo, $newId), 201);
