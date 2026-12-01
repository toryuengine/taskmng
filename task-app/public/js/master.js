// 分類（project・カテゴリー・action）の一覧・追加・編集・有効/無効の切り替えを行うパネル部品
// 分類管理ダイアログ（header.js）の中に、3つ並べて使う
'use strict';

// 分類の種類ごとの表示名
const MASTER_TYPE_LABELS = {
  project: { title: 'project（大分類）', name: 'project' },
  category: { title: 'カテゴリー（中分類）', name: 'カテゴリー' },
  action: { title: 'action（小分類）', name: 'action' },
};

// 分類パネルを作る
// config: { type: 'project'|'category'|'action', onChanged: 分類を変更したときに呼ぶ関数 }
// 戻り値: { element: パネルの要素, reload: 一覧を取り直す関数 }
function createMasterPanel(config) {
  const type = config.type;
  const labels = MASTER_TYPE_LABELS[type];
  const isCategory = type === 'category';

  // パネルの枠と見出し
  const panel = createEl('section', { className: 'master-panel' });
  panel.appendChild(createEl('h3', { className: 'master-title', text: labels.title }));

  // 追加フォーム
  const form = createEl('form', { className: 'master-form', attrs: { novalidate: '' } });

  // カテゴリーだけ、所属するprojectのプルダウンを置く
  let projectSelect = null;
  if (isCategory) {
    projectSelect = createEl('select', { className: 'master-project', attrs: { 'aria-label': '所属するproject' } });
    form.appendChild(createEl('label', { className: 'field' }, [
      createEl('span', { className: 'field-label' }, [
        document.createTextNode('project'),
        createEl('span', { className: 'required-mark', text: '必須' }),
      ]),
      projectSelect,
    ]));
  }

  // 名前と表示順の入力欄
  const nameInput = createEl('input', {
    className: 'master-name',
    attrs: { type: 'text', maxlength: String(MASTER_NAME_MAX_LENGTH), autocomplete: 'off' },
  });
  const sortInput = createEl('input', {
    className: 'master-sort',
    attrs: { type: 'number', step: '1', placeholder: '0' },
  });
  const addButton = createEl('button', { className: 'btn btn-primary', text: '追加', attrs: { type: 'submit' } });

  form.appendChild(createEl('label', { className: 'field' }, [
    createEl('span', { className: 'field-label' }, [
      document.createTextNode('名前'),
      createEl('span', { className: 'required-mark', text: '必須' }),
    ]),
    nameInput,
  ]));
  form.appendChild(createEl('div', { className: 'master-form-row' }, [
    createEl('label', { className: 'field field-sort' }, [
      createEl('span', { className: 'field-label', text: '表示順' }),
      sortInput,
    ]),
    addButton,
  ]));
  panel.appendChild(form);

  // エラーメッセージの表示欄
  const errorBox = createEl('p', { className: 'error-message', attrs: { role: 'alert' } });
  errorBox.hidden = true;
  panel.appendChild(errorBox);

  // 一覧の表
  const table = createEl('table', { className: 'master-table' });
  const headRow = createEl('tr');
  if (isCategory) {
    headRow.appendChild(createEl('th', { text: 'project' }));
  }
  const headLabels = ['名前', '表示順', '状態', '使用中', '操作'];
  for (let i = 0; i < headLabels.length; i++) {
    headRow.appendChild(createEl('th', { text: headLabels[i] }));
  }
  table.appendChild(createEl('thead', null, [headRow]));
  const tbody = createEl('tbody');
  table.appendChild(tbody);
  panel.appendChild(createEl('div', { className: 'master-table-wrap' }, [table]));

  // 処理中に、ボタンを二重に押せないようにする
  let busy = false;

  // 入力の確認：名前（必須・100文字以内）と表示順（整数）。正しければ値を返し、誤りならエラーを出して null
  function readNameAndSort(nameValue, sortValue) {
    const name = trimText(nameValue);
    if (name === '') {
      setMessage(errorBox, labels.name + 'の名前を入力してください');
      return null;
    }
    if (name.length > MASTER_NAME_MAX_LENGTH) {
      setMessage(errorBox, labels.name + 'の名前は' + MASTER_NAME_MAX_LENGTH + '文字以内で入力してください');
      return null;
    }
    const sortText = trimText(sortValue);
    let sortOrder = 0;
    if (sortText !== '') {
      if (!/^-?\d+$/.test(sortText)) {
        setMessage(errorBox, '表示順は整数で入力してください');
        return null;
      }
      sortOrder = Number(sortText);
    }
    return { name: name, sortOrder: sortOrder };
  }

  // 追加フォームの送信：分類を追加する
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (busy) {
      return;
    }
    setMessage(errorBox, '');

    const values = readNameAndSort(nameInput.value, sortInput.value);
    if (!values) {
      return;
    }
    const data = { type: type, name: values.name, sort_order: values.sortOrder };

    // カテゴリーは、所属するprojectも送る
    if (isCategory) {
      if (!projectSelect.value) {
        setMessage(errorBox, 'カテゴリーを追加するprojectを選択してください');
        return;
      }
      data.project_id = Number(projectSelect.value);
    }

    busy = true;
    addButton.disabled = true;
    try {
      await apiPost('api/master_save.php', data);
      // 追加できたら、入力欄を空にして、すべての分類パネルを更新する
      nameInput.value = '';
      sortInput.value = '';
      config.onChanged();
    } catch (error) {
      setMessage(errorBox, error.message);
    } finally {
      busy = false;
      addButton.disabled = false;
    }
  });

  // 1行を表示用に作る
  function renderRow(item) {
    const row = createEl('tr', { className: Number(item.is_active) === 1 ? '' : 'inactive-row' });
    if (isCategory) {
      row.appendChild(createEl('td', { text: item.project_name }));
    }
    row.appendChild(createEl('td', { className: 'master-name-cell', text: item.name }));
    row.appendChild(createEl('td', { className: 'num', text: item.sort_order }));
    row.appendChild(createEl('td', { text: Number(item.is_active) === 1 ? '有効' : '無効' }));
    row.appendChild(createEl('td', { className: 'num', text: item.task_count }));

    // 操作：編集、無効化／有効化（削除ボタンは置かない）
    const editButton = createEl('button', { className: 'btn btn-small', text: '編集', attrs: { type: 'button' } });
    const isActive = Number(item.is_active) === 1;
    const toggleButton = createEl('button', {
      className: 'btn btn-small ' + (isActive ? 'btn-warning' : 'btn-secondary'),
      text: isActive ? '無効化' : '有効化',
      attrs: { type: 'button' },
    });
    row.appendChild(createEl('td', { className: 'ops' }, [editButton, toggleButton]));

    // 編集：この行を入力欄に切り替える
    editButton.addEventListener('click', function () {
      setMessage(errorBox, '');
      tbody.replaceChild(renderEditRow(item), row);
    });

    // 無効化／有効化：切り替えて、すべての分類パネルを更新する
    toggleButton.addEventListener('click', async function () {
      if (busy) {
        return;
      }
      setMessage(errorBox, '');
      busy = true;
      toggleButton.disabled = true;
      try {
        await apiPost('api/master_toggle.php', { type: type, id: item.id, is_active: isActive ? 0 : 1 });
        config.onChanged();
      } catch (error) {
        setMessage(errorBox, error.message);
      } finally {
        busy = false;
        toggleButton.disabled = false;
      }
    });
    return row;
  }

  // 1行を編集用に作る（名前と表示順を変えられる。カテゴリーの所属projectは変えない）
  function renderEditRow(item) {
    const row = createEl('tr', { className: 'editing-row' });
    if (isCategory) {
      row.appendChild(createEl('td', { text: item.project_name }));
    }
    const editName = createEl('input', {
      attrs: { type: 'text', maxlength: String(MASTER_NAME_MAX_LENGTH), 'aria-label': '名前' },
      props: { value: item.name },
    });
    const editSort = createEl('input', {
      className: 'master-sort',
      attrs: { type: 'number', step: '1', 'aria-label': '表示順' },
      props: { value: String(item.sort_order) },
    });
    row.appendChild(createEl('td', null, [editName]));
    row.appendChild(createEl('td', null, [editSort]));
    row.appendChild(createEl('td', { text: Number(item.is_active) === 1 ? '有効' : '無効' }));
    row.appendChild(createEl('td', { className: 'num', text: item.task_count }));

    const saveButton = createEl('button', { className: 'btn btn-small btn-primary', text: '保存', attrs: { type: 'button' } });
    const cancelButton = createEl('button', { className: 'btn btn-small', text: 'キャンセル', attrs: { type: 'button' } });
    row.appendChild(createEl('td', { className: 'ops' }, [saveButton, cancelButton]));

    // 保存：名前と表示順を更新して、すべての分類パネルを更新する
    async function save() {
      if (busy) {
        return;
      }
      setMessage(errorBox, '');
      const values = readNameAndSort(editName.value, editSort.value);
      if (!values) {
        return;
      }
      busy = true;
      saveButton.disabled = true;
      try {
        await apiPost('api/master_save.php', { type: type, id: item.id, name: values.name, sort_order: values.sortOrder });
        config.onChanged();
      } catch (error) {
        setMessage(errorBox, error.message);
      } finally {
        busy = false;
        saveButton.disabled = false;
      }
    }
    saveButton.addEventListener('click', save);

    // 入力欄でEnterを押したときも保存する
    function onKeydown(event) {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        save();
      }
    }
    editName.addEventListener('keydown', onKeydown);
    editSort.addEventListener('keydown', onKeydown);

    // キャンセル：表示用の行に戻す
    cancelButton.addEventListener('click', function () {
      setMessage(errorBox, '');
      tbody.replaceChild(renderRow(item), row);
    });

    // 開いたら名前の入力欄にカーソルを置く
    setTimeout(function () {
      editName.focus();
    }, 0);
    return row;
  }

  // 一覧を表示する
  function renderList(items) {
    clearChildren(tbody);
    if (items.length === 0) {
      const colCount = isCategory ? 6 : 5;
      tbody.appendChild(createEl('tr', null, [
        createEl('td', { className: 'empty-cell', text: 'まだ登録されていません', attrs: { colspan: String(colCount) } }),
      ]));
      return;
    }
    for (let i = 0; i < items.length; i++) {
      tbody.appendChild(renderRow(items[i]));
    }
  }

  // カテゴリーの追加フォームの、projectのプルダウンを作る（有効なprojectだけ）
  function renderProjectSelect(projects) {
    const previous = projectSelect.value;
    clearChildren(projectSelect);
    if (projects.length === 0) {
      projectSelect.appendChild(createOption('', '（有効なprojectがありません）', true));
      projectSelect.disabled = true;
      return;
    }
    projectSelect.disabled = false;
    for (let i = 0; i < projects.length; i++) {
      const project = projects[i];
      projectSelect.appendChild(createOption(project.id, project.name, String(project.id) === previous));
    }
  }

  // 一覧を取り直す
  async function reload() {
    try {
      if (isCategory) {
        // カテゴリーは、追加フォーム用に有効なprojectも取り直す
        const results = await Promise.all([
          apiGet('api/masters.php', { type: 'category' }),
          apiGet('api/masters.php', { type: 'project', active_only: 1 }),
        ]);
        renderProjectSelect(results[1]);
        renderList(results[0]);
      } else {
        renderList(await apiGet('api/masters.php', { type: type }));
      }
    } catch (error) {
      setMessage(errorBox, error.message);
    }
  }

  // エラー表示を消す
  function clearError() {
    setMessage(errorBox, '');
  }

  return { element: panel, reload: reload, clearError: clearError };
}
