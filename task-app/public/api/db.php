<?php
// API共通：PDO接続、JSON応答、入力チェックの関数をまとめる
// SQLはすべてプリペアドステートメントで実行する（テーブル名は固定の対応表からのみ決める）

declare(strict_types=1);

// PHPのタイムゾーンを日本時間にする
date_default_timezone_set('Asia/Tokyo');

// エラーの詳細は画面に出さず、PHPのエラーログに記録する
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// 課題の状態（0=未完了、1=完了、2=保留）
const STATUS_OPEN = 0;
const STATUS_DONE = 1;
const STATUS_HOLD = 2;

// 文字数の上限
const TITLE_MAX_LENGTH = 200;
const MASTER_NAME_MAX_LENGTH = 100;
// TEXT型の上限（バイト数）
const TEXT_MAX_BYTES = 65535;

// INT型の範囲
const INT_MIN = -2147483648;
const INT_MAX = 2147483647;

// 分類の種類と、テーブル名・課題側の列名・画面表示名の対応表
// 入力の type はこの表のキーだけを受け付け、入力値をSQLに直接入れない
const MASTER_DEFS = [
    'project' => ['table' => 'projects', 'task_column' => 'project_id', 'label' => 'project'],
    'category' => ['table' => 'categories', 'task_column' => 'category_id', 'label' => 'カテゴリー'],
    'action' => ['table' => 'actions', 'task_column' => 'action_id', 'label' => 'action'],
];

// 入力エラーなど、利用者に伝えるエラー（HTTPステータスつき）
class ApiException extends Exception
{
    public int $status;

    // メッセージとHTTPステータスを受け取る
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

// JSONを返して処理を終える
function json_response(int $status, array $body): never
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
    }
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

// 成功の応答を返す
function send_success(mixed $data = null, int $status = 200): never
{
    json_response($status, ['success' => true, 'data' => $data]);
}

// 失敗の応答を返す
function send_error(string $message, int $status): never
{
    json_response($status, ['success' => false, 'message' => $message]);
}

// PHPの警告なども例外として扱い、ログに残して500を返せるようにする
set_error_handler(function (int $severity, string $message, string $file, int $line): bool {
    // @ で抑制されたものは扱わない
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

// 捕まえなかった例外の処理：入力エラーはそのまま、それ以外は詳細をログに出して500を返す
set_exception_handler(function (Throwable $e): void {
    if ($e instanceof ApiException) {
        send_error($e->getMessage(), $e->status);
    }
    error_log('task-app API error: ' . get_class($e) . ': ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    send_error('サーバーエラーが発生しました', 500);
});

// 致命的なエラーで止まったときも、JSONで500を返す
register_shutdown_function(function (): void {
    $error = error_get_last();
    if ($error === null) {
        return;
    }
    $fatalTypes = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR];
    if (!in_array($error['type'], $fatalTypes, true)) {
        return;
    }
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['success' => false, 'message' => 'サーバーエラーが発生しました'], JSON_UNESCAPED_UNICODE);
    }
});

// HTTPメソッドを確認する。違うときは405を返す
function require_method(string $method): void
{
    $actual = $_SERVER['REQUEST_METHOD'] ?? '';
    if ($actual !== $method) {
        header('Allow: ' . $method);
        send_error('この操作は受け付けていません', 405);
    }
}

// DBに接続する（1回のリクエストで1回だけ接続する）
function get_pdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    // 公開ディレクトリの外にある config.php から接続情報を読む
    $config = require dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'config.php';

    $dsn = 'mysql:host=' . $config['DB_HOST']
        . ';port=' . $config['DB_PORT']
        . ';dbname=' . $config['DB_NAME']
        . ';charset=' . $config['DB_CHARSET'];

    // 例外モード、プリペアドステートメントのエミュレーションなし
    $pdo = new PDO($dsn, $config['DB_USER'], $config['DB_PASSWORD'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    // DBのタイムゾーンを日本時間にする
    $pdo->exec("SET time_zone = '+09:00'");

    return $pdo;
}

// POSTの本文（JSON）を読み、連想配列で返す
function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        throw new ApiException('送信された内容を受け取れませんでした');
    }

    $data = json_decode($raw, true, 32);
    if (!is_array($data) || (count($data) > 0 && array_is_list($data))) {
        throw new ApiException('送信された内容を受け取れませんでした');
    }
    return $data;
}

// 整数として読める値なら整数を返し、読めないときは null を返す（INT型の範囲外も null）
function parse_int_value(mixed $value): ?int
{
    // JSONの数値（整数）はそのまま使う
    if (is_int($value)) {
        $number = $value;
    } elseif (is_string($value) && preg_match('/^-?[0-9]{1,11}$/', trim($value)) === 1) {
        // 数字だけの文字列も受け付ける（フォームの値は文字列のため）
        $number = (int) trim($value);
    } else {
        return null;
    }

    if ($number < INT_MIN || $number > INT_MAX) {
        return null;
    }
    return $number;
}

// 1以上のIDとして読める値なら整数を返し、読めないときは null を返す
function parse_id_value(mixed $value): ?int
{
    $number = parse_int_value($value);
    if ($number === null || $number < 1) {
        return null;
    }
    return $number;
}

// 本文の id（課題・分類のID）を読む。正しくないときは400
function require_body_id(array $body, string $key = 'id'): int
{
    $id = parse_id_value($body[$key] ?? null);
    if ($id === null) {
        throw new ApiException('IDが正しくありません');
    }
    return $id;
}

// URLの ?id= を読む。正しくないときは400
function require_query_id(): int
{
    $id = parse_id_value($_GET['id'] ?? null);
    if ($id === null) {
        throw new ApiException('IDが正しくありません');
    }
    return $id;
}

// 文字列の前後の空白（全角スペースを含む）を取り除く
function trim_text(string $text): string
{
    $trimmed = preg_replace('/^[\s\x{3000}]+|[\s\x{3000}]+$/u', '', $text);
    if ($trimmed === null) {
        throw new ApiException('文字の形式が正しくありません');
    }
    return $trimmed;
}

// 必須の文字列を確認し、前後の空白を取り除いて返す
function require_text(mixed $value, string $label, int $maxLength): string
{
    if ($value === null) {
        throw new ApiException($label . 'を入力してください');
    }
    if (!is_string($value)) {
        throw new ApiException($label . 'の形式が正しくありません');
    }

    $text = trim_text($value);
    if ($text === '') {
        throw new ApiException($label . 'を入力してください');
    }
    if (mb_strlen($text, 'UTF-8') > $maxLength) {
        throw new ApiException($label . 'は' . $maxLength . '文字以内で入力してください');
    }
    return $text;
}

// 任意の長い文字列（課題詳細・結果）を確認する。未入力・空白のみは null を返す
function optional_long_text(mixed $value, string $label): ?string
{
    if ($value === null) {
        return null;
    }
    if (!is_string($value)) {
        throw new ApiException($label . 'の形式が正しくありません');
    }
    if (trim_text($value) === '') {
        return null;
    }
    if (strlen($value) > TEXT_MAX_BYTES) {
        throw new ApiException($label . 'が長すぎます');
    }
    return $value;
}

// 状態の値を確認する（0・1・2のみ）
function require_status(mixed $value): int
{
    $status = parse_int_value($value);
    if ($status === null || ($status !== STATUS_OPEN && $status !== STATUS_DONE && $status !== STATUS_HOLD)) {
        throw new ApiException('状態の値が正しくありません');
    }
    return $status;
}

// 状態の変更から、完了日時の設定方法を決める（仕様書6.1）
// 戻り値はSQLに入れる固定の式で、入力値は含まない
function completed_at_expression(int $oldStatus, int $newStatus): string
{
    // 完了以外 → 完了：今の日時を入れる
    if ($newStatus === STATUS_DONE && $oldStatus !== STATUS_DONE) {
        return 'NOW()';
    }
    // 完了のまま：最初の完了日時を保つ
    if ($newStatus === STATUS_DONE) {
        return 'completed_at';
    }
    // 完了以外になる・完了以外のまま：NULL
    return 'NULL';
}

// 課題の種類（type）を確認して、対応表の定義を返す
function require_master_type(mixed $type): array
{
    if (!is_string($type) || !array_key_exists($type, MASTER_DEFS)) {
        throw new ApiException('分類の種類が正しくありません');
    }
    return MASTER_DEFS[$type];
}

// 分類を1件取得する（無ければ null）
function fetch_master(PDO $pdo, string $type, int $id): ?array
{
    $def = MASTER_DEFS[$type];
    $stmt = $pdo->prepare('SELECT * FROM ' . $def['table'] . ' WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if ($row === false) {
        return null;
    }
    return $row;
}

// 課題を1件、分類名つきで取得する（無ければ null）
function fetch_task(PDO $pdo, int $id): ?array
{
    $sql = 'SELECT t.id, t.project_id, p.name AS project_name, p.is_active AS project_is_active,'
        . ' t.category_id, c.name AS category_name, c.is_active AS category_is_active,'
        . ' t.action_id, a.name AS action_name, a.is_active AS action_is_active,'
        . ' t.title, t.detail, t.result, t.status, t.completed_at, t.created_at, t.updated_at'
        . ' FROM tasks t'
        . ' INNER JOIN projects p ON p.id = t.project_id'
        . ' LEFT JOIN categories c ON c.id = t.category_id'
        . ' INNER JOIN actions a ON a.id = t.action_id'
        . ' WHERE t.id = ?';
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if ($row === false) {
        return null;
    }
    return $row;
}

// 課題の project・カテゴリー・action を確認して、IDを返す（仕様書6.5）
// $current は編集前の課題（新規登録のときは null）。変更前と同じ分類なら、無効でも受け付ける
function validate_task_masters(PDO $pdo, array $body, ?array $current): array
{
    // project：必須・存在すること・（新規または変更時は）有効であること
    $projectId = parse_id_value($body['project_id'] ?? null);
    if ($projectId === null) {
        throw new ApiException('projectを選択してください');
    }
    $project = fetch_master($pdo, 'project', $projectId);
    if ($project === null) {
        throw new ApiException('選択したprojectが見つかりません');
    }
    $projectUnchanged = $current !== null && (int) $current['project_id'] === $projectId;
    if ((int) $project['is_active'] !== 1 && !$projectUnchanged) {
        throw new ApiException('選択したprojectは無効になっています');
    }

    // カテゴリー：必須・存在すること・課題のprojectのものであること・（新規または変更時は）有効であること
    $categoryValue = $body['category_id'] ?? null;
    if ($categoryValue === null || $categoryValue === '') {
        throw new ApiException('カテゴリーを選択してください');
    }
    $categoryId = parse_id_value($categoryValue);
    if ($categoryId === null) {
        throw new ApiException('カテゴリーを選択してください');
    }
    $category = fetch_master($pdo, 'category', $categoryId);
    if ($category === null) {
        throw new ApiException('選択したカテゴリーが見つかりません');
    }
    if ((int) $category['project_id'] !== $projectId) {
        throw new ApiException('選択したカテゴリーは、選択したprojectのものではありません');
    }
    $categoryUnchanged = $current !== null && $current['category_id'] !== null && (int) $current['category_id'] === $categoryId;
    if ((int) $category['is_active'] !== 1 && !$categoryUnchanged) {
        throw new ApiException('選択したカテゴリーは無効になっています');
    }

    // action：必須・存在すること・（新規または変更時は）有効であること
    $actionId = parse_id_value($body['action_id'] ?? null);
    if ($actionId === null) {
        throw new ApiException('actionを選択してください');
    }
    $action = fetch_master($pdo, 'action', $actionId);
    if ($action === null) {
        throw new ApiException('選択したactionが見つかりません');
    }
    $actionUnchanged = $current !== null && (int) $current['action_id'] === $actionId;
    if ((int) $action['is_active'] !== 1 && !$actionUnchanged) {
        throw new ApiException('選択したactionは無効になっています');
    }

    return [$projectId, $categoryId, $actionId];
}
