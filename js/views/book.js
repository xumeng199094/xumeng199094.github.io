window.Views = window.Views || {};
/**
 * book.js — 读书板块
 * 书单 + 进度 + 笔记
 */
Views.book = (() => {

  async function render() {
    const el = document.getElementById('view-book');
    const books = await Store.getAll(Store.STORES.books);

    const reading = books.filter(b => b.status === 'reading');
    const finished = books.filter(b => b.status === 'done');
    const planned = books.filter(b => b.status === 'planned');

    el.innerHTML = `
      <div class="card">
        <div class="card-title">📊 读书概览</div>
        <div style="display:flex;justify-content:space-around;text-align:center">
          <div><div style="font-size:22px;font-weight:700;color:var(--warning)">${reading.length}</div><div class="text-xs text-muted">在读</div></div>
          <div><div style="font-size:22px;font-weight:700;color:var(--success)">${finished.length}</div><div class="text-xs text-muted">已读</div></div>
          <div><div style="font-size:22px;font-weight:700;color:var(--text-muted)">${planned.length}</div><div class="text-xs text-muted">想读</div></div>
        </div>
      </div>

      ${reading.length > 0 ? `<div class="card-title">📖 在读</div>` : ''}
      ${reading.map(b => bookCard(b)).join('')}

      ${finished.length > 0 ? `<div class="card-title mt-12">✅ 已读</div>` : ''}
      ${finished.map(b => bookCard(b)).join('')}

      ${planned.length > 0 ? `<div class="card-title mt-12">📌 想读</div>` : ''}
      ${planned.map(b => bookCard(b)).join('')}

      ${books.length === 0 ? emptyState('📚', '还没有图书', '点击右下角 + 添加你想读的书') : ''}
    `;

    App.setFab('book', () => showEditor(), '+');
  }

  function bookCard(b) {
    const progress = b.total ? Math.round((b.current || 0) / b.total * 100) : 0;
    return `
      <div class="list-item">
        <div class="list-item-content">
          <div class="list-item-title">${escapeHtml(b.title)}</div>
          ${b.author ? `<div class="list-item-desc">${escapeHtml(b.author)}</div>` : ''}
          ${b.status === 'reading' && b.total ? `
            <div class="mt-8">
              <div class="progress"><div class="progress-bar" style="width:${progress}%"></div></div>
              <div class="text-xs text-muted mt-8">${b.current || 0}/${b.total}页 · ${progress}%</div>
            </div>
          ` : ''}
          <div class="list-item-meta">
            <span class="tag ${b.status === 'done' ? 'tag-success' : b.status === 'reading' ? 'tag-warning' : 'tag-primary'}">
              ${b.status === 'done' ? '已读' : b.status === 'reading' ? '在读' : '想读'}
            </span>
            ${formatDate(b.createdAt)}
          </div>
        </div>
        <div class="list-item-actions">
          <button class="btn btn-sm btn-ghost" onclick="Views.book.viewDetail('${b.id}')" title="详情">👁️</button>
          <button class="btn btn-sm btn-ghost" onclick="Views.book.edit('${b.id}')" title="编辑">✏️</button>
          <button class="btn btn-sm btn-ghost" onclick="Views.book.remove('${b.id}')" title="删除">🗑️</button>
        </div>
      </div>
    `;
  }

  function showEditor(id = null) {
    const isEdit = !!id;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>${isEdit ? '编辑图书' : '添加图书'}</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field"><label>书名</label><input id="bkTitle" placeholder="如 原子习惯"></div>
      <div class="field"><label>作者（可选）</label><input id="bkAuthor" placeholder="如 James Clear"></div>
      <div class="field"><label>状态</label>
        <select id="bkStatus">
          <option value="planned">想读</option>
          <option value="reading">在读</option>
          <option value="done">已读</option>
        </select>
      </div>
      <div class="field"><label>当前页码</label><input id="bkCurrent" type="number" placeholder="如 50"></div>
      <div class="field"><label>总页数</label><input id="bkTotal" type="number" placeholder="如 300"></div>
      <div class="field"><label>笔记（可选）</label><textarea id="bkNote" rows="3" placeholder="读后感、金句..."></textarea></div>
      <button class="btn btn-block" onclick="Views.book.save('${id || ''}')">💾 保存</button>
    `);
    if (isEdit) loadForEdit(id);
  }

  async function loadForEdit(id) {
    const b = await Store.getById(Store.STORES.books, id);
    if (!b) return;
    document.getElementById('bkTitle').value = b.title || '';
    document.getElementById('bkAuthor').value = b.author || '';
    document.getElementById('bkStatus').value = b.status || 'planned';
    document.getElementById('bkCurrent').value = b.current || '';
    document.getElementById('bkTotal').value = b.total || '';
    document.getElementById('bkNote').value = b.note || '';
  }

  async function save(id) {
    const title = document.getElementById('bkTitle').value.trim();
    if (!title) { Store.showToast('请输入书名'); return; }
    const data = {
      title,
      author: document.getElementById('bkAuthor').value.trim(),
      status: document.getElementById('bkStatus').value,
      current: parseInt(document.getElementById('bkCurrent').value) || 0,
      total: parseInt(document.getElementById('bkTotal').value) || 0,
      note: document.getElementById('bkNote').value.trim()
    };
    if (id) { await Store.update(Store.STORES.books, id, data); Store.showToast('✅ 已更新'); }
    else { await Store.add(Store.STORES.books, data); Store.showToast('✅ 已添加'); }
    App.closeGenericModal();
    await render();
  }

  async function edit(id) { showEditor(id); }

  async function remove(id) {
    if (!confirm('删除这本书？')) return;
    await Store.remove(Store.STORES.books, id);
    Store.showToast('已删除');
    await render();
  }

  async function viewDetail(id) {
    const b = await Store.getById(Store.STORES.books, id);
    if (!b) return;
    const progress = b.total ? Math.round((b.current || 0) / b.total * 100) : 0;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>📖 详情</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="card">
        <div class="list-item-title" style="font-size:17px">${escapeHtml(b.title)}</div>
        ${b.author ? `<div class="text-muted mb-8">${escapeHtml(b.author)}</div>` : ''}
        <div class="mb-8"><span class="tag ${b.status === 'done' ? 'tag-success' : b.status === 'reading' ? 'tag-warning' : 'tag-primary'}">${b.status === 'done' ? '已读' : b.status === 'reading' ? '在读' : '想读'}</span></div>
        ${b.total ? `<div class="progress mb-8"><div class="progress-bar" style="width:${progress}%"></div></div><div class="text-xs text-muted mb-8">${b.current || 0}/${b.total}页 · ${progress}%</div>` : ''}
        ${b.note ? `<div style="white-space:pre-wrap;line-height:1.6;margin-top:10px">${escapeHtml(b.note)}</div>` : ''}
        <button class="btn btn-sm btn-block mt-12" onclick="App.closeGenericModal();Views.book.edit('${id}')">✏️ 编辑</button>
      </div>
    `);
  }

  function emptyState(icon, title, desc) {
    return `<div class="empty-state"><div class="empty-icon">${icon}</div><p>${title}</p><p class="text-xs text-dim mt-8">${desc}</p></div>`;
  }
  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth()+1}月${d.getDate()}日`; }

  return { render, showEditor: edit, edit, save, remove, viewDetail };
})();
