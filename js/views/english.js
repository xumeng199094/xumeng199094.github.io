window.Views = window.Views || {};
/**
 * english.js — 英语学习板块
 * 功能：单词卡片（单词/释义/例句）+ 掌握度（学习中/认识/掌握）
 */
Views.english = (() => {
  async function render() {
    const el = document.getElementById('view-english');
    const words = await Store.getAll(Store.STORES.englishWords);

    const learning = words.filter(w => !w.mastery || w.mastery === 'learning').length;
    const known = words.filter(w => w.mastery === 'known').length;
    const mastered = words.filter(w => w.mastery === 'mastered').length;

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(33,150,243,0.08),transparent)">
        <div class="card-title">📚 我的单词库</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">
          <div style="text-align:center"><div style="font-size:22px;font-weight:700;color:var(--blue)">${learning}</div><div class="text-xs text-dim">学习中</div></div>
          <div style="text-align:center"><div style="font-size:22px;font-weight:700;color:var(--warning)">${known}</div><div class="text-xs text-dim">认识</div></div>
          <div style="text-align:center"><div style="font-size:22px;font-weight:700;color:var(--success)">${mastered}</div><div class="text-xs text-dim">掌握</div></div>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="card-title">单词列表 (${words.length})</div>
          <button class="btn btn-sm" onclick="Views.english.add()">➕ 添加</button>
        </div>
        ${words.length === 0 ? '<div class="empty-state"><div class="empty-icon">📚</div><p>还没有单词</p><p class="text-xs text-dim mt-8">点击 + 添加你的第一个单词</p></div>' : words.map(w => `
          <div class="list-item">
            <div class="list-item-content">
              <div class="list-item-title" style="font-size:18px;font-weight:600">${escapeHtml(w.word)} ${w.phonetic ? `<span style="color:var(--text-dim);font-size:12px">${escapeHtml(w.phonetic)}</span>` : ''}</div>
              <div class="list-item-desc">${escapeHtml(w.meaning || '')}</div>
              ${w.example ? `<div class="list-item-desc" style="font-style:italic;color:var(--text-muted);font-size:13px">${escapeHtml(w.example)}</div>` : ''}
              <div class="list-item-meta">
                <select onchange="Views.english.setMastery('${w.id}', this.value)" style="font-size:11px;padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--bg-input);color:var(--text)">
                  <option value="learning" ${w.mastery === 'learning' || !w.mastery ? 'selected' : ''}>学习中</option>
                  <option value="known" ${w.mastery === 'known' ? 'selected' : ''}>认识</option>
                  <option value="mastered" ${w.mastery === 'mastered' ? 'selected' : ''}>掌握</option>
                </select>
              </div>
            </div>
            <button class="btn btn-sm btn-ghost" onclick="Views.english.remove('${w.id}')">🗑️</button>
          </div>
        `).join('')}
      </div>
    `;

    App.setFab('english', () => add(), '➕');
  }

  function add() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>添加单词</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>单词</label>
        <input id="wordText" placeholder="如: abundant">
      </div>
      <div class="field">
        <label>音标（可选）</label>
        <input id="wordPhonetic" placeholder="如: /əˈbʌndənt/">
      </div>
      <div class="field">
        <label>释义</label>
        <input id="wordMeaning" placeholder="丰富的；充裕的">
      </div>
      <div class="field">
        <label>例句（可选）</label>
        <textarea id="wordExample" rows="2" placeholder="如: The region has abundant natural resources."></textarea>
      </div>
      <button class="btn btn-block" onclick="Views.english.save()">💾 保存</button>
    `);
  }

  async function save() {
    const word = document.getElementById('wordText').value.trim();
    if (!word) { Store.showToast('请输入单词'); return; }
    await Store.add(Store.STORES.englishWords, {
      word,
      phonetic: document.getElementById('wordPhonetic').value.trim(),
      meaning: document.getElementById('wordMeaning').value.trim(),
      example: document.getElementById('wordExample').value.trim(),
      mastery: 'learning'
    });
    App.closeGenericModal();
    Store.showToast('✅ 已添加');
    await render();
  }

  async function setMastery(id, level) {
    await Store.update(Store.STORES.englishWords, id, { mastery: level });
    Store.showToast('已更新');
    await render();
  }

  async function remove(id) {
    if (!confirm('删除这个单词？')) return;
    await Store.remove(Store.STORES.englishWords, id);
    Store.showToast('已删除');
    await render();
  }

  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  return { render, add, save, setMastery, remove };
})();