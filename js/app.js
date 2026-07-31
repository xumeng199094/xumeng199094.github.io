/**
 * app.js — 主应用控制器
 * 小红书风格：左侧侧边栏 + 右侧内容 + 粉色 FAB
 */

const App = (() => {
  // 9 大板块（按截图顺序）
  const BOARDS = [
    { id: 'home',     icon: '🏠', title: '每日计划',   subtitle: '发现你的今日灵感', color: 'bg-pink' },
    { id: 'mood',     icon: '💗', title: '心情',       subtitle: '记录当下心情',     color: 'bg-red' },
    { id: 'english',  icon: '🌐', title: '英语学习',   subtitle: '每日积累',         color: 'bg-blue' },
    { id: 'finance',  icon: '💰', title: '记账存钱',   subtitle: '管好每一分',       color: 'bg-green' },
    { id: 'book',     icon: '📖', title: '读书记录',   subtitle: '阅读的足迹',       color: 'bg-yellow' },
    { id: 'fitness',  icon: '🏃', title: '运动锻炼',   subtitle: '健康每一天',       color: 'bg-orange' },
    { id: 'pet',      icon: '🐣', title: '亲子启蒙',   subtitle: '和小精灵一起成长', color: 'bg-purple' },
    { id: 'saving',   icon: '💼', title: '存钱计划',   subtitle: '目标一点一点达成', color: 'bg-teal' },
    { id: 'media',    icon: '✍️', title: '自媒体干货', subtitle: '选题 · 框架 · AI',  color: 'bg-cyan' },
    { id: 'memo',     icon: '📋', title: '备忘录',     subtitle: '记录与提醒',       color: 'bg-pink' },
    { id: 'treehole', icon: '🌳', title: '树洞',       subtitle: '私密倾诉空间',     color: 'bg-blue' }
  ];

  // 侧边栏只显示文字（不显示 emoji 图标）
  function renderSidebar() {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = BOARDS.map(b => `
      <button class="nav-item" data-view="${b.id}" onclick="App.switchView('${b.id}')">
        <span class="nav-text">${b.title}</span>
      </button>
    `).join('');
  }

  let currentView = 'home';
  let deferredPrompt = null;
  const fabHandlers = {};

  /** 初始化 */
  async function init() {
    await Store.openDB();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW 注册失败:', err));
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });

    // 渲染侧边栏
    renderSidebar();

    // 默认首页（显示所有板块）
    await switchView('home');

    // ESC 关闭模态
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
      }
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('active');
      });
    });
  }

  /** 切换视图 */
  async function switchView(viewName) {
    currentView = viewName;

    // 高亮侧边栏
    document.querySelectorAll('.nav-item').forEach(t => {
      t.classList.toggle('active', t.dataset.view === viewName);
    });

    // 渲染内容
    const content = document.getElementById('content');
    const board = BOARDS.find(b => b.id === viewName);
    const today = new Date();
    const dateStr = `${today.getMonth()+1}月${today.getDate()}日`;

    if (viewName === 'home') {
      // 首页：展示所有板块概览
      content.innerHTML = `
        <div class="content-header">
          <h1>${dateStr} 今日计划</h1>
          <div class="subtitle">点击左侧类目查看详情</div>
        </div>
        <div id="view-home"></div>
      `;
      if (Views.home && typeof Views.home.render === 'function') {
        await Views.home.render();
      } else {
        await renderHomeGrid();
      }
    } else if (board && Views[viewName] && typeof Views[viewName].render === 'function') {
      content.innerHTML = `
        <div class="content-header">
          <h1>${board.title}</h1>
          <div class="subtitle">${board.subtitle}</div>
        </div>
        <div id="view-${viewName}"></div>
      `;
      await Views[viewName].render();
    } else {
      // 还没实现的板块
      content.innerHTML = `
        <div class="content-header">
          <h1>${board ? board.title : viewName}</h1>
          <div class="subtitle">${board ? board.subtitle : ''}</div>
        </div>
        <div class="empty-state">
          <div class="empty-icon">${board ? board.icon : '📦'}</div>
          <p>${board ? board.title : viewName} 板块正在搭建中</p>
          <p class="text-xs text-dim mt-8">敬请期待</p>
        </div>
      `;
    }

    // 控制 FAB
    const fab = document.getElementById('fab');
    const handler = fabHandlers[viewName];
    if (handler) {
      fab.classList.remove('hidden');
    } else {
      fab.classList.add('hidden');
    }
  }

  /** 首页：显示今日概览（简洁列表，不是渐变卡片） */
  async function renderHomeGrid() {
    const content = document.getElementById('content');

    const counts = {};
    counts.mood = (await Store.getAll(Store.STORES.moods)).length;
    counts.english = (await Store.getAll(Store.STORES.englishWords)).length;
    counts.finance = (await Store.getAll(Store.STORES.transactions)).length;
    counts.book = (await Store.getAll(Store.STORES.books)).length;
    counts.pet = (await Store.getAll(Store.STORES.pets)).length;
    counts.fitness = (await Store.getAll(Store.STORES.weightLogs)).length;
    counts.saving = (await Store.getAll(Store.STORES.savingsGoals)).length;
    counts.media = (await Store.getAll(Store.STORES.topics)).length;
    counts.memo = (await Store.getAll(Store.STORES.memos)).length;
    counts.treehole = (await Store.getAll(Store.STORES.treehole)).length;

    const today = new Date();
    const dateStr = `${today.getMonth()+1}月${today.getDate()}日`;

    content.innerHTML = `
      <div class="content-header">
        <h1>${dateStr} 今日计划</h1>
        <div class="subtitle">点击左侧类目查看详情</div>
      </div>

      <div class="board-grid">
        ${BOARDS.filter(b => b.id !== 'home').map(b => `
          <div class="board-card" onclick="App.switchView('${b.id}')">
            <div class="card-image ${b.color}">${b.icon}</div>
            <div class="card-body">
              <div class="card-title">${b.title}</div>
              <div class="card-desc">${b.subtitle}${counts[b.id] ? ` · ${counts[b.id]} 条` : ''}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /** 注册 FAB 处理器 */
  function setFab(view, handler) {
    fabHandlers[view] = handler;
  }

  function onFab() {
    const h = fabHandlers[currentView];
    if (h) h();
  }

  /* ===== 设置 ===== */
  function openSettings() {
    loadAIConfig();
    Store.openModal('modal-settings');
  }

  function switchSettingsTab(tab, btn) {
    document.querySelectorAll('#modal-settings .segment-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    ['ai', 'data', 'about'].forEach(t => {
      document.getElementById(`settings-${t}`).classList.toggle('hidden', t !== tab);
    });
  }

  const PRESETS = {
    zhipu: { baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    deepseek: { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    moonshot: { baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-turbo' },
    openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' }
  };

  function applyPreset() {
    const provider = document.getElementById('aiProvider').value;
    if (PRESETS[provider]) {
      document.getElementById('aiBaseUrl').value = PRESETS[provider].baseUrl;
      document.getElementById('aiModel').value = PRESETS[provider].model;
    }
  }

  function loadAIConfig() {
    const c = AI.config();
    document.getElementById('aiBaseUrl').value = c.baseUrl || '';
    document.getElementById('aiModel').value = c.model || '';
    document.getElementById('aiKey').value = c.apiKey || '';
    const found = Object.entries(PRESETS).find(([_, v]) => v.baseUrl === c.baseUrl);
    document.getElementById('aiProvider').value = found ? found[0] : 'custom';
  }

  function saveAIConfig() {
    const config = {
      provider: document.getElementById('aiProvider').value,
      baseUrl: document.getElementById('aiBaseUrl').value.trim(),
      model: document.getElementById('aiModel').value.trim(),
      apiKey: document.getElementById('aiKey').value.trim()
    };
    if (!config.baseUrl || !config.model || !config.apiKey) {
      Store.showToast('请填写完整');
      return;
    }
    Store.saveAIKeys(config);
    Store.showToast('✅ 已保存');
  }

  async function testAI() {
    const resultEl = document.getElementById('aiTestResult');
    if (!AI.isReady()) {
      resultEl.innerHTML = '<span style="color:var(--danger)">请先填写并保存</span>';
      return;
    }
    resultEl.innerHTML = '<div class="ai-loading"><div class="spinner"></div>测试中...</div>';
    try {
      const reply = await AI.ask('回复"连接成功"', '你是测试助手', { maxTokens: 20 });
      resultEl.innerHTML = `<span style="color:var(--success)">✅ ${reply}</span>`;
    } catch (err) {
      resultEl.innerHTML = `<span style="color:var(--danger);white-space:pre-wrap;font-size:12px">❌ ${err.message}</span>`;
    }
  }

  /* ===== 数据备份 ===== */
  async function exportData() {
    await Store.downloadBackup();
    Store.showToast('✅ 已导出');
  }

  async function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      await Store.importBackup(await file.text());
      Store.showToast('✅ 已导入');
      await switchView(currentView);
    } catch (err) {
      Store.showToast('❌ 失败: ' + err.message);
    }
    event.target.value = '';
  }

  async function ensureNotificationPermission() {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  }

  function showGenericModal(html) {
    document.getElementById('modal-generic-body').innerHTML = html;
    Store.openModal('modal-generic');
  }

  function closeGenericModal() {
    Store.closeModal('modal-generic');
  }

  return {
    init, switchView, setFab, onFab,
    openSettings, switchSettingsTab, applyPreset, saveAIConfig, testAI, loadAIConfig,
    exportData, importData,
    ensureNotificationPermission,
    showGenericModal, closeGenericModal,
    get currentView() { return currentView; }
  };
})();

window.Views = window.Views || {};
document.addEventListener('DOMContentLoaded', () => App.init());
