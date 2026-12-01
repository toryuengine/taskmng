<?php
// DB接続設定を返す。.env（公開ディレクトリの外）を読み込む
// 環境変数 TASK_APP_ENV_FILE があるときは、そのファイルを .env の代わりに読む
// （確認用のDBでテストするときに、.env を書き換えずに接続先を変えるため）

declare(strict_types=1);

// 読み込む .env の場所を決める
$envFile = getenv('TASK_APP_ENV_FILE');
if ($envFile === false || $envFile === '') {
    $envFile = __DIR__ . DIRECTORY_SEPARATOR . '.env';
}

// 設定の初期値（.env に書かれていない項目に使う）
$config = [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => '',
    'DB_USER' => '',
    'DB_PASSWORD' => '',
    'DB_CHARSET' => 'utf8mb4',
];

// .env が無いときは、初期値のまま返す（接続時にエラーになり、ログに記録される）
if (!is_readable($envFile)) {
    error_log('config.php: .env を読み込めません: ' . $envFile);
    return $config;
}

// .env を1行ずつ読み、「キー=値」を取り出す
$lines = file($envFile, FILE_IGNORE_NEW_LINES);
if ($lines === false) {
    $lines = [];
}
for ($i = 0; $i < count($lines); $i++) {
    $line = trim($lines[$i]);

    // 空行とコメント行（# で始まる行）は読み飛ばす
    if ($line === '' || str_starts_with($line, '#')) {
        continue;
    }

    // 「=」が無い行は読み飛ばす
    $pos = strpos($line, '=');
    if ($pos === false) {
        continue;
    }

    $key = trim(substr($line, 0, $pos));
    $value = trim(substr($line, $pos + 1));

    // 値が引用符で囲まれていれば外す
    $length = strlen($value);
    if ($length >= 2) {
        $first = $value[0];
        $last = $value[$length - 1];
        if (($first === '"' && $last === '"') || ($first === "'" && $last === "'")) {
            $value = substr($value, 1, $length - 2);
        }
    }

    // 知っているキーだけを設定に入れる
    if (array_key_exists($key, $config)) {
        $config[$key] = $value;
    }
}

return $config;
