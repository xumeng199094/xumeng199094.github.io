window.Views = window.Views || {};
/**
 * finance.js — 记账存钱板块
 * 功能：收入/支出记录、按月统计、本月结余
 */
Views.finance = (() => {
  async function render() {
    const el = document.getElementById('view-finance');
    const txs = await Store.getAll(Store.STORES.transactions);

    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthTxs = txs.filter(t => (t.date || t.createdAt || '').slice(0, 7) === ym);
    const income = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const expense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    const balance = income - expense;

    // 按分类汇总本月支出
    const byCat = {};
    monthTxs.filter(t => t.type === 'expense').forEach(t => {
      const c = t.category || '其他';
      byCat[c] = (byCat[c] || 0) + Number(t.amount || 0);
    });
    const catList = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(0,200,83,0.08),transparent)">
        <div class="card-title">本月概览</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px;text-align:center">
          <div><div style="font-size:11px;color:var(--text-dim)">收入</div><div style="font-size:18px;font-weight:700;color:var(--success)">+¥${income.toFixed(2)}</div></div>
          <div><div style="font-size:11px;color:var(--text-dim)">支出</div><div style="font-size:18px;font-weight:700;color:var(--danger)">-¥${expense.toFixed(2)}</div></div>
          <div><div style="font-size:11px;color:var(--text-dim)">结余</div><div style="font-size:18px;font-weight:700;color:${balance >= 0 ? 'var(--success)' : 'var(--danger)'}">¥${balance.toFixed(2)}</div></div>
        </div>
        ${catList.length > 0 ? `
          <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:10px">
            <div class="text-xs text-dim mb-8">本月支出分类 TOP ${catList.length}</div>
            ${catList.map(([cat, amt]) => `
              <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px">
                <span>${escapeHtml(cat)}</span>
                <span style="color:var(--danger)">-¥${amt.toFixed(2)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="card-title">全部流水 (${txs.length})</div>
        </div>
        ${txs.length === 0 ? '<div class="empty-state"><div class="empty-icon">💰</div><p>还没有记账</p><p class="text-xs text-dim mt-8">点击 + 记录第一笔</p></div>' : txs.slice(0, 60).map(t => `
          <div class="list-item">
            <div style="width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;background:${t.type === 'income' ? 'rgba(0,200,83,0.12)' : 'rgba(255,59,48,0.12)'};color:${t.type === 'income' ? 'var(--success)' : 'var(--danger)'};flex-shrink:0">
              ${t.type === 'income' ? '+' : '−'}
            </div>
            <div class="list-item-content">
              <div class="list-item-title">${escapeHtml(t.category || (t.type === 'income' ? '收入' : '支出'))}</div>
              ${t.note ? `<div class="list-item-desc">${escapeHtml(t.note)}</div>` : ''}
              <div class="list-item-meta">${formatDate(t.date || t.createdAt)}</div>
            </div>
            <div style="align-self:center;font-weight:600;color:${t.type === 'income' ? 'var(--success)' : 'var(--danger)'}">
              ${t.type === 'income' ? '+' : '−'}¥${Number(t.amount || 0).toFixed(2)}
            </div>
            <button class="btn btn-sm btn-ghost" onclick="Views.finance.remove('${t.id}')">🗑️</button>
          </div>
        `).join('')}
      </div>
    `;

    App.setFab('finance', () => add(), '💰');
  }

  function add() {
    const categories = ['餐饮', '交通', '购物', '娱乐', '居住', '医疗', '学习', '工资', '红包', '其他'];
    App.showGenericModal(`
      <div class="modal-header">
        <h2>记一笔</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>类型</label>
        <select id="txType">
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </select>
      </div>
      <div class="field">
        <label>金额</label>
        <input id="txAmount" type="number" step="0.01" placeholder="0.00" inputmode="decimal">
      </div>
      <div class="field">
        <label>分类</label>
        <select id="txCategory">
          ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>日期</label>
        <input id="txDate" type="date" value="${new Date().toISOString().slice(0, 10)}">
      </div>
      <div class="field">
        <label>备注（可选）</label>
        <input id="txNote" placeholder="简单描述">
      </div>
      <button class="btn btn-block" onclick="Views.finance.save()">💾 保存</button>
    `);
  }

  async function save() {
    const amount = parseFloat(document.getElementById('txAmount').value);
    if (!amount || amount <= 0) { Store.showToast('请输入金额'); return; }
    await Store.add(Store.STORES.transactions, {
      type: document.getElementById('txType').value,
      amount,
      category: document.getElementById('txCategory').value,
      date: new Date(document.getElementById('txDate').value).toISOString(),
      note: document.getElementById('txNote').value.trim()
    });
    App.closeGenericModal();
    Store.showToast('✅ 已记录');
    await render();
  }

  async function remove(id) {
    if (!confirm('删除这笔记录？')) return;
    await Store.remove(Store.STORES.transactions, id);
    Store.showToast('已删除');
    await render();
  }

  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth()+1}月${d.getDate()}日`; }

  return { render, add, save, remove };
})();