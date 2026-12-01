// 共通処理：API呼び出し、日付の整形、経過の計算、メッセージ表示、画面部品の作成
// 画面への文字列表示は textContent で行い、innerHTML は使わない
'use strict';

// 課題の状態（0=未完了、1=完了、2=保留）
const STATUS_OPEN = 0;
const STATUS_DONE = 1;
const STATUS_HOLD = 2;

// 状態の表示名と、色分け用のクラス名
const STATUS_LABELS = { 0: '未完了', 1: '完了', 2: '保留' };
const STATUS_CLASSES = { 0: 'status-open', 1: 'status-done', 2: 'status-hold' };

// 状態の選択肢（プルダウン用。表示順）
const STATUS_OPTIONS = [STATUS_OPEN, STATUS_DONE, STATUS_HOLD];

// 文字数の上限（APIと同じ）
const TITLE_MAX_LENGTH = 200;
const MASTER_NAME_MAX_LENGTH = 100;

// APIを呼ぶ。成功なら data を返し、失敗なら message つきの Error を投げる
async function callApi(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    // 通信そのものに失敗した
    throw new Error('サーバーに接続できませんでした');
  }

  // 応答のJSONを読む。読めないときはサーバーエラーとして扱う
  let body;
  try {
    body = await response.json();
  } catch (error) {
    throw new Error('サーバーエラーが発生しました');
  }

  if (!body || body.success !== true) {
    const message = body && typeof body.message === 'string' ? body.message : 'サーバーエラーが発生しました';
    const apiError = new Error(message);
    apiError.status = response.status;
    throw apiError;
  }
  return body.data;
}

// GETでAPIを呼ぶ（params はURLの検索条件）
function apiGet(path, params) {
  let url = path;
  if (params) {
    const query = new URLSearchParams();
    const keys = Object.keys(params);
    for (let i = 0; i < keys.length; i++) {
      const value = params[keys[i]];
      if (value !== undefined && value !== null) {
        query.append(keys[i], String(value));
      }
    }
    const queryText = query.toString();
    if (queryText !== '') {
      url += '?' + queryText;
    }
  }
  return callApi(url, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
}

// POSTでAPIを呼ぶ（本文はJSON）
function apiPost(path, data) {
  return callApi(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json' },
    body: JSON.stringify(data),
  });
}

// ページを離れるときに、POSTを送る（応答は待たない）
function apiPostOnLeave(path, data) {
  const bodyText = JSON.stringify(data);
  // fetch の keepalive は本文の大きさに上限（約64KB）があるため、小さいときだけ使う
  if (new Blob([bodyText]).size < 60000) {
    try {
      fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: bodyText,
        keepalive: true,
      });
      return;
    } catch (error) {
      // 下の sendBeacon で送り直す
    }
  }
  // 大きいときは sendBeacon で送る（PHPは本文をJSONとして読むため、種類は text/plain でよい）
  if (navigator.sendBeacon) {
    navigator.sendBeacon(path, new Blob([bodyText], { type: 'text/plain;charset=UTF-8' }));
  }
}

// DBの日時の文字列（YYYY-MM-DD HH:MM:SS）を、年・月・日・時・分・秒の数値に分ける
function parseDbDateTime(text) {
  if (typeof text !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(text);
  if (!match) {
    return null;
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: match[6] ? Number(match[6]) : 0,
  };
}

// 2けたにそろえる
function pad2(number) {
  return String(number).padStart(2, '0');
}

// 日付を YYYY/MM/DD で表す（無いときは「-」）
function formatDate(text) {
  const parts = parseDbDateTime(text);
  if (!parts) {
    return '-';
  }
  return parts.year + '/' + pad2(parts.month) + '/' + pad2(parts.day);
}

// 日時を YYYY/MM/DD HH:MM で表す（無いときは「-」）
function formatDateTime(text) {
  const parts = parseDbDateTime(text);
  if (!parts) {
    return '-';
  }
  return formatDate(text) + ' ' + pad2(parts.hour) + ':' + pad2(parts.minute);
}

// DBの日時（日本時間）を、通算のミリ秒に直す（ブラウザのタイムゾーンに左右されないよう、UTCで計算して9時間引く）
function dbDateTimeToMs(text) {
  const parts = parseDbDateTime(text);
  if (!parts) {
    return null;
  }
  const utcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return utcMs - 9 * 60 * 60 * 1000;
}

// 2つの時刻の差を分にする（秒以下は切り捨て）
function diffMinutes(fromMs, toMs) {
  return Math.floor((toMs - fromMs) / 60000);
}

// 分を「2日 5時間 30分」の形にする（0の単位は省略。0分のときは「0分」）
function formatDuration(totalMinutes) {
  let minutes = totalMinutes;
  // マイナスになったときは0として扱う
  if (!Number.isFinite(minutes) || minutes < 0) {
    minutes = 0;
  }
  const days = Math.floor(minutes / (60 * 24));
  const hours = Math.floor((minutes % (60 * 24)) / 60);
  const mins = minutes % 60;

  const parts = [];
  if (days > 0) {
    parts.push(days + '日');
  }
  if (hours > 0) {
    parts.push(hours + '時間');
  }
  if (mins > 0) {
    parts.push(mins + '分');
  }
  if (parts.length === 0) {
    parts.push('0分');
  }
  return parts.join(' ');
}

// 課題の経過を表す（未完了・保留は「◯前」、完了は「完了まで ◯」）
function formatElapsed(task) {
  const created = dbDateTimeToMs(task.created_at);
  if (created === null) {
    return '-';
  }

  // 完了：完了日時 − 作成日時
  if (Number(task.status) === STATUS_DONE) {
    const completed = dbDateTimeToMs(task.completed_at);
    if (completed === null) {
      return '-';
    }
    return '完了まで ' + formatDuration(diffMinutes(created, completed));
  }

  // 未完了・保留：今 − 作成日時
  return formatDuration(diffMinutes(created, Date.now())) + '前';
}

// 【project名】課題名 の形にする
function formatTaskTitle(projectName, title) {
  return '【' + projectName + '】' + title;
}

// 前後の空白（全角スペースを含む）を取り除く
function trimText(text) {
  return String(text).replace(/^[\s　]+|[\s　]+$/g, '');
}

// 要素を作る（文字は textContent で入れる）
// options: { className, text, attrs: {属性}, props: {プロパティ} }、children: 子要素の配列
function createEl(tag, options, children) {
  const element = document.createElement(tag);
  const opts = options || {};
  if (opts.className) {
    element.className = opts.className;
  }
  if (opts.text !== undefined && opts.text !== null) {
    element.textContent = String(opts.text);
  }
  if (opts.attrs) {
    const attrKeys = Object.keys(opts.attrs);
    for (let i = 0; i < attrKeys.length; i++) {
      element.setAttribute(attrKeys[i], opts.attrs[attrKeys[i]]);
    }
  }
  if (opts.props) {
    const propKeys = Object.keys(opts.props);
    for (let i = 0; i < propKeys.length; i++) {
      element[propKeys[i]] = opts.props[propKeys[i]];
    }
  }
  if (children) {
    for (let i = 0; i < children.length; i++) {
      if (children[i]) {
        element.appendChild(children[i]);
      }
    }
  }
  return element;
}

// 要素の中身を空にする
function clearChildren(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

// プルダウンの選択肢を作る
function createOption(value, label, selected) {
  const option = document.createElement('option');
  option.value = String(value);
  option.textContent = label;
  if (selected) {
    option.selected = true;
  }
  return option;
}

// 状態のラベル（色つき）を作る
function createStatusBadge(status) {
  const value = Number(status);
  return createEl('span', {
    className: 'status-badge ' + (STATUS_CLASSES[value] || ''),
    text: STATUS_LABELS[value] || '-',
  });
}

// 状態のプルダウンの色を、選んでいる状態に合わせる
function applyStatusSelectColor(select) {
  const keys = Object.keys(STATUS_CLASSES);
  for (let i = 0; i < keys.length; i++) {
    select.classList.remove(STATUS_CLASSES[keys[i]]);
  }
  const cls = STATUS_CLASSES[Number(select.value)];
  if (cls) {
    select.classList.add(cls);
  }
}

// 状態のプルダウンを作る
function createStatusSelect(currentStatus) {
  const select = createEl('select', { className: 'status-select' });
  for (let i = 0; i < STATUS_OPTIONS.length; i++) {
    const value = STATUS_OPTIONS[i];
    select.appendChild(createOption(value, STATUS_LABELS[value], value === Number(currentStatus)));
  }
  applyStatusSelectColor(select);
  return select;
}

// 画面の右下にメッセージ（「保存が完了しました」など）を出し、約2秒後にフェードアウトさせて消す
let toastTimer = null;
let toastRemoveTimer = null;
function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = createEl('div', { className: 'toast', attrs: { id: 'toast', role: 'status', 'aria-live': 'polite' } });
    document.body.appendChild(toast);
  }
  toast.textContent = message;

  // 続けて出したときは、前のタイマーを止めて出し直す
  clearTimeout(toastTimer);
  clearTimeout(toastRemoveTimer);
  toast.classList.remove('toast-hide');
  toast.classList.add('toast-show');

  // 約2秒後にフェードアウトさせる
  toastTimer = setTimeout(function () {
    toast.classList.add('toast-hide');
    toastRemoveTimer = setTimeout(function () {
      toast.classList.remove('toast-show');
      toast.classList.remove('toast-hide');
    }, 600);
  }, 2000);
}

// エラーメッセージの表示欄に、文字を出す（空なら消す）
function setMessage(element, message) {
  element.textContent = message || '';
  element.hidden = !message;
}
