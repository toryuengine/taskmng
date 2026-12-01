// 削除した課題の画面：削除専用テーブル（deleted_tasks）の内容を、見るだけで表示する
// 課題名を押すと、その課題の内容を行の下に開く（もう一度押すと閉じる）
'use strict';

(function () {
  const listBody = document.getElementById('deleted-list');
  const listError = document.getElementById('deleted-error');
  const COLUMN_COUNT = 5;

  // 課題の内容（開いたときに見せる部分）を作る。名前は削除した時点のものを表示する
  function createDetailContent(item) {
    const rows = [
      ['project', item.project_name],
      ['カテゴリー', item.category_name === null ? '-' : item.category_name],
      ['action', item.action_name],
      ['課題名', item.title],
      ['課題詳細', item.detail === null || item.detail === '' ? '-' : item.detail],
      ['結果', item.result === null || item.result === '' ? '-' : item.result],
      ['作成日時', formatDateTime(item.created_at)],
      ['最後に更新した日時', formatDateTime(item.updated_at)],
      ['完了日時', formatDateTime(item.completed_at)],
      ['削除日時', formatDateTime(item.deleted_at)],
    ];
    const list = createEl('dl', { className: 'detail-list detail-list-compact' });
    for (let i = 0; i < rows.length; i++) {
      list.appendChild(createEl('div', { className: 'detail-row' }, [
        createEl('dt', { text: rows[i][0] }),
        createEl('dd', { className: 'pre-wrap', text: rows[i][1] }),
      ]));
    }
    return list;
  }

  // 一覧を表示する
  function renderList(items) {
    clearChildren(listBody);

    // 0件のとき
    if (items.length === 0) {
      listBody.appendChild(createEl('tr', null, [
        createEl('td', { className: 'empty-cell', text: '削除した課題はありません', attrs: { colspan: String(COLUMN_COUNT) } }),
      ]));
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // 課題名のボタン（押すと内容を開く・閉じる。ページ移動はしない）
      const detailId = 'deleted-detail-' + item.id;
      const toggleButton = createEl('button', {
        className: 'link-button',
        text: formatTaskTitle(item.project_name, item.title),
        attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': detailId },
      });

      const row = createEl('tr', null, [
        createEl('td', { className: 'col-no num', text: i + 1 }),
        createEl('td', { className: 'col-title' }, [toggleButton]),
        createEl('td', { className: 'col-date', text: formatDate(item.created_at) }),
        createEl('td', { className: 'col-datetime', text: formatDateTime(item.deleted_at) }),
        createEl('td', { className: 'col-status' }, [createStatusBadge(item.status)]),
      ]);

      // 内容を表示する行（はじめは閉じておく）
      const detailRow = createEl('tr', { className: 'deleted-detail-row', attrs: { id: detailId } }, [
        createEl('td', { attrs: { colspan: String(COLUMN_COUNT) } }, [createDetailContent(item)]),
      ]);
      detailRow.hidden = true;

      // 押すたびに、開く・閉じるを切り替える
      toggleButton.addEventListener('click', function () {
        const willOpen = detailRow.hidden;
        detailRow.hidden = !willOpen;
        toggleButton.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        row.classList.toggle('expanded', willOpen);
      });

      listBody.appendChild(row);
      listBody.appendChild(detailRow);
    }
  }

  // 削除した課題を取得して表示する
  async function loadDeletedTasks() {
    try {
      const items = await apiGet('api/deleted_tasks.php');
      setMessage(listError, '');
      renderList(items);
    } catch (error) {
      setMessage(listError, error.message);
      clearChildren(listBody);
      listBody.appendChild(createEl('tr', null, [
        createEl('td', { className: 'empty-cell', text: '削除した課題を読み込めませんでした', attrs: { colspan: String(COLUMN_COUNT) } }),
      ]));
    }
  }

  // 分類を変更しても、この画面の表示（削除した時点の名前）は変わらないため、何もしない
  appHooks.onMastersChanged = null;

  // 最初の表示
  loadDeletedTasks();
})();
