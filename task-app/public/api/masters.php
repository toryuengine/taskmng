<?php
// 分類一覧API（GET）：?type=project|category|action の分類を、使用中の課題数つきで返す
// active_only=1 で有効なものだけ。category は project_id で絞り込める
// 並び順は sort_order、id の昇順。category は projectの表示順 → カテゴリーの表示順

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('GET');

// 分類の種類を確認する（テーブル名・列名は対応表から決める）
$type = $_GET['type'] ?? null;
$def = require_master_type($type);
$table = $def['table'];
$taskColumn = $def['task_column'];

// 有効なものだけにするか
$activeOnly = ($_GET['active_only'] ?? '') === '1';

$pdo = get_pdo();
$params = [];

if ($type === 'category') {
    // カテゴリー：所属するproject名も返し、projectの表示順 → カテゴリーの表示順に並べる
    $sql = 'SELECT m.id, m.project_id, p.name AS project_name, p.is_active AS project_is_active,'
        . ' m.name, m.sort_order, m.is_active, m.created_at, m.updated_at,'
        . ' (SELECT COUNT(*) FROM tasks t WHERE t.category_id = m.id) AS task_count'
        . ' FROM categories m'
        . ' INNER JOIN projects p ON p.id = m.project_id';
    $conditions = [];

    // 有効なものだけにする
    if ($activeOnly) {
        $conditions[] = 'm.is_active = 1';
    }

    // 指定したprojectのカテゴリーに絞る
    $projectIdValue = $_GET['project_id'] ?? null;
    if ($projectIdValue !== null && $projectIdValue !== '') {
        $projectId = parse_id_value($projectIdValue);
        if ($projectId === null) {
            throw new ApiException('projectのIDが正しくありません');
        }
        $conditions[] = 'm.project_id = ?';
        $params[] = $projectId;
    }

    if (count($conditions) > 0) {
        $sql .= ' WHERE ' . implode(' AND ', $conditions);
    }
    $sql .= ' ORDER BY p.sort_order ASC, p.id ASC, m.sort_order ASC, m.id ASC';
} else {
    // project・action：同じ構成のテーブル
    $sql = 'SELECT m.id, m.name, m.sort_order, m.is_active, m.created_at, m.updated_at,'
        . ' (SELECT COUNT(*) FROM tasks t WHERE t.' . $taskColumn . ' = m.id) AS task_count'
        . ' FROM ' . $table . ' m';

    // 有効なものだけにする
    if ($activeOnly) {
        $sql .= ' WHERE m.is_active = 1';
    }
    $sql .= ' ORDER BY m.sort_order ASC, m.id ASC';
}

// 分類の一覧を取得する
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

// 件数を整数にそろえる
for ($i = 0; $i < count($rows); $i++) {
    $rows[$i]['task_count'] = (int) $rows[$i]['task_count'];
}

send_success($rows);
