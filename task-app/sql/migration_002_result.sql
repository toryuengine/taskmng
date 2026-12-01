-- マイグレーション002：課題の結果（result列）の追加
-- 結果の列を追加する前のDBに、1回だけ実行する（新しくDBを作る場合は不要）
-- 追加だけを行い、既存のデータは消さない。既存の課題の結果は NULL（未入力）のまま
-- 実行前に mysqldump でバックアップを取ること

-- 課題に結果の列を追加する（任意入力のためNULLを許す）
ALTER TABLE tasks
    ADD COLUMN result TEXT NULL AFTER detail;
