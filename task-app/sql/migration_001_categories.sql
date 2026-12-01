-- マイグレーション001：カテゴリー（中分類）の追加
-- カテゴリー追加前の schema.sql で作ったDBに、1回だけ実行する（新しくDBを作る場合は不要）
-- 追加だけを行い、既存のデータは消さない。既存の課題のカテゴリーは NULL（未設定）のまま
-- 実行前に mysqldump でバックアップを取ること

-- 中分類（カテゴリー）マスタを作る（projectごとに別々に持つ）
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 課題にカテゴリーの列を追加する（既存の課題のためNULLを許す）
ALTER TABLE tasks
    ADD COLUMN category_id INT NULL AFTER project_id,
    ADD FOREIGN KEY (category_id) REFERENCES categories(id);
