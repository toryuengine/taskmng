# 課題管理アプリ

個人で使う課題管理Webアプリです。課題を「project（大分類）」「カテゴリー（中分類）」「action（小分類）」で分類し、状態（未完了・完了・保留）と経過時間を一覧で確認できます。仕様は `課題管理アプリ 仕様書.md` を参照してください。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| PHP | 8.x（`pdo_mysql` と `mbstring` 拡張が有効なこと） |
| MySQL | 8.x（文字コード utf8mb4） |
| ブラウザ | Chrome・Edge の最新版（PC） |

ログイン認証は無いため、社内やローカルでの利用に限ってください。インターネットに公開する場合は認証とCSRF対策を追加してください。

## ディレクトリ構成

```text
task-app/
├── sql/            schema.sql（テーブル作成）、seed.sql（初期データ）、
│                   migration_001_categories.sql・migration_002_result.sql・
│                   migration_003_deleted_tasks.sql（既存DB向けの変更）
├── .env            DB接続情報（Git管理外。.env.example を元に作る）
├── .env.example    .env の見本
├── .gitignore      .env と、確認用の設定ファイル（*.env、.env.*）を除外
├── config.php      .env を読み込んでDB接続設定を返す（公開ディレクトリの外）
├── README.md       このファイル
└── public/         Web公開ディレクトリ（HTML・CSS・JS・api/）
```

`.env` と `config.php` は `public/` の外にあるため、Webから直接読み出されません。Webサーバーの公開ルートは必ず `public/` を指してください。

## DBの作成手順

1. データベースとアプリ用ユーザーを作成します（ユーザー名・パスワードは任意に変更してください）。

   ```sql
   CREATE DATABASE task_app DEFAULT CHARACTER SET utf8mb4;
   CREATE USER 'task_user'@'localhost' IDENTIFIED BY 'change_me';
   GRANT SELECT, INSERT, UPDATE, DELETE ON task_app.* TO 'task_user'@'localhost';
   ```

2. テーブルを作成します。

   ```bash
   mysql -u root -p --default-character-set=utf8mb4 task_app < sql/schema.sql
   ```

3. 初期データ（action「調べる」「実装する」）を登録します。

   ```bash
   mysql -u root -p --default-character-set=utf8mb4 task_app < sql/seed.sql
   ```

分類は、大分類のproject、中分類のカテゴリー（projectごとに別々）、小分類のaction（全project共通）の3つです。

project・カテゴリー・actionの3つは、課題を登録するときに必ず選びます（必須）。projectとカテゴリーは初期データがないため、起動後に、画面右上の「分類追加」ボタンから登録してください（projectと、そのprojectのカテゴリーを登録するまで、課題は登録できません）。

### カテゴリー（中分類）追加前のDBがある場合

カテゴリーを追加する前の `schema.sql` で作成済みのDBは、次のマイグレーションを1回だけ実行してください（`categories` テーブルの作成と、`tasks.category_id` の追加を行います。既存の課題のカテゴリーは未設定のままです）。新しくDBを作る場合は不要です。

```bash
mysql -u root -p --default-character-set=utf8mb4 task_app < sql/migration_001_categories.sql
```

### 結果（result）追加前のDBがある場合

課題に「結果」を入力する列を追加する前のDBは、次のマイグレーションを1回だけ実行してください（`tasks.result` を追加します。既存の課題の結果は未入力のままです）。

```bash
mysql -u root -p --default-character-set=utf8mb4 task_app < sql/migration_002_result.sql
```

### 削除専用テーブル追加前のDBがある場合

課題を削除するときに内容を保存する `deleted_tasks` テーブルを追加する前のDBは、次のマイグレーションを1回だけ実行してください。実行前に削除した課題の内容は残っていないため、復元できません。新しくDBを作る場合は不要です。

```bash
mysql -u root -p --default-character-set=utf8mb4 task_app < sql/migration_003_deleted_tasks.sql
```

## DB接続情報の設定方法（.env）

接続情報は `task-app/.env` に書きます。`.env` は `.gitignore` に登録済みで、Git管理の対象外です。初めて設定するときは、`.env.example` をコピーして `.env` を作り、値を書き換えてください。

```bash
cp .env.example .env
```

| キー | 内容 | 例 |
| --- | --- | --- |
| DB_HOST | MySQLのホスト | 127.0.0.1 |
| DB_PORT | MySQLのポート | 3306 |
| DB_NAME | データベース名 | task_app |
| DB_USER | DBユーザー名 | task_user |
| DB_PASSWORD | DBパスワード | change_me |
| DB_CHARSET | 文字コード | utf8mb4 |

`config.php` が `.env` を読み込みます。`.env` と `config.php` は `public/` の外にあるため、Webから直接は読めません。

### 確認用のDBでテストするとき

本番のDBではテストをしません。確認用のDB（例：`task_app_test`。`schema.sql` と `seed.sql` で作る）に向けるときは、`.env` を書き換えずに、環境変数 `TASK_APP_ENV_FILE` で別の設定ファイルを指定します。`config.php` は、この環境変数があるときだけ、`.env` の代わりにそのファイルを読みます。

```bash
TASK_APP_ENV_FILE=/path/to/test.env php -S 127.0.0.1:8765 -t public
```

`test.env` の書き方は `.env` と同じで、`DB_NAME` だけを確認用のDBにします。`test.env` のように `*.env`・`.env.*` の名前にすると、`.gitignore` によってGit管理の対象外になります（パスワードを含むため、コミットしないでください）。

## 起動方法

### PHP内蔵サーバーを使う場合（ローカル確認向け）

`task-app` ディレクトリで次のコマンドを実行します。

```bash
php -S localhost:8000 -t public
```

ブラウザで http://localhost:8000/index.html を開きます。

### IIS・Apache などを使う場合

Webサイトのルート（ドキュメントルート）を `task-app/public` に設定し、PHPが動作するようにします。その後 `index.html` を開きます。

このPCのIISでは、`C:\inetpub\wwwroot\tskmng` がそのまま公開されているため、http://localhost/tskmng/task-app/public/index.html で開けます。`.php` は IIS に登録済みの PHP 8.3.2（`C:\php`）で動くため、PHPを切り替える `web.config` は置いていません。

PHPのバージョンを切り替える必要があるPCでは、`tskmng/web.config` を作り、`.php` のハンドラーの `scriptProcessor` に、IISにFastCGIアプリとして登録済みのPHPを指定してください。このファイルはPCごとにPHPの場所が違うため、Git管理の対象外です。

このPCのように、`task-app/public` より上のフォルダーも公開されている場合、`.env`・`sql/`・`README.md` は IIS が配信しない拡張子のため読めません（404）。`config.php` はPHPとして実行されるだけで、中身は表示されません。公開ルートを `task-app/public` に設定できる環境では、そのようにしてください。

## 画面

| 画面 | ファイル |
| --- | --- |
| 課題一覧 | public/index.html |
| 課題詳細（編集・削除） | public/detail.html?id={課題ID} |
| 削除した課題（見るだけ） | public/deleted.html（画面左上のハンバーガーメニュー「☰」から開く） |
| 課題登録（ダイアログ） | 画面右上の「＋ 追加」ボタンで開く（public/js/header.js） |
| 分類管理（ダイアログ） | 画面右上の「分類追加」ボタンで開く（public/js/header.js） |

課題一覧画面では、上のプルダウン「大分類（project）」でprojectを選ぶと、そのprojectの課題だけを表示します（初期状態は「（すべてのproject）」）。無効にしたprojectも「（無効）」付きで選べます。「完了を表示」「保留を表示」のチェックと組み合わせて絞り込めます。選んだprojectとチェックの状態は、ブラウザのタブを閉じるまで保存され、詳細画面などから戻っても同じ表示になります。

課題を削除すると、削除前の内容（分類名を含む）がDBの `deleted_tasks` テーブルに保存されます。画面左上のハンバーガーメニュー「☰」の「削除した課題」で、内容を見られます（見るだけで、画面から戻したり消したりはできません）。元に戻したいときは、DBの `deleted_tasks` から復元してください。

課題登録ダイアログ（「＋ 追加」）は、前回登録した課題と同じ project・カテゴリー・action を選んだ状態で開きます（ブラウザの localStorage に保存。無効にした分類は選びません）。同じ project の課題を続けて登録するときに、選び直す必要はありません。project を選び直すと、カテゴリーと action は「（選択してください）」に戻ります。

課題詳細画面の「状態」は、閲覧中にプルダウンで表示され、選び直すと保存ボタンを押さなくても、状態だけが自動で保存されます（保存されると右下に「保存が完了しました」と表示されます）。

課題詳細画面の「結果」欄は、編集ボタンを押さなくても常に入力でき、文字を入力・削除すると自動で保存されます（保存されると右下に「保存が完了しました」と表示され、自動で消えます）。

## トラブルシューティング

- 「送信された内容を受け取れませんでした」と出る場合は、結果などの入力内容が非常に長い（目安は日本語で約5,000文字以上）ときに、PHP内蔵サーバー（`php -S`）が大きなリクエストを受け取れないことが原因の可能性があります。内容を短くするか、IIS・Apache などで動かしてください。
- 画面に「サーバーエラーが発生しました」と出る場合は、DB接続情報（`.env`）とPHPのエラーログを確認してください。エラーの詳細は画面ではなくPHPのエラーログに記録されます。
- 日本語が文字化けする場合は、DBとテーブルが utf8mb4 で作成されているか確認してください。
- 更新したはずの機能が画面で動かない場合は、ブラウザが古いCSS・JSを使っている可能性があります。Ctrl + F5 で読み込み直してください。

## CSS・JSを変更したとき

各ページ（`index.html`・`detail.html`・`deleted.html`）は、CSS・JSを `js/index.js?v=20261202` のように、版の番号（日付）を付けて読み込んでいます。IISはCSS・JSの保存期間をブラウザに伝えないため、番号が同じだと、ブラウザが古いファイルを使い続けることがあります。CSS・JSを変更したときは、3つのページの `?v=` の番号を、すべて変更した日付に書き換えてください。
