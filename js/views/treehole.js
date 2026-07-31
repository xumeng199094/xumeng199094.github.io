window.Views = window.Views || {};
/**
 * treehole.js — 树洞板块
 * 私密倾诉空间
 */
Views.treehole = (() => {

  async function render() {
    const el = document.getElementById('view-treehole');
    const entries = await Store.getAll(Store.STORES.treehole);

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(168,85,247,0.1),transparent);border-color:rgba(168,85,247,0.3)">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:24px">🌳</span>
          <div class="text-sm text-muted">这里只有你自己。想说什么就说，没人会看见。</div>
        </div>
      </div>

      ${entries.length === 0 ? emptyState('🌳', '树洞空空的', '点击 + 倾诉你的第一句话') : `
        <div class="card-title">📝 我的倾诉 (${entries.length})</div>
        ${entries.map(e => `
          <div class="list-item">
            <div class="list-item-content">
              <div style="font-size:20px;margin-bottom:6px">${e.mood || ''}</div>
              <div style="white-space:pre-wrap;line-height:1.6">${escapeHtml(e.content)}</div>
              <div class="list-item-meta">${formatDate(e.createdAt)}</div>
            </div>
            <div class="list-item-actions">
              <button class="btn btn-sm btn-ghost" onclick="Views.treehole.remove('${e.id}')">🗑️</button>
            </div>
          </div>
        `).join('')}
      `}
    `;

    App.setFab('treehole', () => showEditor(), '+');
  }

  function showEditor() {
    const moods = ['😊', '😢', '😤', '😴', '🥺', '💪', '🤔', '🔥'];
    App.showGenericModal(`
      <div class="modal-header">
        <h2>🌳 跟树洞说说话</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>心情</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${moods.map(m => `<button class="btn btn-secondary btn-sm" onclick="document.getElementById('thMood').value='${m}'" style="font-size:20px">${m}</button>`).join('')}
        </div>
        <input id="thMood" type="hidden">
      </div>
      <div class="field">
        <label>想说的</label>
        <textarea id="thContent" rows="6" placeholder="今天发生了什么？心情怎么样？想说就说..." autofocus></textarea>
      </div>
      <button class="btn btn-block" onclick="Views.treehole.save()">💾 存进树洞</button>
    `);
  }

  async function save() {
    const content = document.getElementById('thContent').value.trim();
    if (!content) { Store.showToast('说点什么吧'); return; }
    const mood = document.getElementById('thMood').value;
    await Store.add(Store.STORES.treehole, { content, mood });
    Store.showToast('🌳 已存进树洞');
    App.closeGenericModal();
    await render();
  }

  async function remove(id) {
    if (!confirm('从树洞中删除？')) return;
    await Store.remove(Store.STORES.treehole, id);
    Store.showToast('已删除');
    await render();
  }

  function emptyState(icon, title, desc) {
    return `<div class="empty-state"><div class="empty-icon">${icon}</div><p>${title}</p><p class="text-xs text-dim mt-8">${desc}</p></div>`;
  }
  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; }

  return { render, save, remove };
})();
