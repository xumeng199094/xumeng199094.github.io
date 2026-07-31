window.Views = window.Views || {};
/**
 * saving.js — 存钱计划板块
 * 功能：创建多个存钱目标（带目标金额、已存金额、进度条、达成时间）
 */
Views.saving = (() => {
  async function render() {
    const el = document.getElementById('view-saving');
    const goals = await Store.getAll(Store.STORES.savingsGoals);

    const totalTarget = goals.reduce((s, g) => s + Number(g.target || 0), 0);
    const totalSaved = goals.reduce((s, g) => s + Number(g.saved || 0), 0);
    const overall = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(0,188,212,0.08),transparent)">
        <div class="card-title">总览</div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px">
          <div style="font-size:13px;color:var(--text-muted)">已存 / 目标</div>
          <div style="font-size:13px;font-weight:600">¥${totalSaved.toFixed(2)} / ¥${totalTarget.toFixed(2)}</div>
        </div>
        <div class="progress mt-8" style="height:10px;background:var(--bg-input);border-radius:99px;overflow:hidden">
          <div style="height:100%;width:${Math.min(100, overall)}%;background:linear-gradient(90deg,#00bcd4,#26c6da);transition:width .3s"></div>
        </div>
        <div style="text-align:right;font-size:12px;color:var(--text-dim);margin-top:4px">${overall}%</div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="card-title">存钱罐 (${goals.length})</div>
          <button class="btn btn-sm" onclick="Views.saving.add()">➕ 新建</button>
        </div>
        ${goals.length === 0 ? '<div class="empty-state"><div class="empty-icon">💼</div><p>还没有目标</p><p class="text-xs text-dim mt-8">如：换手机、买相机、旅行基金</p></div>' : goals.map(g => {
          const saved = Number(g.saved || 0);
          const target = Number(g.target || 1);
          const pct = Math.min(100, Math.round((saved / target) * 100));
          const done = saved >= target;
          return `
            <div class="list-item" style="cursor:pointer" onclick="Views.saving.deposit('${g.id}')">
              <div style="width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:24px;background:${done ? 'rgba(0,200,83,0.15)' : 'rgba(0,188,212,0.12)'};flex-shrink:0">
                ${done ? '🎉' : '💰'}
              </div>
              <div class="list-item-content">
                <div class="list-item-title">${escapeHtml(g.name)}</div>
                <div class="list-item-desc">¥${saved.toFixed(2)} / ¥${target.toFixed(2)}</div>
                <div class="progress" style="height:6px;background:var(--bg-input);border-radius:99px;overflow:hidden;margin-top:4px">
                  <div style="height:100%;width:${pct}%;background:${done ? 'var(--success)' : 'linear-gradient(90deg,#00bcd4,#26c6da)'};transition:width .3s"></div>
                </div>
                <div class="list-item-meta">${pct}% ${g.deadline ? `· 截止 ${formatDate(g.deadline)}` : ''}</div>
              </div>
              <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();Views.saving.edit('${g.id}')">✏️</button>
              <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();Views.saving.remove('${g.id}')">🗑️</button>
            </div>
          `;
        }).join('')}
      </div>
    `;

    App.setFab('saving', () => add(), '➕');
  }

  function add() { showEditor(null); }
  function edit(id) { showEditor(id); }

  async function showEditor(id) {
    const isEdit = !!id;
    let g = { name: '', target: '', saved: '', deadline: '', note: '' };
    if (isEdit) {
      g = await Store.getById(Store.STORES.savingsGoals, id) || g;
    }
    App.showGenericModal(`
      <div class="modal-header">
        <h2>${isEdit ? '编辑存钱目标' : '新建存钱目标'}</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>目标名称</label>
        <input id="gName" placeholder="如：换新手机" value="${escapeHtml(g.name)}">
      </div>
      <div class="field">
        <label>目标金额 (¥)</label>
        <input id="gTarget" type="number" step="0.01" placeholder="6000" value="${g.target || ''}">
      </div>
      <div class="field">
        <label>已存金额 (¥)</label>
        <input id="gSaved" type="number" step="0.01" placeholder="0" value="${g.saved || 0}">
      </div>
      <div class="field">
        <label>截止日期（可选）</label>
        <input id="gDeadline" type="date" value="${g.deadline ? g.deadline.slice(0, 10) : ''}">
      </div>
      <div class="field">
        <label>备注（可选）</label>
        <textarea id="gNote" rows="2" placeholder="为什么想存？给自己动力">${escapeHtml(g.note || '')}</textarea>
      </div>
      <button class="btn btn-block" onclick="Views.saving.save('${id || ''}')">💾 保存</button>
    `);
  }

  async function save(id) {
    const name = document.getElementById('gName').value.trim();
    const target = parseFloat(document.getElementById('gTarget').value);
    if (!name) { Store.showToast('请输入名称'); return; }
    if (!target || target <= 0) { Store.showToast('请输入目标金额'); return; }
    const saved = parseFloat(document.getElementById('gSaved').value) || 0;
    const deadline = document.getElementById('gDeadline').value;
    const note = document.getElementById('gNote').value.trim();
    const data = {
      name, target, saved,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      note
    };
    if (id) {
      await Store.update(Store.STORES.savingsGoals, id, data);
      Store.showToast('✅ 已更新');
    } else {
      await Store.add(Store.STORES.savingsGoals, data);
      Store.showToast('✅ 已创建');
    }
    App.closeGenericModal();
    await render();
  }

  /** 一键存入金额 */
  async function deposit(id) {
    const g = await Store.getById(Store.STORES.savingsGoals, id);
    if (!g) return;
    const input = prompt(`给"${g.name}"存入多少元？`, '100');
    if (input === null) return;
    const v = parseFloat(input);
    if (!v || v <= 0) { Store.showToast('金额无效'); return; }
    const saved = Number(g.saved || 0) + v;
    await Store.update(Store.STORES.savingsGoals, id, { saved });
    if (saved >= Number(g.target || 0)) {
      Store.showToast('🎉 达成目标！');
    } else {
      Store.showToast(`已存入 ¥${v.toFixed(2)}`);
    }
    await render();
  }

  async function remove(id) {
    if (!confirm('删除这个存钱目标？')) return;
    await Store.remove(Store.STORES.savingsGoals, id);
    Store.showToast('已删除');
    await render();
  }

  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`; }

  return { render, add, edit, save, deposit, remove };
})();