-- 課題管理アプリ テーブル作成（仕様書 3.6 のDDL）
-- 新しく空のDBを作るときだけ使う。既存のDBに流し直すとデータが消えるため、既存のDBには使わない
-- （既存のDBの構造を変えるときは migration_NNN_*.sql を使う）

-- 大分類（project）マスタ
CREATE TABLE projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 中分類（カテゴリー）マスタ：projectごとに別々に持つ
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 小分類（action）マスタ
CREATE TABLE actions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 課題本体
CREATE TABLE tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    -- カテゴリーは画面・APIでは必須（DBの列は、カテゴリー追加前の課題のためNULLを許す）
    category_id INT NULL,
    action_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    detail TEXT,
    -- 結果（課題に取り組んだ結果。任意）
    result TEXT,
    -- 状態：0=未完了, 1=完了, 2=保留
    status TINYINT NOT NULL DEFAULT 0,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (action_id) REFERENCES actions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 削除した課題の控え。課題を削除するとき、削除前の内容をここに保存する
-- 外部キーは付けない（分類名も控えに入れるため、あとで分類が変わっても削除時点の内容が残る）
CREATE TABLE deleted_tasks (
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
