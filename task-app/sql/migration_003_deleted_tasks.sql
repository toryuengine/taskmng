-- マイグレーション003：削除専用テーブル（deleted_tasks）の追加
-- 削除専用テーブルを追加する前のDBに、1回だけ実行する（新しくDBを作る場合は不要）
-- 追加だけを行い、既存のデータは消さない。実行前に削除した課題は残っていないため、復元できない
-- 実行前に mysqldump でバックアップを取ること

-- 削除した課題の控えを保存するテーブルを作る（外部キーは付けない）
CREATE TABLE IF NOT EXISTS deleted_tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    -- 削除した課題の元のID（tasks.id）
    task_id INT NOT NULL,
    project_id INT NOT NULL,
    project_name VARCHAR(100) NOT NULL,
    category_id INT NULL,
    category_name VARCHAR(100) NULL,
    action_id INT NOT NULL,
    action_name VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    detail TEXT,
    result TEXT,
    status TINYINT NOT NULL,
    completed_at DATETIME NULL,
    -- 削除した課題の元の作成日時・更新日時
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    -- 削除した日時（自動）
    deleted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_deleted_tasks_task_id (task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
