<?php
// 分類の追加・更新API（POST）：type, id（編集時のみ）, project_id（categoryの追加時のみ）, name, sort_order
// id があれば更新、無ければ追加する。同じ名前の分類は登録できない（カテゴリーは同じproject内のみ不可）

declare(strict_types=1);

require __DIR__ . '/db.php';

require_method('POST');

$body = read_json_body();

// 分類の種類を確認する（テーブル名は対応表から決める）
$type = $body['type'] ?? null;
$def = require_master_type($type);
$table = $def['table'];
$label = $def['label'];

// 名前（必須・100文字以内）を確認する
$name = require_text($body['name'] ?? null, $label . 'の名前', MASTER_NAME_MAX_LENGTH);

// 表示順（整数・省略時は0）を確認する
$sortOrderValue = $body['sort_order'] ?? null;
if ($sortOrderValue === null || $sortOrderValue === '') {
    $sortOrder = 0;
} else {
    $sortOrder = parse_int_value($sortOrderValue);
    if ($sortOrder === null) {
        throw new ApiException('表示順は整数で入力してください');
    }
}

// 編集か追加かを決める（id があれば編集）
$idValue = $body['id'] ?? null;
$isEdit = $idValue !== null && $idValue !== '';
$id = null;
if ($isEdit) {
    $id = parse_id_value($idValue);
    if ($id === null) {
        throw new ApiException('IDが正しくありません');
    }
}

$pdo = get_pdo();

$pdo->beginTransaction();
try {
    // 所属するproject（カテゴリーのみ）を決める
    $projectId = null;
    if ($isEdit) {
        // 編集：対象があることを確認する。カテゴリーの所属projectは変更しない
        $current = fetch_master($pdo, $type, $id);
        if ($current === null) {
            throw new ApiException($label . 'が見つかりません', 404);
        }
        if ($type === 'category') {
            $projectId = (int) $current['project_id'];
        }
    } elseif ($type === 'category') {
        // カテゴリーの追加：所属するprojectが存在し、有効であることを確認する
        $projectId = parse_id_value($body['project_id'] ?? null);
        if ($projectId === null) {
            throw new ApiException('カテゴリーを追加するprojectを選択してください');
        }
        $project = fetch_master($pdo, 'project', $projectId);
        if ($project === null) {
            throw new ApiException('選択したprojectが見つかりません');
        }
        if ((int) $project['is_active'] !== 1) {
            throw new ApiException('選択したprojectは無効になっています');
        }
    }

    // 同じ名前の分類が無いか確認する（大文字・小文字、ひらがな・カタカナなども区別して比べる）
    $dupSql = 'SELECT id FROM ' . $table . ' WHERE name COLLATE utf8mb4_bin = ?';
    $dupParams = [$name];
    if ($type === 'category') {
        // カテゴリーは同じproject内だけで比べる
        $dupSql .= ' AND project_id = ?';
        $dupParams[] = $projectId;
    }
    if ($isEdit) {
        // 編集中の分類そのものは除く
        $dupSql .= ' AND id <> ?';
        $dupParams[] = $id;
    }
    $dupSql .= ' LIMIT 1 FOR UPDATE';
    $stmt = $pdo->prepare($dupSql);
    $stmt->execute($dupParams);
    if ($stmt->fetch() !== false) {
        if ($type === 'category') {
            throw new ApiException('このprojectには、同じ名前のカテゴリーがすでにあります');
        }
        throw new ApiException('同じ名前の' . $label . 'がすでにあります');
    }

    if ($isEdit) {
        // 名前と表示順を更新する
        $stmt = $pdo->prepare('UPDATE ' . $table . ' SET name = ?, sort_order = ? WHERE id = ?');
        $stmt->execute([$name, $sortOrder, $id]);
    } elseif ($type === 'category') {
        // カテゴリーを追加する
        $stmt = $pdo->prepare('INSERT INTO categories (project_id, name, sort_order) VALUES (?, ?, ?)');
        $stmt->execute([$projectId, $name, $sortOrder]);
        $id = (int) $pdo->lastInsertId();
    } else {
        // project・actionを追加する
        $stmt = $pdo->prepare('INSERT INTO ' . $table . ' (name, sort_order) VALUES (?, ?)');
        $stmt->execute([$name, $sortOrder]);
        $id = (int) $pdo->lastInsertId();
    }

    $pdo->commit();
} catch (Throwable $e) {
    // 失敗したときは、変更を取り消す
    $pdo->rollBack();
    throw $e;
}

// 保存した分類を返す
send_success(fetch_master($pdo, $type, $id), $isEdit ? 200 : 201);
