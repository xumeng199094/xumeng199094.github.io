window.Views = window.Views || {};
/**
 * home.js — 首页：板块总览 + 数据概览
 */
Views.home = (() => {
  const boards = [
    { id: 'mood',    icon: '💗', title: '心情',     desc: '记录 · 30 天趋势',          store: 'moods' },
    { id: 'english', icon: '🌐', title: '英语学习', desc: '单词卡 · 掌握度',            store: 'englishWords' },
    { id: 'finance', icon: '💰', title: '记账存钱', desc: '收入 · 支出 · 月结余',       store: 'transactions' },
    { id: 'book',    icon: '📚', title: '读书',     desc: '书单 · 进度 · 笔记',         store: 'books' },
    { id: 'fitness', icon: '🏃', title: '减肥助手', desc: '记录 · 趋势 · AI建议',       store: 'weightLogs' },
    { id: 'pet',     icon: '🐣', title: '小精灵养成', desc: '完成任务喂食 · 培养孩子',  store: 'pets' },
    { id: 'saving',  icon: '💼', title: '存钱计划', desc: '多个目标 · 进度罐',          store: 'savingsGoals' },
    { id: 'media',   icon: '✍️', title: '自媒体干货', desc: '选题库 · 框架库 · AI写文案', store: 'topics' },
    { id: 'memo',    icon: '📋', title: '备忘录',   desc: '记事 · 定时提醒',            store: 'memos' },
    { id: 'treehole',icon: '🌳', title: '树洞',     desc: '私密倾诉空间',               store: 'treehole' }
  ];

  async function render() {
    const el = document.getElementById('view-home');

    // 统计各板块数据量
    const counts = {};
    await Promise.all(boards.map(async b => {
      const arr = await Store.getAll(Store.STORES[b.store]);
      counts[b.id] = arr.length;
    }));

    const aiReady = AI.isReady();

    el.innerHTML = `
      ${!aiReady ? `
        <div class="card" style="border-color:var(--warning);background:linear-gradient(135deg,rgba(245,158,11,0.1),transparent)">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:22px">⚠️</span>
            <div style="flex:1">
              <div style="font-weight:600">AI 未配置</div>
              <div class="text-sm text-muted">配置后可使用：AI 写文案 / 爆款分析 / 减肥建议</div>
            </div>
            <button class="btn btn-sm" onclick="App.openSettings()">去配置</button>
          </div>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-title">📊 工作台概览</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px">
          <div style="background:var(--bg-input);padding:10px 6px;border-radius:10px;text-align:center">
            <div style="font-size:20px;font-weight:700;color:var(--primary-light)">${(counts.media || 0)}</div>
            <div class="text-xs text-muted">自媒体</div>
          </div>
          <div style="background:var(--bg-input);padding:10px 6px;border-radius:10px;text-align:center">
            <div style="font-size:20px;font-weight:700;color:var(--success)">${(counts.fitness || 0)}</div>
            <div class="text-xs text-muted">减肥</div>
          </div>
          <div style="background:var(--bg-input);padding:10px 6px;border-radius:10px;text-align:center">
            <div style="font-size:20px;font-weight:700;color:var(--blue)">${(counts.book || 0)}</div>
            <div class="text-xs text-muted">读书</div>
          </div>
          <div style="background:var(--bg-input);padding:10px 6px;border-radius:10px;text-align:center">
            <div style="font-size:20px;font-weight:700;color:var(--pink)">${(counts.finance || 0)}</div>
            <div class="text-xs text-muted">记账</div>
          </div>
        </div>
      </div>

      <div class="card-title" style="margin-top:8px">🗂️ 所有板块</div>
      ${boards.map(b => `
        <div class="list-item" onclick="App.switchView('${b.id}')" style="cursor:pointer">
          <div style="font-size:28px;width:44px;text-align:center;flex-shrink:0">${b.icon}</div>
          <div class="list-item-content">
            <div class="list-item-title">${b.title}</div>
            <div class="list-item-desc">${b.desc}</div>
            <div class="list-item-meta">${counts[b.id] || 0} 条</div>
          </div>
          <div style="color:var(--text-dim);font-size:18px;align-self:center">›</div>
        </div>
      `).join('')}

      <div class="card mt-12">
        <div class="card-title">💡 快捷操作</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn btn-secondary btn-sm" onclick="App.exportData()">📤 备份数据</button>
          <button class="btn btn-secondary btn-sm" onclick="App.openSettings()">⚙️ 设置</button>
        </div>
      </div>
    `;
  }

  return { render };
})();
