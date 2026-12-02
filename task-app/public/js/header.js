// 共通ヘッダー：ハンバーガーメニュー、課題登録ダイアログ（「＋ 追加」）、分類管理ダイアログ（「分類追加」）
// 各ページの <div id="app-header"></div> の場所にヘッダーを作る
// ページ側は appHooks.onTaskCreated（課題を登録したとき）と appHooks.onMastersChanged（分類を変更したとき）を設定できる
'use strict';

// ページ側が設定する処理（設定しないときは初期の動きをする）
const appHooks = {
  onTaskCreated: null,
  onMastersChanged: null,
};

(function () {
  // いま開いているページ（body の data-page）
  const currentPage = document.body.dataset.page || '';

  // ===== ヘッダー =====

  const headerRoot = document.getElementById('app-header');
  const menuButton = createEl('button', {
    className: 'menu-button',
    text: '☰',
    attrs: { type: 'button', 'aria-label': 'メニューを開く', 'aria-expanded': 'false', 'aria-controls': 'app-drawer' },
  });
  const appTitle = createEl('a', { className: 'app-title', text: '課題管理', attrs: { href: 'index.html' } });
  const addTaskButton = createEl('button', { className: 'btn btn-primary', text: '＋ 追加', attrs: { type: 'button' } });
  const masterButton = createEl('button', { className: 'btn btn-secondary', text: '分類追加', attrs: { type: 'button' } });

  const header = createEl('header', { className: 'app-header' }, [
    createEl('div', { className: 'header-inner' }, [
      createEl('div', { className: 'header-left' }, [menuButton, appTitle]),
      createEl('div', { className: 'header-right' }, [addTaskButton, masterButton]),
    ]),
  ]);
  headerRoot.appendChild(header);

  // ===== ハンバーガーメニュー =====

  // メニューの項目（いま開いている画面の項目は強調表示する）
  const menuItems = [
    { page: 'index', label: '課題一覧', href: 'index.html' },
    { page: 'deleted', label: '削除した課題', href: 'deleted.html' },
  ];
  const menuList = createEl('ul', { className: 'drawer-list' });
  for (let i = 0; i < menuItems.length; i++) {
    const item = menuItems[i];
    const link = createEl('a', { className: 'drawer-link', text: item.label, attrs: { href: item.href } });
    if (item.page === currentPage) {
      link.classList.add('current');
      link.setAttribute('aria-current', 'page');
    }
    menuList.appendChild(createEl('li', null, [link]));
  }

  const drawerCloseButton = createEl('button', {
    className: 'icon-button',
    text: '×',
    attrs: { type: 'button', 'aria-label': 'メニューを閉じる' },
  });
  const drawer = createEl('nav', {
    className: 'drawer',
    attrs: { id: 'app-drawer', 'aria-label': 'メニュー' },
  }, [
    createEl('div', { className: 'drawer-header' }, [
      createEl('span', { className: 'drawer-title', text: 'メニュー' }),
      drawerCloseButton,
    ]),
    menuList,
  ]);
  const drawerOverlay = createEl('div', { className: 'drawer-overlay' });
  // 閉じている間は、メニューの中を操作できないようにする
  drawer.inert = true;
  document.body.appendChild(drawerOverlay);
  document.body.appendChild(drawer);

  // メニューを開く（左端から右へスライド）
  function openDrawer() {
    drawer.inert = false;
    drawer.classList.add('open');
    drawerOverlay.classList.add('open');
    menuButton.setAttribute('aria-expanded', 'true');
    drawerCloseButton.focus();
  }

  // メニューを閉じる（左へスライド）
  function closeDrawer() {
    if (!drawer.classList.contains('open')) {
      return;
    }
    drawer.classList.remove('open');
    drawerOverlay.classList.remove('open');
    drawer.inert = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.focus();
  }

  menuButton.addEventListener('click', openDrawer);
  drawerCloseButton.addEventListener('click', closeDrawer);
  drawerOverlay.addEventListener('click', closeDrawer);

  // Escキーでメニューを閉じる
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && drawer.classList.contains('open')) {
      closeDrawer();
    }
  });

  // ブラウザの「戻る」でページに戻ったときは、メニューを閉じた状態にする
  window.addEventListener('pageshow', function () {
    drawer.classList.remove('open');
    drawerOverlay.classList.remove('open');
    drawer.inert = true;
    menuButton.setAttribute('aria-expanded', 'false');
  });

  // ===== ダイアログの共通部品 =====

  // 見出しと「×」ボタンつきのダイアログを作る（Escキーでも閉じる）
  function createDialog(className, titleText) {
    const closeButton = createEl('button', {
      className: 'icon-button',
      text: '×',
      attrs: { type: 'button', 'aria-label': '閉じる' },
    });
    const body = createEl('div', { className: 'dialog-body' });
    const dialog = createEl('dialog', { className: 'dialog ' + className }, [
      createEl('div', { className: 'dialog-header' }, [
        createEl('h2', { className: 'dialog-title', text: titleText }),
        closeButton,
      ]),
      body,
    ]);
    closeButton.addEventListener('click', function () {
      dialog.close();
    });
    document.body.appendChild(dialog);
    return { dialog: dialog, body: body };
  }

  // ===== 課題登録ダイアログ =====

  const taskDialogParts = createDialog('task-dialog', '課題の登録');
  const taskDialog = taskDialogParts.dialog;

  // 読み込み中の表示
  const taskLoading = createEl('p', { className: 'loading', text: '読み込み中…' });

  // 分類が足りないときの表示
  const openMasterFromTaskButton = createEl('button', { className: 'btn btn-secondary', text: '分類追加を開く', attrs: { type: 'button' } });
  const taskEmptyState = createEl('div', { className: 'empty-state' }, [
    createEl('p', { text: '先に分類を登録してください' }),
    createEl('p', { className: 'hint', text: '課題の登録には、project・カテゴリー・actionの3つが必要です。' }),
    openMasterFromTaskButton,
  ]);

  // 登録フォーム
  const taskProjectSelect = createEl('select', { attrs: { id: 'new-task-project' } });
  const taskCategorySelect = createEl('select', { attrs: { id: 'new-task-category' } });
  const taskActionSelect = createEl('select', { attrs: { id: 'new-task-action' } });
  const taskTitleInput = createEl('input', {
    attrs: { id: 'new-task-title', type: 'text', maxlength: String(TITLE_MAX_LENGTH), autocomplete: 'off' },
  });
  const taskDetailInput = createEl('textarea', { attrs: { id: 'new-task-detail', rows: '6' } });
  const taskErrorBox = createEl('p', { className: 'error-message', attrs: { role: 'alert' } });
  taskErrorBox.hidden = true;
  const taskSubmitButton = createEl('button', { className: 'btn btn-primary', text: '登録', attrs: { type: 'submit' } });
  const taskCancelButton = createEl('button', { className: 'btn', text: 'キャンセル', attrs: { type: 'button' } });

  // 入力欄とラベルの組を作る（必須なら「必須」マークを付ける）
  function createFormField(labelText, input, required) {
    const labelChildren = [document.createTextNode(labelText)];
    if (required) {
      labelChildren.push(createEl('span', { className: 'required-mark', text: '必須' }));
    }
    return createEl('div', { className: 'form-field' }, [
      createEl('label', { className: 'field-label', attrs: { for: input.id } }, labelChildren),
      input,
    ]);
  }

  const taskForm = createEl('form', { className: 'task-form', attrs: { novalidate: '' } }, [
    createFormField('project', taskProjectSelect, true),
    createFormField('カテゴリー', taskCategorySelect, true),
    createFormField('action', taskActionSelect, true),
    createFormField('課題名', taskTitleInput, true),
    createFormField('課題詳細', taskDetailInput, false),
    taskErrorBox,
    createEl('div', { className: 'form-buttons' }, [taskSubmitButton, taskCancelButton]),
  ]);

  taskDialogParts.body.appendChild(taskLoading);
  taskDialogParts.body.appendChild(taskEmptyState);
  taskDialogParts.body.appendChild(taskForm);

  // 登録ダイアログで使う、有効なカテゴリーとactionの一覧
  let taskCategories = [];
  let taskActions = [];
  // 登録の処理中か
  let taskSubmitting = false;

  // 前回登録した課題の分類（project・カテゴリー・action）を保存する場所（ブラウザを閉じても残る localStorage）
  const LAST_MASTERS_STORAGE_KEY = 'taskApp.lastTaskMasters';
  // 未選択のときの選択肢の表示
  const UNSELECTED_LABEL = '（選択してください）';

  // 保存の値を、IDの文字列にそろえる（IDの形でないものは '' にする）
  function toIdString(value) {
    const text = (typeof value === 'number' || typeof value === 'string') ? String(value) : '';
    return /^[1-9][0-9]*$/.test(text) ? text : '';
  }

  // 前回登録した課題の分類を読み込む（保存が無い・保存の機能を使えないときは null）
  function loadLastMasters() {
    try {
      const saved = localStorage.getItem(LAST_MASTERS_STORAGE_KEY);
      if (saved === null) {
        return null;
      }
      const value = JSON.parse(saved);
      if (value === null || typeof value !== 'object') {
        return null;
      }
      return {
        projectId: toIdString(value.projectId),
        categoryId: toIdString(value.categoryId),
        actionId: toIdString(value.actionId),
      };
    } catch (error) {
      // 保存の機能を使えない設定や、壊れた内容のときは、保存が無いものとして動く
      return null;
    }
  }

  // 登録した課題の分類を保存する（次に登録ダイアログを開いたときに、同じものを選ぶため）
  function saveLastMasters(projectId, categoryId, actionId) {
    try {
      localStorage.setItem(LAST_MASTERS_STORAGE_KEY, JSON.stringify({
        projectId: String(projectId),
        categoryId: String(categoryId),
        actionId: String(actionId),
      }));
    } catch (error) {
      // 保存の機能を使えない設定のときは、保存せずに動く
    }
  }

  // プルダウンに分類を入れる。preferredId（IDの文字列）の分類があれば、それを選ぶ。
  // 無いときは、useUnselected が true なら先頭に「（選択してください）」を置いて選び、false なら先頭の分類を選ぶ
  function fillMasterSelect(select, items, preferredId, useUnselected) {
    clearChildren(select);

    // 選びたい分類が、選択肢の中にあるか
    let found = false;
    for (let i = 0; i < items.length; i++) {
      if (preferredId !== '' && String(items[i].id) === preferredId) {
        found = true;
      }
    }

    if (!found && useUnselected) {
      select.appendChild(createOption('', UNSELECTED_LABEL, true));
    }
    for (let i = 0; i < items.length; i++) {
      const selected = found ? String(items[i].id) === preferredId : (!useUnselected && i === 0);
      select.appendChild(createOption(items[i].id, items[i].name, selected));
    }
  }

  // 選んだprojectの、有効なカテゴリーをプルダウンに入れる（preferredId があれば選び、無ければ未選択にする）
  function fillTaskCategories(preferredId) {
    const projectId = taskProjectSelect.value;
    const candidates = [];
    for (let i = 0; i < taskCategories.length; i++) {
      if (String(taskCategories[i].project_id) === projectId) {
        candidates.push(taskCategories[i]);
      }
    }

    // カテゴリーが無いprojectのとき（登録時のエラー表示のため、無いことを記録しておく）
    taskCategorySelect.dataset.empty = candidates.length === 0 ? '1' : '0';
    if (candidates.length === 0) {
      clearChildren(taskCategorySelect);
      taskCategorySelect.appendChild(createOption('', '（このprojectにはカテゴリーがありません）', true));
      return;
    }
    fillMasterSelect(taskCategorySelect, candidates, preferredId, true);
  }

  // 最初に選んでほしい入力欄へ移動する（分類がそろっていれば課題名へ）
  function focusFirstTaskInput() {
    if (!taskCategorySelect.value) {
      taskCategorySelect.focus();
    } else if (!taskActionSelect.value) {
      taskActionSelect.focus();
    } else {
      taskTitleInput.focus();
    }
  }

  // 表示する部分を切り替える（loading・empty・form のどれか）
  function showTaskDialogPart(part) {
    taskLoading.hidden = part !== 'loading';
    taskEmptyState.hidden = part !== 'empty';
    taskForm.hidden = part !== 'form';
  }

  // 課題登録ダイアログを開く（入力欄を空にし、有効な分類を取り直す）
  async function openTaskDialog() {
    taskForm.reset();
    setMessage(taskErrorBox, '');
    showTaskDialogPart('loading');
    if (!taskDialog.open) {
      taskDialog.showModal();
    }

    try {
      const results = await Promise.all([
        apiGet('api/masters.php', { type: 'project', active_only: 1 }),
        apiGet('api/masters.php', { type: 'category', active_only: 1 }),
        apiGet('api/masters.php', { type: 'action', active_only: 1 }),
      ]);
      const projects = results[0];
      taskActions = results[2];

      // 有効なprojectに属するカテゴリーだけを使う
      const projectIds = {};
      for (let i = 0; i < projects.length; i++) {
        projectIds[projects[i].id] = true;
      }
      taskCategories = [];
      for (let i = 0; i < results[1].length; i++) {
        if (projectIds[results[1][i].project_id]) {
          taskCategories.push(results[1][i]);
        }
      }

      // 3つのどれかが0件のときは、分類の登録を案内する
      if (projects.length === 0 || taskCategories.length === 0 || taskActions.length === 0) {
        showTaskDialogPart('empty');
        openMasterFromTaskButton.focus();
        return;
      }

      // 前回登録した課題と同じ分類を選ぶ（無効になった・無くなった分類は選ばない）。
      // projectは、前回のものを選べないときは先頭を選ぶ。カテゴリー・actionは、選べないときは未選択にする
      const last = loadLastMasters();
      fillMasterSelect(taskProjectSelect, projects, last === null ? '' : last.projectId, false);
      fillMasterSelect(taskActionSelect, taskActions, last === null ? '' : last.actionId, true);
      // カテゴリーは、前回のprojectを選べたときだけ、前回のものを選ぶ
      const projectRestored = last !== null && last.projectId !== '' && taskProjectSelect.value === last.projectId;
      fillTaskCategories(projectRestored ? last.categoryId : '');
      showTaskDialogPart('form');
      focusFirstTaskInput();
    } catch (error) {
      // 分類を取れなかったときは、フォームにエラーを出す
      showTaskDialogPart('form');
      setMessage(taskErrorBox, error.message);
    }
  }

  // projectを変えたら、カテゴリーの選択肢をそのprojectのものに入れ替え、カテゴリーとactionを未選択に戻す
  taskProjectSelect.addEventListener('change', function () {
    fillTaskCategories('');
    fillMasterSelect(taskActionSelect, taskActions, '', true);
  });

  // キャンセルで閉じる
  taskCancelButton.addEventListener('click', function () {
    taskDialog.close();
  });

  // 「分類追加を開く」：登録ダイアログを閉じて、分類管理ダイアログを開く
  openMasterFromTaskButton.addEventListener('click', function () {
    taskDialog.close();
    openMasterDialog();
  });

  // 登録：入力を確認して、課題を登録する
  taskForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (taskSubmitting) {
      return;
    }
    setMessage(taskErrorBox, '');

    // 入力の確認（APIでも同じ確認をする）
    if (!taskProjectSelect.value) {
      setMessage(taskErrorBox, 'projectを選択してください');
      return;
    }
    if (!taskCategorySelect.value) {
      if (taskCategorySelect.dataset.empty === '1') {
        setMessage(taskErrorBox, 'このprojectにはカテゴリーがありません。「分類追加」でカテゴリーを登録してください');
      } else {
        setMessage(taskErrorBox, 'カテゴリーを選択してください');
      }
      taskCategorySelect.focus();
      return;
    }
    if (!taskActionSelect.value) {
      setMessage(taskErrorBox, 'actionを選択してください');
      taskActionSelect.focus();
      return;
    }
    const title = trimText(taskTitleInput.value);
    if (title === '') {
      setMessage(taskErrorBox, '課題名を入力してください');
      taskTitleInput.focus();
      return;
    }
    if (title.length > TITLE_MAX_LENGTH) {
      setMessage(taskErrorBox, '課題名は' + TITLE_MAX_LENGTH + '文字以内で入力してください');
      taskTitleInput.focus();
      return;
    }

    taskSubmitting = true;
    taskSubmitButton.disabled = true;
    try {
      const created = await apiPost('api/task_create.php', {
        project_id: Number(taskProjectSelect.value),
        category_id: Number(taskCategorySelect.value),
        action_id: Number(taskActionSelect.value),
        title: title,
        detail: taskDetailInput.value,
      });
      // 次に登録するときに同じ分類を選べるよう、登録した分類を保存する
      saveLastMasters(taskProjectSelect.value, taskCategorySelect.value, taskActionSelect.value);
      taskDialog.close();

      // 一覧画面では一覧を更新し、それ以外のページでは一覧画面へ移動する
      if (typeof appHooks.onTaskCreated === 'function') {
        appHooks.onTaskCreated(created);
      } else {
        location.href = 'index.html';
      }
    } catch (error) {
      setMessage(taskErrorBox, error.message);
    } finally {
      taskSubmitting = false;
      taskSubmitButton.disabled = false;
    }
  });

  addTaskButton.addEventListener('click', openTaskDialog);

  // ===== 分類管理ダイアログ =====

  const masterDialogParts = createDialog('master-dialog', '分類の管理');
  const masterDialog = masterDialogParts.dialog;

  // ダイアログを開いてから、分類を変更したか
  let mastersChanged = false;

  // 3つのパネル（左から project・カテゴリー・action）
  const masterPanels = [];
  const masterTypes = ['project', 'category', 'action'];
  const masterGrid = createEl('div', { className: 'master-grid' });
  for (let i = 0; i < masterTypes.length; i++) {
    const panel = createMasterPanel({
      type: masterTypes[i],
      onChanged: function () {
        // どれかの分類を変えたら、3つとも取り直す（project名やカテゴリーの所属が変わるため）
        mastersChanged = true;
        reloadMasterPanels();
      },
    });
    masterPanels.push(panel);
    masterGrid.appendChild(panel.element);
  }
  masterDialogParts.body.appendChild(masterGrid);

  // 3つのパネルの一覧を取り直す
  function reloadMasterPanels() {
    for (let i = 0; i < masterPanels.length; i++) {
      masterPanels[i].reload();
    }
  }

  // 分類管理ダイアログを開く（開くたびに一覧を取り直す）
  function openMasterDialog() {
    mastersChanged = false;
    for (let i = 0; i < masterPanels.length; i++) {
      masterPanels[i].clearError();
    }
    reloadMasterPanels();
    if (!masterDialog.open) {
      masterDialog.showModal();
    }
  }

  // 閉じたとき、分類を変更していれば、開いているページの表示に反映する
  masterDialog.addEventListener('close', function () {
    if (mastersChanged && typeof appHooks.onMastersChanged === 'function') {
      appHooks.onMastersChanged();
    }
    mastersChanged = false;
  });

  masterButton.addEventListener('click', openMasterDialog);
})();
