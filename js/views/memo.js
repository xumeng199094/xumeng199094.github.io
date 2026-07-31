window.Views = window.Views || {};
/**
 * memo.js — 备忘录板块
 * 记事 + 定时提醒（Web Notification + setTimeout）
 */
Views.memo = (() => {
  // 待触发的定时器
  const timers = {};

  async function render() {
    const el = document.getElementById('view-memo');
    const memos = await Store.getAll(Store.STORES.memos);

    const now = Date.now();
    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(236,72,153,0.1),transparent)">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:22px">📋</span>
          <div class="text-sm text-muted">记下来，到点提醒你。支持"X 小时后"、"明天"、"指定时间"。</div>
        </div>
      </div>

      ${memos.length === 0 ? `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <p>还没有备忘</p>
          <p class="text-xs text-dim mt-8">点击 + 添加备忘，可设置提醒</p>
        </div>
      ` : `
        <div class="card-title">📋 备忘列表 (${memos.length})</div>
        ${memos.map(m => {
          const isDone = m.done;
          const remindAt = m.remindAt ? new Date(m.remindAt).getTime() : 0;
          const isPending = remindAt > now && !isDone;
          const isOverdue = remindAt && remindAt <= now && !isDone && !m.reminded;
          return `
            <div class="list-item" style="${isDone ? 'opacity:0.5' : ''}">
              <div class="list-item-content">
                <div class="list-item-title" style="${isDone ? 'text-decoration:line-through' : ''}">${escapeHtml(m.title)}</div>
                ${m.content ? `<div class="list-item-desc">${escapeHtml(m.content)}</div>` : ''}
                <div class="list-item-meta">
                  ${formatDate(m.createdAt)}
                  ${m.remindAt ? `· ⏰ ${formatRemind(m.remindAt)}` : ''}
                  ${isPending ? '<span class="tag tag-warning">待提醒</span>' : ''}
                  ${isOverdue ? '<span class="tag tag-danger">已到时间</span>' : ''}
                  ${m.reminded ? '<span class="tag tag-success">已提醒</span>' : ''}
                  ${isDone ? '<span class="tag tag-success">已完成</span>' : ''}
                </div>
              </div>
              <div class="list-item-actions">
                ${!isDone ? `<button class="btn btn-sm btn-ghost" onclick="Views.memo.toggleDone('${m.id}')" title="完成">✅</button>` : `<button class="btn btn-sm btn-ghost" onclick="Views.memo.toggleDone('${m.id}')" title="撤销">↩️</button>`}
                <button class="btn btn-sm btn-ghost" onclick="Views.memo.edit('${m.id}')" title="编辑">✏️</button>
                <button class="btn btn-sm btn-ghost" onclick="Views.memo.remove('${m.id}')" title="删除">🗑️</button>
              </div>
            </div>
          `;
        }).join('')}
      `}
    `;

    App.setFab('memo', () => showEditor(), '+');

    // 重新调度所有未触发的提醒
    await scheduleAllReminders();
  }

  function showEditor(id = null) {
    const isEdit = !!id;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>${isEdit ? '编辑备忘' : '新增备忘'}</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>标题</label>
        <input id="memoTitle" placeholder="如 明天带书去学校">
      </div>
      <div class="field">
        <label>内容（可选）</label>
        <textarea id="memoContent" rows="2" placeholder="详细说明..."></textarea>
      </div>
      <div class="field">
        <label>提醒</label>
        <select id="memoRemindType" onchange="Views.memo.onRemindTypeChange()">
          <option value="none">不提醒</option>
          <option value="30min">30 分钟后</option>
          <option value="1h">1 小时后</option>
          <option value="3h">3 小时后</option>
          <option value="tomorrow">明天此时</option>
          <option value="custom">指定时间</option>
        </select>
      </div>
      <div class="field hidden" id="customTimeField">
        <label>提醒时间</label>
        <input id="memoCustomTime" type="datetime-local">
      </div>
      <button class="btn btn-block" onclick="Views.memo.save('${id || ''}')">💾 保存</button>
    `);
    if (isEdit) loadForEdit(id);
  }

  function onRemindTypeChange() {
    const type = document.getElementById('memoRemindType').value;
    document.getElementById('customTimeField').classList.toggle('hidden', type !== 'custom');
  }

  async function loadForEdit(id) {
    const m = await Store.getById(Store.STORES.memos, id);
    if (!m) return;
    document.getElementById('memoTitle').value = m.title || '';
    document.getElementById('memoContent').value = m.content || '';
    if (m.remindAt) {
      document.getElementById('memoRemindType').value = 'custom';
      document.getElementById('customTimeField').classList.remove('hidden');
      const d = new Date(m.remindAt);
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      document.getElementById('memoCustomTime').value = local;
    }
  }

  async function save(id) {
    const title = document.getElementById('memoTitle').value.trim();
    if (!title) { Store.showToast('请输入标题'); return; }
    const content = document.getElementById('memoContent').value.trim();
    const remindType = document.getElementById('memoRemindType').value;

    let remindAt = null;
    const now = new Date();
    if (remindType === '30min') remindAt = new Date(now.getTime() + 30 * 60000).toISOString();
    else if (remindType === '1h') remindAt = new Date(now.getTime() + 60 * 60000).toISOString();
    else if (remindType === '3h') remindAt = new Date(now.getTime() + 3 * 3600000).toISOString();
    else if (remindType === 'tomorrow') {
      const t = new Date(now);
      t.setDate(t.getDate() + 1);
      remindAt = t.toISOString();
    } else if (remindType === 'custom') {
      const v = document.getElementById('memoCustomTime').value;
      if (v) remindAt = new Date(v).toISOString();
    }

    const data = { title, content, remindAt, reminded: false };
    if (id) {
      await Store.update(Store.STORES.memos, id, data);
      Store.showToast('✅ 已更新');
    } else {
      await Store.add(Store.STORES.memos, data);
      Store.showToast('✅ 已添加');
    }
    App.closeGenericModal();
    await render();
  }

  async function edit(id) { showEditor(id); }

  async function remove(id) {
    if (!confirm('删除这条备忘？')) return;
    if (timers[id]) { clearTimeout(timers[id]); delete timers[id]; }
    await Store.remove(Store.STORES.memos, id);
    Store.showToast('已删除');
    await render();
  }

  async function toggleDone(id) {
    const m = await Store.getById(Store.STORES.memos, id);
    if (!m) return;
    await Store.update(Store.STORES.memos, id, { done: !m.done });
    await render();
  }

  /** 调度所有未触发的提醒 */
  async function scheduleAllReminders() {
    const memos = await Store.getAll(Store.STORES.memos);
    const now = Date.now();

    // 请求通知权限
    const hasPermission = await App.ensureNotificationPermission();

    for (const m of memos) {
      if (m.done || m.reminded || !m.remindAt) continue;
      if (timers[m.id]) continue;  // 已调度

      const remindTime = new Date(m.remindAt).getTime();
      const delay = remindTime - now;

      if (delay <= 0) {
        // 已过期，立即提醒
        triggerReminder(m, hasPermission);
      } else if (delay < 86400000 * 2) {
        // 2 天内的用 setTimeout 调度（页面打开时有效）
        timers[m.id] = setTimeout(() => triggerReminder(m, hasPermission), delay);
      }
      // 超过 2 天的，等下次打开应用时再调度
    }
  }

  async function triggerReminder(memo, hasPermission) {
    // 标记已提醒
    await Store.update(Store.STORES.memos, memo.id, { reminded: true });
    delete timers[memo.id];

    // 弹通知
    if (hasPermission && 'Notification' in window) {
      try {
        new Notification('📋 备忘提醒', {
          body: memo.title + (memo.content ? '\n' + memo.content : ''),
          icon: 'assets/icons/icon-192.svg',
          tag: memo.id
        });
      } catch (e) { console.warn('通知失败', e); }
    }

    // 页面内 Toast
    Store.showToast('⏰ 提醒：' + memo.title, 5000);
  }

  function emptyState(icon, title, desc) {
    return `<div class="empty-state"><div class="empty-icon">${icon}</div><p>${title}</p><p class="text-xs text-dim mt-8">${desc}</p></div>`;
  }
  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; }
  function formatRemind(iso) { const d = new Date(iso); return `${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; }

  return { render, showEditor, edit, save, remove, toggleDone, onRemindTypeChange };
})();
