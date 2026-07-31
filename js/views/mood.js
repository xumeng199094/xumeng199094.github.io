window.Views = window.Views || {};
/**
 * mood.js — 心情板块
 * 功能：选择心情图标 + 一句话感受 + 30 天趋势折线
 */
Views.mood = (() => {
  const MOODS = [
    { emoji: '😄', label: '超开心', score: 5, color: '#ff5777' },
    { emoji: '😊', label: '开心',   score: 4, color: '#ffa600' },
    { emoji: '😐', label: '一般',   score: 3, color: '#94a3b8' },
    { emoji: '😔', label: '低落',   score: 2, color: '#6366f1' },
    { emoji: '😢', label: '难过',   score: 1, color: '#3b82f6' }
  ];

  async function render() {
    const el = document.getElementById('view-mood');
    const moods = await Store.getAll(Store.STORES.moods);

    // 今日是否已记录
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayEntry = moods.find(m => (m.date || '').slice(0, 10) === todayKey);

    // 近 30 天每日平均分（无数据视为 0）
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const day = moods.filter(m => (m.date || m.createdAt || '').slice(0, 10) === key);
      const avg = day.length ? (day.reduce((s, m) => s + (m.score || 0), 0) / day.length) : 0;
      days.push({ key, score: avg, label: `${d.getMonth() + 1}/${d.getDate()}` });
    }

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(255,36,66,0.08),transparent)">
        <div class="card-title">今天感觉怎么样？</div>
        ${todayEntry ? `
          <div style="text-align:center;padding:12px 0">
            <div style="font-size:48px">${todayEntry.emoji}</div>
            <div style="margin-top:6px;color:var(--text-muted)">${todayEntry.label}</div>
            ${todayEntry.note ? `<div style="margin-top:8px;color:var(--text-muted);font-size:13px">"${escapeHtml(todayEntry.note)}"</div>` : ''}
            <button class="btn btn-sm btn-secondary mt-12" onclick="Views.mood.remove('${todayEntry.id}')">🗑️ 清除今日记录</button>
          </div>
        ` : `
          <div style="display:flex;justify-content:space-between;margin:8px 0 12px">
            ${MOODS.map(m => `
              <button class="mood-pick" onclick="Views.mood.pickMood('${m.label}',${m.score},'${m.emoji}')">${m.emoji}</button>
            `).join('')}
          </div>
          <textarea id="moodNote" rows="2" placeholder="想说点什么（可选）" style="resize:none"></textarea>
          <button class="btn btn-block mt-8" onclick="Views.mood.save()">📝 记录今日心情</button>
        `}
      </div>

      <div class="card">
        <div class="card-title">近 30 天心情曲线</div>
        ${renderChart(days)}
        <div class="text-xs text-dim mt-8">点代表当天的平均心情分（1-5），分越高越开心</div>
      </div>

      <div class="card">
        <div class="card-title">历史记录 (${moods.length})</div>
        ${moods.length === 0 ? '<div class="text-xs text-dim" style="padding:12px 0;text-align:center">还没有记录</div>' : moods.slice(0, 30).map(m => `
          <div class="list-item">
            <div style="font-size:32px;width:44px;text-align:center;flex-shrink:0">${m.emoji}</div>
            <div class="list-item-content">
              <div class="list-item-title">${escapeHtml(m.label)}</div>
              ${m.note ? `<div class="list-item-desc">${escapeHtml(m.note)}</div>` : ''}
              <div class="list-item-meta">${formatDate(m.date || m.createdAt)}</div>
            </div>
            <button class="btn btn-sm btn-ghost" onclick="Views.mood.remove('${m.id}')">🗑️</button>
          </div>
        `).join('')}
      </div>
    `;

    App.setFab('mood', () => {
      document.getElementById('moodNote')?.focus();
    }, '📝');
  }

  function renderChart(days) {
    const W = 320, H = 110, P = 14;
    const max = 5, min = 0;
    const stepX = (W - P * 2) / (days.length - 1);
    const points = days.map((d, i) => {
      const x = P + i * stepX;
      const y = d.score > 0 ? H - P - (d.score - min) / (max - min) * (H - P * 2) : null;
      return { x, y, score: d.score, label: d.label };
    });
    const dots = points.map(p =>
      p.y !== null ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.5" fill="#ff5777"/>` : ''
    ).join('');
    // 折线（只连接有数据的点）
    const segments = [];
    let seg = [];
    points.forEach(p => {
      if (p.y !== null) seg.push(p);
      else { if (seg.length > 1) segments.push(seg); seg = []; }
    });
    if (seg.length > 1) segments.push(seg);
    const paths = segments.map(s => {
      const d = s.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      return `<path d="${d}" stroke="#ff5777" stroke-width="1.5" fill="none"/>`;
    }).join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="display:block">
        ${[1, 2, 3, 4, 5].map(v => {
          const y = H - P - (v - min) / (max - min) * (H - P * 2);
          return `<line x1="${P}" y1="${y.toFixed(1)}" x2="${W - P}" y2="${y.toFixed(1)}" stroke="#eee" stroke-width="0.5"/>`;
        }).join('')}
        ${paths}
        ${dots}
      </svg>
    `;
  }

  let _picked = null;
  function pickMood(label, score, emoji) {
    _picked = { label, score, emoji };
    Store.showToast(`已选：${emoji} ${label}`);
  }

  async function save() {
    if (!_picked) { Store.showToast('先点一个表情'); return; }
    const note = (document.getElementById('moodNote')?.value || '').trim();
    await Store.add(Store.STORES.moods, {
      emoji: _picked.emoji,
      label: _picked.label,
      score: _picked.score,
      note,
      date: new Date().toISOString()
    });
    _picked = null;
    Store.showToast('✅ 已记录');
    await render();
  }

  async function remove(id) {
    if (!confirm('删除这条心情记录？')) return;
    await Store.remove(Store.STORES.moods, id);
    Store.showToast('已删除');
    await render();
  }

  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth()+1}月${d.getDate()}日`; }

  return { render, pickMood, save, remove };
})();