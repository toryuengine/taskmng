# CLAUDE.md

課題管理アプリ（PHP 8 API + HTML/JavaScript + MySQL 8）のリポジトリです。

## 必ず守ること

作業の前に、次のファイルを読み、書かれている指示に従うこと。

@AGENT.MD

特に次の2つは、どんな作業でも守る（詳細は `AGENT.MD`）。

- **現在のDBに入っているデータは、絶対に削除しない。** 本番のDBに対して、既存のデータを消す・書き換える操作や、テストをしない
- **テーブル・カラムを削除する依頼のときは、消す対象を一つずつ明記し、利用者の確認を得て、バックアップを取ってから行う**

## 仕様と文書

- 仕様書：`課題管理アプリ 仕様書.md`（Git管理外）。機能を変えたら、仕様書と `task-app/README.md` も、同じ内容に更新する
- コードの規則（仕様書7・8章）：画面への文字列表示は `textContent`（`innerHTML` は使わない）、SQLはすべてプリペアドステートメント、ループは通常のfor文、各処理の上に何をしているかのコメントを書く

## 環境

- アプリの場所：`task-app/`（公開ディレクトリは `task-app/public/`）。IISの URL は `http://localhost/task-mng/task-app/public/index.html`
- PHP は、`C:\php\php-8.3.36-1\php.exe` を使う（PATH の `php` は 7.3.5 で古い）。IIS は `task-mng/web.config` で PHP 8.3.36 に切り替えている（このファイルはGit管理外）
- DB接続情報は `task-app/.env`（Git管理外。中身をコミット・出力しない）
- DBの構造を変えるときは、`task-app/sql/migration_NNN_*.sql` を作り、`schema.sql` も更新する
- 日本語を含むAPIの動作確認は、`curl`（Git Bash）ではなく、UTF-8で送る Python の `urllib` などを使う（`curl` だと文字化けする）
