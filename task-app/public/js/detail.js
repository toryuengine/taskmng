// 課題詳細画面：課題の表示、状態の自動保存、編集、削除、結果の自動保存を行う
'use strict';

(function () {
  // 画面の部品
  const backButton = document.getElementById('back-button');
  const detailError = document.getElementById('detail-error');
  const notFound = document.getElementById('not-found');
  const loading = document.getElementById('detail-loading');
  const viewSection = document.getElementById('task-view');
  const editForm = document.getElementById('task-edit');
  const resultSection = document.getElementById('result-section');

  const viewProject = document.getElementById('view-project');
  const viewCategory = document.getElementById('view-category');
  const viewAction = document.getElementById('view-action');
  const viewTitle = document.getElementById('view-title');
  const viewDetail = document.getElementById('view-detail');
  const viewStatus = document.getElementById('view-status');
  const statusError = document.getElementById('status-error');
  const viewCreated = document.getElementById('view-created');
  const viewUpdated = document.getElementById('view-updated');
  const viewCompleted = document.getElementById('view-completed');
  const viewElapsed = document.getElementById('view-elapsed');
  const editButton = document.getElementById('edit-button');
  const deleteButton = document.getElementById('delete-button');

  const editProject = document.getElementById('edit-project');
  const editCategory = document.getElementById('edit-category');
  const editAction = document.getElementById('edit-action');
  const editTitle = document.getElementById('edit-title');
  const editDetail = document.getElementById('edit-detail');
  const editStatus = document.getElementById('edit-status');
  const editError = document.getElementById('edit-error');
  const editSaveButton = document.getElementById('edit-save');
  const editCancelButton = document.getElementById('edit-cancel');

  const resultInput = document.getElementById('result-input');
  const resultError = document.getElementById('result-error');

  // 表示中の課題
  let currentTask = null;
  // 編集フォームを開いているか
  let editing = false;
  // 編集フォーム用の分類（無効なものも含む全件）
  let editMasters = { projects: [], categories: [], actions: [] };
  // 課題を削除したか（削除後は結果を送らない）
  let deleted = false;

  // URLの ?id= から課題IDを読む
  const params = new URLSearchParams(location.search);
  const idText = params.get('id') || '';
  const taskId = /^[1-9]\d*$/.test(idText) ? Number(idText) : null;

  // ===== 一覧へ戻る =====

  backButton.addEventListener('click', function () {
    location.href = 'index.html';
  });

  // ===== 表示 =====

  // 「課題が見つかりません」を表示する（結果の入力欄も出さない）
  function showNotFound() {
    loading.hidden = true;
    viewSection.hidden = true;
    editForm.hidden = true;
    resultSection.hidden = true;
    notFound.hidden = false;
  }

  // 課題の内容を表示欄に入れる
  function renderView(task) {
    viewProject.textContent = task.project_name;
    viewCategory.textContent = task.category_name === null ? '-' : task.category_name;
    viewAction.textContent = task.action_name;
    viewTitle.textContent = task.title;
    viewDetail.textContent = task.detail === null || task.detail === '' ? '-' : task.detail;
    viewCreated.textContent = formatDateTime(task.created_at);
    viewUpdated.textContent = formatDateTime(task.updated_at);
    viewCompleted.textContent = Number(task.status) === STATUS_DONE ? formatDateTime(task.completed_at) : '-';
    viewElapsed.textContent = formatElapsed(task);

    // 状態のプルダウン（色は一覧のラベルと同じ）
    viewStatus.value = String(task.status);
    applyStatusSelectColor(viewStatus);
  }

  // 閲覧と編集の表示を切り替える
  function setEditing(value) {
    editing = value;
    viewSection.hidden = value;
    editForm.hidden = !value;
  }

  // 課題を取得して表示する
  async function loadTask() {
    try {
      const task = await apiGet('api/task.php', { id: taskId });
      const firstLoad = currentTask === null;
      currentTask = task;
      setMessage(detailError, '');
      loading.hidden = true;
      renderView(task);

      // 最初の表示のときだけ、結果の入力欄に値を入れる（入力中の内容を上書きしない）
      if (firstLoad) {
        resultInput.value = task.result === null ? '' : task.result;
        lastSavedResult = resultInput.value;
        viewSection.hidden = false;
        resultSection.hidden = false;
      }
    } catch (error) {
      if (error.status === 404) {
        showNotFound();
        return;
      }
      loading.hidden = true;
      setMessage(detailError, error.message);
    }
  }

  // 状態のプルダウンの選択肢を作る
  for (let i = 0; i < STATUS_OPTIONS.length; i++) {
    viewStatus.appendChild(createOption(STATUS_OPTIONS[i], STATUS_LABELS[STATUS_OPTIONS[i]], false));
    editStatus.appendChild(createOption(STATUS_OPTIONS[i], STATUS_LABELS[STATUS_OPTIONS[i]], false));
  }

  // ===== 状態の自動保存（閲覧中のプルダウン） =====

  viewStatus.addEventListener('change', async function () {
    if (!currentTask) {
      return;
    }
    const previousStatus = String(currentTask.status);
    const newStatus = Number(viewStatus.value);
    applyStatusSelectColor(viewStatus);
    setMessage(statusError, '');

    // 保存の間は、プルダウンを操作できないようにする
    viewStatus.disabled = true;
    try {
      const task = await apiPost('api/task_status.php', { id: currentTask.id, status: newStatus });
      currentTask = task;
      renderView(task);
      showToast('保存が完了しました');
    } catch (error) {
      // 失敗したときは、元の状態に戻してエラーを出す
      viewStatus.value = previousStatus;
      applyStatusSelectColor(viewStatus);
      setMessage(statusError, error.message);
    } finally {
      viewStatus.disabled = false;
    }
  });

  // ===== 編集 =====

  // 選択肢に出す分類を選ぶ：有効なもの、または、いま課題が使っている分類（無効なら「（無効）」を付ける）
  function buildMasterOptions(select, items, currentId, selectedId) {
    clearChildren(select);
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isActive = Number(item.is_active) === 1;
      if (!isActive && item.id !== currentId) {
        continue;
      }
      const label = isActive ? item.name : item.name + '（無効）';
      select.appendChild(createOption(item.id, label, item.id === selectedId));
    }
  }

  // 選んだprojectのカテゴリーを、プルダウンに入れる
  // preferredId を選び、無ければ「（選択してください）」にする
  function buildCategoryOptions(preferredId) {
    clearChildren(editCategory);
    const projectId = Number(editProject.value);
    const originalId = currentTask.category_id;

    // 選んだprojectの、有効なカテゴリーと、いま課題が使っているカテゴリー
    const candidates = [];
    for (let i = 0; i < editMasters.categories.length; i++) {
      const category = editMasters.categories[i];
      if (category.project_id !== projectId) {
        continue;
      }
      if (Number(category.is_active) === 1 || category.id === originalId) {
        candidates.push(category);
      }
    }

    // カテゴリーが1つも無いとき（保存時のエラー表示のため、無いことを記録しておく）
    editCategory.dataset.empty = candidates.length === 0 ? '1' : '0';
    if (candidates.length === 0) {
      editCategory.appendChild(createOption('', '（このprojectにはカテゴリーがありません）', true));
      return;
    }

    // 選ぶカテゴリーが選択肢にあるか
    let found = false;
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i].id === preferredId) {
        found = true;
      }
    }

    // 無いときは「（選択してください）」を先頭に置いて、選び直してもらう
    if (!found) {
      editCategory.appendChild(createOption('', '（選択してください）', true));
    }
    for (let i = 0; i < candidates.length; i++) {
      const category = candidates[i];
      const isActive = Number(category.is_active) === 1;
      const label = isActive ? category.name : category.name + '（無効）';
      editCategory.appendChild(createOption(category.id, label, found && category.id === preferredId));
    }
  }

  // 分類を取り直して、編集フォームのプルダウンを作る（選択中の値は、選択肢にあれば保つ）
  async function loadEditMasters(selected) {
    const results = await Promise.all([
      apiGet('api/masters.php', { type: 'project' }),
      apiGet('api/masters.php', { type: 'category' }),
      apiGet('api/masters.php', { type: 'action' }),
    ]);
    editMasters = { projects: results[0], categories: results[1], actions: results[2] };

    buildMasterOptions(editProject, editMasters.projects, currentTask.project_id, selected.projectId);
    // 選んでいたprojectが選択肢から消えたときは、課題のprojectにする
    if (Number(editProject.value) !== selected.projectId) {
      editProject.value = String(currentTask.project_id);
    }
    buildCategoryOptions(selected.categoryId);
    buildMasterOptions(editAction, editMasters.actions, currentTask.action_id, selected.actionId);
    if (Number(editAction.value) !== selected.actionId) {
      editAction.value = String(currentTask.action_id);
    }
  }

  // 「編集」：表示を入力フォームに切り替える
  editButton.addEventListener('click', async function () {
    if (!currentTask) {
      return;
    }
    setMessage(editError, '');
    setMessage(statusError, '');
    editButton.disabled = true;
    try {
      await loadEditMasters({
        projectId: currentTask.project_id,
        categoryId: currentTask.category_id,
        actionId: currentTask.action_id,
      });
    } catch (error) {
      setMessage(statusError, error.message);
      editButton.disabled = false;
      return;
    }
    editButton.disabled = false;

    editTitle.value = currentTask.title;
    editDetail.value = currentTask.detail === null ? '' : currentTask.detail;
    editStatus.value = String(currentTask.status);
    applyStatusSelectColor(editStatus);
    setEditing(true);
    editTitle.focus();
  });

  // projectを変えたら、カテゴリーの選択肢をそのprojectのものに入れ替える
  editProject.addEventListener('change', function () {
    const selectedCategory = editCategory.value === '' ? currentTask.category_id : Number(editCategory.value);
    buildCategoryOptions(selectedCategory);
  });

  // 状態のプルダウンの色を合わせる
  editStatus.addEventListener('change', function () {
    applyStatusSelectColor(editStatus);
  });

  // 「キャンセル」：変更を破棄して表示に戻る
  editCancelButton.addEventListener('click', function () {
    setMessage(editError, '');
    setEditing(false);
    renderView(currentTask);
  });

  // 「保存」：入力を確認して、課題を更新し、表示に戻る
  let editSaving = false;
  editForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (editSaving) {
      return;
    }
    setMessage(editError, '');

    // 入力の確認（APIでも同じ確認をする）
    if (!editProject.value) {
      setMessage(editError, 'projectを選択してください');
      return;
    }
    if (!editCategory.value) {
      if (editCategory.dataset.empty === '1') {
        setMessage(editError, 'このprojectにはカテゴリーがありません。先に「分類追加」でカテゴリーを登録してください');
      } else {
        setMessage(editError, 'カテゴリーを選択してください');
      }
      return;
    }
    if (!editAction.value) {
      setMessage(editError, 'actionを選択してください');
      return;
    }
    const title = trimText(editTitle.value);
    if (title === '') {
      setMessage(editError, '課題名を入力してください');
      editTitle.focus();
      return;
    }
    if (title.length > TITLE_MAX_LENGTH) {
      setMessage(editError, '課題名は' + TITLE_MAX_LENGTH + '文字以内で入力してください');
      editTitle.focus();
      return;
    }

    editSaving = true;
    editSaveButton.disabled = true;
    try {
      // 結果は送らない（結果の入力欄で別に保存するため、ここでは変更しない）
      const task = await apiPost('api/task_update.php', {
        id: currentTask.id,
        project_id: Number(editProject.value),
        category_id: Number(editCategory.value),
        action_id: Number(editAction.value),
        title: title,
        detail: editDetail.value,
        status: Number(editStatus.value),
      });
      currentTask = task;
      setEditing(false);
      renderView(task);
      showToast('保存が完了しました');
    } catch (error) {
      setMessage(editError, error.message);
    } finally {
      editSaving = false;
      editSaveButton.disabled = false;
    }
  });

  // ===== 削除 =====

  deleteButton.addEventListener('click', async function () {
    if (!currentTask) {
      return;
    }
    // 確認ダイアログを出し、OKのときだけ削除する
    const ok = window.confirm('この課題を削除しますか？\n\n' + formatTaskTitle(currentTask.project_name, currentTask.title));
    if (!ok) {
      return;
    }

    deleteButton.disabled = true;
    try {
      // 削除の前に、未保存の結果があれば保存しておく（削除した課題の控えに残すため）
      await flushResultBeforeDelete();
      await apiPost('api/task_delete.php', { id: currentTask.id });
      deleted = true;
      location.href = 'index.html';
    } catch (error) {
      setMessage(statusError, error.message);
      deleteButton.disabled = false;
    }
  });

  // ===== 結果の自動保存 =====

  // 最後に保存できた（または読み込んだ）結果の内容
  let lastSavedResult = '';
  // 入力が止まるのを待つタイマー
  let resultTimer = null;
  // 保存中か
  let resultSaving = false;
  // 保存中に、さらに保存が必要になったか
  let resultPending = false;
  // 保存中の処理（削除の前に待つため）
  let resultSavePromise = null;

  // 結果を保存する（変更がないときは保存しない）
  async function saveResult() {
    clearTimeout(resultTimer);
    resultTimer = null;
    if (!currentTask || deleted) {
      return;
    }

    // 保存中なら、終わったあとに最後の内容まで続けて保存する
    if (resultSaving) {
      resultPending = true;
      return;
    }

    const value = resultInput.value;
    if (value === lastSavedResult) {
      return;
    }

    resultSaving = true;
    resultSavePromise = (async function () {
      try {
        const task = await apiPost('api/task_result.php', { id: currentTask.id, result: value });
        lastSavedResult = value;
        currentTask.result = task.result;
        currentTask.updated_at = task.updated_at;
        if (!editing) {
          viewUpdated.textContent = formatDateTime(task.updated_at);
        }
        setMessage(resultError, '');
        showToast('保存が完了しました');
      } catch (error) {
        // 失敗したときは、エラーを残す（次に入力したときに、もう一度保存する）
        setMessage(resultError, '結果を保存できませんでした：' + error.message);
      } finally {
        resultSaving = false;
      }
    })();
    await resultSavePromise;
    resultSavePromise = null;

    // 保存中に入力があったときは、続けて保存する
    if (resultPending) {
      resultPending = false;
      if (resultInput.value !== lastSavedResult) {
        await saveResult();
      }
    }
  }

  // 入力・削除を検知したら、入力が止まってから約0.8秒後に保存する
  resultInput.addEventListener('input', function () {
    clearTimeout(resultTimer);
    resultTimer = setTimeout(saveResult, 800);
  });

  // 入力欄からフォーカスが外れたときは、待たずにすぐ保存する
  resultInput.addEventListener('blur', function () {
    saveResult();
  });

  // 課題を削除する前に、保存中・未保存の結果を保存し終える
  async function flushResultBeforeDelete() {
    if (resultSavePromise) {
      await resultSavePromise;
    }
    await saveResult();
  }

  // ページを離れるとき（戻る・リンク・タブを閉じる）、未保存の入力を送る
  window.addEventListener('pagehide', function () {
    if (!currentTask || deleted) {
      return;
    }
    clearTimeout(resultTimer);
    resultTimer = null;
    const value = resultInput.value;
    if (value === lastSavedResult) {
      return;
    }
    apiPostOnLeave('api/task_result.php', { id: currentTask.id, result: value });
    lastSavedResult = value;
  });

  // ブラウザの「戻る」でこのページに戻ったときは、最新の内容を表示する
  window.addEventListener('pageshow', function (event) {
    if (event.persisted && currentTask && !editing) {
      loadTask();
    }
  });

  // ===== 分類の変更（分類管理ダイアログを閉じたとき） =====

  appHooks.onMastersChanged = async function () {
    if (!currentTask) {
      return;
    }
    // 課題を取り直して、分類名などの表示を更新する
    await loadTask();
    // 編集中なら、プルダウンも取り直す（選択中の値は、選択肢にあれば保つ）
    if (editing) {
      try {
        await loadEditMasters({
          projectId: Number(editProject.value),
          categoryId: editCategory.value === '' ? null : Number(editCategory.value),
          actionId: Number(editAction.value),
        });
      } catch (error) {
        setMessage(editError, error.message);
      }
    }
  };

  // ===== 経過の更新 =====

  // 詳細は30秒ごとに、経過の表示だけを更新する（編集フォームの入力中は更新しない）
  setInterval(function () {
    if (currentTask && !editing) {
      viewElapsed.textContent = formatElapsed(currentTask);
    }
  }, 30 * 1000);

  // ===== 最初の表示 =====

  if (taskId === null) {
    showNotFound();
  } else {
    loadTask();
  }
})();
