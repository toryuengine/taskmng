-- 初期データ：action（小分類）「調べる」「実装する」
-- 新しく作ったDBに1回だけ実行する（project・カテゴリーは初期データなし。画面の「分類追加」から登録する）
INSERT INTO actions (name, sort_order) VALUES ('調べる', 1);
INSERT INTO actions (name, sort_order) VALUES ('実装する', 2);
