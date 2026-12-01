// 課題一覧画面：全課題を取得し、projectの絞り込みと状態の表示切替（完了・保留）をして一覧を表示する
'use strict';

(function () {
  const listBody = document.getElementById('task-list');
  const listError = document.getElementById('list-error');
  const showDoneCheckbox = document.getElementById('show-done');
  const showHoldCheckbox = document.getElementById('show-hold');
  const projectSelect = document.getElementById('filter-project');

  // チェックの状態を保存する場所（ブラウザのタブを開いている間だけ残る sessionStorage）
  const FILTER_STORAGE_KEY = 'taskApp.listFilters';

  // 取得した全課題
  let allTasks = [];
  // 絞り込むprojectのID（文字列。'' はすべてのproject）
  let selectedProjectId = '';
  // projectの一覧を読み込めなかったときのメッセージ（'' は問題なし）
  let projectLoadError = '';
  // 表示中の行の「経過」欄と課題の組（1分ごとの更新に使う）
  let elapsedCells = [];

  // 保存しておいたチェックの状態を読み込む（保存の機能を使えないときは初期状態のまま）
  function loadFilters() {
    try {
      const saved = sessionStorage.getItem(FILTER_STORAGE_KEY);
      if (saved === null) {
        showDoneCheckbox.checked = false;
        showHoldCheckbox.checked = false;
        selectedProjectId = '';
        return;
      }
      const filters = JSON.parse(saved);
      showDoneCheckbox.checked = filters.showDone === true;
      showHoldCheckbox.checked = filters.showHold === true;
      // projectは、IDの形（正の整数）のときだけ使う（以前の保存内容に無いときは、すべてのproject）
      selectedProjectId = (typeof filters.projectId === 'string' && /^[1-9][0-9]*$/.test(filters.projectId)) ? filters.projectId : '';
    } catch (error) {
      // 保存の機能を使えない設定のときは、保存せずに動く
    }
  }

  // チェックの状態を保存する
  function saveFilters() {
    try {
      sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify({
        showDone: showDoneCheckbox.checked,
        showHold: showHoldCheckbox.checked,
        projectId: selectedProjectId,
      }));
    } catch (error) {
      // 保存の機能を使えない設定のときは、保存せずに動く
    }
  }

  // 課題を表示するか（projectを選んでいるときは、そのprojectの課題だけ。
  // 未完了は常に表示、完了・保留はチェックしたときだけ）
  function isVisible(task) {
    if (selectedProjectId !== '' && String(task.project_id) !== selectedProjectId) {
      return false;
    }
    const status = Number(task.status);
    if (status === STATUS_DONE) {
      return showDoneCheckbox.checked;
    }
    if (status === STATUS_HOLD) {
      return showHoldCheckbox.checked;
    }
    return true;
  }

  // 一覧を表示する（No. は表示中の行に、上から振り直す）
  function renderList() {
    clearChildren(listBody);
    elapsedCells = [];

    let rowNumber = 0;
    for (let i = 0; i < allTasks.length; i++) {
      const task = allTasks[i];
      if (!isVisible(task)) {
        continue;
      }
      rowNumber++;

      // 課題名：【project名】課題名 の全体を、詳細画面へのリンクにする
      const titleLink = createEl('a', {
        className: 'task-link',
        text: formatTaskTitle(task.project_name, task.title),
        attrs: { href: 'detail.html?id=' + encodeURIComponent(task.id) },
      });
      const elapsedCell = createEl('td', { className: 'col-elapsed', text: formatElapsed(task) });
      elapsedCells.push({ cell: elapsedCell, task: task });

      const row = createEl('tr', null, [
        createEl('td', { className: 'col-no num', text: rowNumber }),
        createEl('td', { className: 'col-title' }, [titleLink]),
        createEl('td', { className: 'col-category', text: task.category_name === null ? '-' : task.category_name }),
        createEl('td', { className: 'col-action', text: task.action_name }),
        createEl('td', { className: 'col-date', text: formatDate(task.created_at) }),
        elapsedCell,
        createEl('td', { className: 'col-date', text: Number(task.status) === STATUS_DONE ? formatDate(task.completed_at) : '-' }),
        createEl('td', { className: 'col-status' }, [createStatusBadge(task.status)]),
      ]);
      listBody.appendChild(row);
    }

    // 表示する課題が無いとき
    if (rowNumber === 0) {
      listBody.appendChild(createEl('tr', null, [
        createEl('td', { className: 'empty-cell', text: '表示する課題はありません', attrs: { colspan: '8' } }),
      ]));
    }
  }

  // 経過の表示だけを更新する
  function refreshElapsed() {
    for (let i = 0; i < elapsedCells.length; i++) {
      elapsedCells[i].cell.textContent = formatElapsed(elapsedCells[i].task);
    }
  }

  // projectの絞り込みのプルダウンを作り直す（無効なprojectにも課題があるため、無効なものも「（無効）」付きで出す）
  async function loadProjects() {
    try {
      const projects = await apiGet('api/masters.php?type=project');
      projectLoadError = '';

      // 先頭の「（すべてのproject）」だけを残して、選択肢を入れ替える
      while (projectSelect.options.length > 1) {
        projectSelect.remove(1);
      }
      let found = false;
      for (let i = 0; i < projects.length; i++) {
        const project = projects[i];
        const label = Number(project.is_active) === 1 ? project.name : project.name + '（無効）';
        projectSelect.appendChild(createOption(project.id, label, false));
        if (String(project.id) === selectedProjectId) {
          found = true;
        }
      }

      // 選んでいたprojectが無くなっていたら、すべてのprojectに戻して保存し直す
      if (selectedProjectId !== '' && !found) {
        selectedProjectId = '';
        saveFilters();
      }
      projectSelect.value = selectedProjectId;
    } catch (error) {
      // 読み込めないときは、表示と食い違わないよう、すべてのprojectで表示する（保存内容は変えない）
      projectLoadError = 'projectの一覧を読み込めませんでした：' + error.message;
      selectedProjectId = '';
      projectSelect.value = '';
    }
  }

  // 課題を取り直して、一覧を表示する
  async function loadTasks() {
    try {
      allTasks = await apiGet('api/tasks.php');
      setMessage(listError, projectLoadError);
      renderList();
    } catch (error) {
      setMessage(listError, error.message);
      clearChildren(listBody);
      listBody.appendChild(createEl('tr', null, [
        createEl('td', { className: 'empty-cell', text: '課題を読み込めませんでした', attrs: { colspan: '8' } }),
      ]));
    }
  }

  // projectの一覧と課題を、順に読み込む（プルダウンを作ってから一覧を表示する）
  async function loadAll() {
    await loadProjects();
    await loadTasks();
  }

  // チェックを切り替えたら、保存して表示し直す（画面遷移なし）
  function onFilterChange() {
    saveFilters();
    renderList();
  }
  showDoneCheckbox.addEventListener('change', onFilterChange);
  showHoldCheckbox.addEventListener('change', onFilterChange);

  // projectを選び直したら、保存して表示し直す（画面遷移なし）
  projectSelect.addEventListener('change', function () {
    selectedProjectId = projectSelect.value;
    onFilterChange();
  });

  // 課題を登録したら、一覧を更新する
  appHooks.onTaskCreated = function () {
    loadTasks();
  };

  // 分類を変更したら、プルダウンと一覧を更新する（projectの追加・名前の変更があるため）
  appHooks.onMastersChanged = function () {
    loadAll();
  };

  // ブラウザの「戻る」で戻ったときも、保存した絞り込みの状態で、最新の一覧を表示する
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      loadFilters();
      loadAll();
    }
  });

  // 一覧は1分ごとに、経過の表示だけを更新する
  setInterval(refreshElapsed, 60 * 1000);

  // 最初の表示
  loadFilters();
  loadAll();
})();
