window.Views = window.Views || {};
/**
 * media.js — 自媒体干货板块
 * 子功能：选题库 / 框架库 / AI写文案 / 爆款分析
 */
Views.media = (() => {
  let currentTab = 'topics';

  const TABS = [
    { id: 'topics', label: '选题库' },
    { id: 'frameworks', label: '框架库' },
    { id: 'write', label: 'AI写文案' },
    { id: 'analysis', label: '爆款分析' }
  ];

  async function render() {
    const el = document.getElementById('view-media');
    el.innerHTML = `
      <div class="segment">
        ${TABS.map(t => `<button class="segment-btn ${t.id === currentTab ? 'active' : ''}" onclick="Views.media.switchTab('${t.id}', this)">${t.label}</button>`).join('')}
      </div>
      <div id="media-content"></div>
    `;
    await renderTab();
    App.setFab('media', () => onFab(), getFabText());
  }

  function switchTab(tabId, btn) {
    currentTab = tabId;
    document.querySelectorAll('#view-media .segment-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTab();
    App.setFab('media', () => onFab(), getFabText());
  }

  function getFabText() {
    if (currentTab === 'topics') return '+';
    if (currentTab === 'frameworks') return '+';
    if (currentTab === 'write') return '✨';
    if (currentTab === 'analysis') return '🔍';
    return '+';
  }

  function onFab() {
    if (currentTab === 'topics') showTopicEditor();
    else if (currentTab === 'frameworks') showFrameworkEditor();
    else if (currentTab === 'write') startWriting();
    else if (currentTab === 'analysis') startAnalysis();
  }

  async function renderTab() {
    if (currentTab === 'topics') await renderTopics();
    else if (currentTab === 'frameworks') await renderFrameworks();
    else if (currentTab === 'write') await renderWrite();
    else if (currentTab === 'analysis') await renderAnalysis();
  }

  /* ===== 选题库 ===== */
  async function renderTopics() {
    const topics = await Store.getAll(Store.STORES.topics);
    const c = document.getElementById('media-content');
    if (topics.length === 0) {
      c.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">💡</div>
          <p>还没有选题</p>
          <p class="text-xs text-dim mt-8">点击右下角 + 添加你的第一个选题</p>
        </div>
      `;
      return;
    }
    c.innerHTML = topics.map(t => `
      <div class="list-item">
        <div class="list-item-content">
          <div class="list-item-title">${escapeHtml(t.title)}</div>
          ${t.note ? `<div class="list-item-desc">${escapeHtml(t.note)}</div>` : ''}
          <div class="list-item-meta">
            ${formatDate(t.createdAt)}
            <span class="tag ${t.status === 'done' ? 'tag-success' : t.status === 'writing' ? 'tag-warning' : 'tag-primary'}">
              ${t.status === 'done' ? '已完成' : t.status === 'writing' ? '写作中' : '待写'}
            </span>
          </div>
        </div>
        <div class="list-item-actions">
          <button class="btn btn-sm btn-ghost" onclick="Views.media.useTopicForWrite('${t.id}')" title="用它写文案">✨</button>
          <button class="btn btn-sm btn-ghost" onclick="Views.media.editTopic('${t.id}')" title="编辑">✏️</button>
          <button class="btn btn-sm btn-ghost" onclick="Views.media.deleteTopic('${t.id}')" title="删除">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  function showTopicEditor(id = null) {
    const isEdit = !!id;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>${isEdit ? '编辑选题' : '新增选题'}</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>选题标题</label>
        <input id="topicTitle" placeholder="比如：30岁宝妈如何高效安排一天">
      </div>
      <div class="field">
        <label>备注（可选）</label>
        <textarea id="topicNote" placeholder="选题灵感来源、想表达的角度..."></textarea>
      </div>
      <div class="field">
        <label>状态</label>
        <select id="topicStatus">
          <option value="pending">待写</option>
          <option value="writing">写作中</option>
          <option value="done">已完成</option>
        </select>
      </div>
      <button class="btn btn-block" onclick="Views.media.saveTopic('${id || ''}')">💾 保存</button>
    `);
    if (isEdit) loadTopicForEdit(id);
  }

  async function loadTopicForEdit(id) {
    const t = await Store.getById(Store.STORES.topics, id);
    if (!t) return;
    document.getElementById('topicTitle').value = t.title || '';
    document.getElementById('topicNote').value = t.note || '';
    document.getElementById('topicStatus').value = t.status || 'pending';
  }

  async function saveTopic(id) {
    const title = document.getElementById('topicTitle').value.trim();
    if (!title) { Store.showToast('请输入选题标题'); return; }
    const data = {
      title,
      note: document.getElementById('topicNote').value.trim(),
      status: document.getElementById('topicStatus').value
    };
    if (id) {
      await Store.update(Store.STORES.topics, id, data);
      Store.showToast('✅ 已更新');
    } else {
      await Store.add(Store.STORES.topics, data);
      Store.showToast('✅ 已添加');
    }
    App.closeGenericModal();
    await renderTab();
  }

  async function editTopic(id) { showTopicEditor(id); }

  async function deleteTopic(id) {
    if (!confirm('删除这个选题？')) return;
    await Store.remove(Store.STORES.topics, id);
    Store.showToast('已删除');
    await renderTab();
  }

  async function useTopicForWrite(id) {
    const t = await Store.getById(Store.STORES.topics, id);
    if (!t) return;
    // 切换到写文案 tab，预填选题
    currentTab = 'write';
    document.querySelectorAll('#view-media .segment-btn').forEach(b => {
      b.classList.toggle('active', b.textContent === 'AI写文案');
    });
    await renderTab();
    setTimeout(() => {
      document.getElementById('writeTopic').value = t.title;
      if (t.note) document.getElementById('writeExtra').value = t.note;
      Store.showToast('已带入选题，点击生成');
    }, 100);
  }

  /* ===== 框架库 ===== */
  async function renderFrameworks() {
    const frameworks = await Store.getAll(Store.STORES.frameworks);
    const c = document.getElementById('media-content');
    if (frameworks.length === 0) {
      c.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🧱</div>
          <p>还没有积累框架</p>
          <p class="text-xs text-dim mt-8">把你常用的文案框架添加进来，AI 写文案时会自动调用</p>
          <p class="text-xs text-dim mt-8">例如：标题→痛点→解决方案→案例→金句→CTA</p>
        </div>
      `;
      return;
    }
    c.innerHTML = frameworks.map(f => `
      <div class="list-item">
        <div class="list-item-content">
          <div class="list-item-title">${escapeHtml(f.title)}</div>
          <div class="list-item-desc" style="white-space:pre-wrap">${escapeHtml(f.content)}</div>
          ${f.tags ? `<div class="list-item-meta">标签：${escapeHtml(f.tags)}</div>` : ''}
          <div class="list-item-meta">${formatDate(f.createdAt)}</div>
        </div>
        <div class="list-item-actions">
          <button class="btn btn-sm btn-ghost" onclick="Views.media.editFramework('${f.id}')" title="编辑">✏️</button>
          <button class="btn btn-sm btn-ghost" onclick="Views.media.deleteFramework('${f.id}')" title="删除">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  function showFrameworkEditor(id = null) {
    const isEdit = !!id;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>${isEdit ? '编辑框架' : '新增框架'}</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>框架名称</label>
        <input id="fwTitle" placeholder="比如：痛点解决方案框架">
      </div>
      <div class="field">
        <label>框架内容</label>
        <textarea id="fwContent" rows="6" placeholder="把框架的每一步、每个环节写清楚...&#10;比如：&#10;1. 标题：制造反差/好奇&#10;2. 开头：抛出痛点&#10;3. 中间：给3个解决方案&#10;4. 案例：亲身经历&#10;5. 金句升华&#10;6. CTA：引导关注"></textarea>
      </div>
      <div class="field">
        <label>标签（逗号分隔，可选）</label>
        <input id="fwTags" placeholder="爆款,宝妈,干货">
      </div>
      <button class="btn btn-block" onclick="Views.media.saveFramework('${id || ''}')">💾 保存</button>
    `);
    if (isEdit) loadFrameworkForEdit(id);
  }

  async function loadFrameworkForEdit(id) {
    const f = await Store.getById(Store.STORES.frameworks, id);
    if (!f) return;
    document.getElementById('fwTitle').value = f.title || '';
    document.getElementById('fwContent').value = f.content || '';
    document.getElementById('fwTags').value = f.tags || '';
  }

  async function saveFramework(id) {
    const title = document.getElementById('fwTitle').value.trim();
    const content = document.getElementById('fwContent').value.trim();
    if (!title || !content) { Store.showToast('请填写名称和内容'); return; }
    const data = {
      title,
      content,
      tags: document.getElementById('fwTags').value.trim()
    };
    if (id) {
      await Store.update(Store.STORES.frameworks, id, data);
      Store.showToast('✅ 已更新');
    } else {
      await Store.add(Store.STORES.frameworks, data);
      Store.showToast('✅ 已添加');
    }
    App.closeGenericModal();
    await renderTab();
  }

  async function editFramework(id) { showFrameworkEditor(id); }

  async function deleteFramework(id) {
    if (!confirm('删除这个框架？')) return;
    await Store.remove(Store.STORES.frameworks, id);
    Store.showToast('已删除');
    await renderTab();
  }

  /* ===== AI 写文案 ===== */
  async function renderWrite() {
    const frameworks = await Store.getAll(Store.STORES.frameworks);
    const writings = await Store.getAll(Store.STORES.writings);
    const c = document.getElementById('media-content');
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✨ AI 写文案</div>
        <p class="text-sm text-muted mb-12">输入选题，勾选要用的框架，AI 自动写出文案</p>
        <div class="field">
          <label>选题</label>
          <input id="writeTopic" placeholder="输入或从选题库选择">
        </div>
        <div class="field">
          <label>额外要求（可选）</label>
          <textarea id="writeExtra" rows="2" placeholder="字数、风格、特定角度..."></textarea>
        </div>

        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <label style="margin:0">🧱 选择使用的框架（共 ${frameworks.length} 个）</label>
            <div style="font-size:12px">
              <a href="javascript:void(0)" onclick="Views.media.toggleAllFrameworks(true)" style="color:var(--primary)">全选</a>
              <span style="color:var(--text-dim);margin:0 4px">|</span>
              <a href="javascript:void(0)" onclick="Views.media.toggleAllFrameworks(false)" style="color:var(--text-dim)">全不选</a>
            </div>
          </div>
          ${frameworks.length === 0 ? `
            <div style="background:var(--bg-input);padding:12px;border-radius:10px;text-align:center;color:var(--text-muted);font-size:13px">
              还没有框架。先去「框架库」tab 添加几个框架，AI 才能按框架写文案。
            </div>
          ` : frameworks.map(f => `
            <label style="display:flex;align-items:flex-start;gap:8px;padding:10px;background:var(--bg-input);border-radius:10px;margin-bottom:6px;cursor:pointer">
              <input type="checkbox" class="fw-checkbox" value="${f.id}" checked style="margin-top:3px;flex-shrink:0;width:18px;height:18px">
              <div style="flex:1;min-width:0">
                <div style="font-weight:600;font-size:14px">${escapeHtml(f.title)}</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml((f.content || '').slice(0, 50))}</div>
              </div>
            </label>
          `).join('')}
        </div>

        <button class="btn btn-block" onclick="Views.media.generateContent(false)">✨ 生成文案</button>
        <div id="writeResult"></div>
      </div>

      ${writings.length > 0 ? `
        <div class="card-title mt-12">📝 历史文案（${writings.length}）</div>
        ${writings.map(w => `
          <div class="list-item">
            <div class="list-item-content">
              <div class="list-item-title">${escapeHtml(w.topic)}</div>
              <div class="list-item-desc" style="max-height:60px;overflow:hidden">${escapeHtml(w.content.slice(0, 100))}...</div>
              <div class="list-item-meta">
                ${w.usedFrameworkTitles && w.usedFrameworkTitles.length > 0
                  ? `用了 ${w.usedFrameworkTitles.length} 个框架：${escapeHtml(w.usedFrameworkTitles.join('、'))}`
                  : `使用 ${w.frameworkCount || 0} 个框架`}
                · ${formatDate(w.createdAt)}
              </div>
            </div>
            <div class="list-item-actions">
              <button class="btn btn-sm btn-ghost" onclick="Views.media.viewWriting('${w.id}')" title="查看">👁️</button>
              <button class="btn btn-sm btn-ghost" onclick="Views.media.optimizeExisting('${w.id}')" title="优化">✨</button>
              <button class="btn btn-sm btn-ghost" onclick="Views.media.deleteWriting('${w.id}')" title="删除">🗑️</button>
            </div>
          </div>
        `).join('')}
      ` : ''}
    `;
  }

  /** 全选/全不选框架 */
  function toggleAllFrameworks(checked) {
    document.querySelectorAll('.fw-checkbox').forEach(cb => { cb.checked = checked; });
  }

  /** 读取勾选的框架对象 */
  async function getSelectedFrameworks() {
    const checkedIds = Array.from(document.querySelectorAll('.fw-checkbox:checked')).map(cb => cb.value);
    const all = await Store.getAll(Store.STORES.frameworks);
    return all.filter(f => checkedIds.includes(f.id));
  }

  async function startWriting() {
    document.getElementById('writeTopic')?.focus();
  }

  async function generateContent(isRegen = false) {
    if (!AI.isReady()) {
      Store.showToast('请先在设置中配置 AI');
      App.openSettings();
      return;
    }
    const topic = document.getElementById('writeTopic').value.trim();
    if (!topic) { Store.showToast('请输入选题'); return; }
    const extra = document.getElementById('writeExtra').value.trim();

    const selectedFws = await getSelectedFrameworks();
    if (selectedFws.length === 0) {
      Store.showToast('请至少勾选一个框架（或先去框架库添加）');
      return;
    }

    const resultEl = document.getElementById('writeResult');
    resultEl.innerHTML = `<div class="ai-output"><div class="ai-loading"><div class="spinner"></div>${isRegen ? '正在重新生成不同版本...' : '正在基于你勾选的框架写文案...'}</div></div>`;

    try {
      const { content, memorySummary, usedFrameworkTitles } = await AI.writeContent(topic, extra, selectedFws, isRegen);
      const fwBadges = (usedFrameworkTitles || []).map(t => `<span class="tag tag-primary" style="margin:2px">${escapeHtml(t)}</span>`).join('');

      resultEl.innerHTML = `
        <div class="ai-output">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong>📝 ${isRegen ? '重新生成结果' : '生成结果'}</strong>
          </div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">
            本次用了 ${usedFrameworkTitles.length} 个框架：
            <div style="margin-top:4px">${fwBadges}</div>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:10px;margin-bottom:10px;white-space:pre-wrap;line-height:1.7">${escapeHtml(content)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm btn-block" onclick="Views.media.copyText(\`${escapeBacktick(content)}\`)">📋 复制全文</button>
            <button class="btn btn-sm btn-secondary btn-block" onclick="Views.media.generateContent(true)">✨ 再生成一版</button>
            <button class="btn btn-sm btn-secondary btn-block" onclick="Views.media.optimizeInline(\`${escapeBacktick(content)}\`)">🔧 优化这篇</button>
          </div>
          ${memorySummary ? `<div class="mt-8" style="border-top:1px solid var(--border);padding-top:8px;font-size:12px;color:var(--text-dim)">🧠 AI 已记住：${escapeHtml(memorySummary)}</div>` : ''}
        </div>
      `;
      Store.showToast(isRegen ? '✅ 已重新生成' : '✅ 文案已生成');
      // 刷新历史列表（保留当前结果和输入）
      await renderTab();
      // 重新填入选题和额外要求（renderTab 会重置 DOM）
      const topicInput = document.getElementById('writeTopic');
      const extraInput = document.getElementById('writeExtra');
      if (topicInput) topicInput.value = topic;
      if (extraInput) extraInput.value = extra;
      // 重新勾选之前选的框架
      if (selectedFws.length > 0) {
        const ids = selectedFws.map(f => f.id);
        document.querySelectorAll('.fw-checkbox').forEach(cb => {
          cb.checked = ids.includes(cb.value);
        });
      }
    } catch (err) {
      resultEl.innerHTML = `<div class="ai-output" style="color:var(--danger)">❌ ${err.message}</div>`;
    }
  }

  async function optimizeExisting(id) {
    const w = await Store.getById(Store.STORES.writings, id);
    if (!w) return;
    showOptimizer(w.content);
  }

  async function optimizeInline(content) {
    showOptimizer(content);
  }

  function showOptimizer(content) {
    if (!AI.isReady()) {
      Store.showToast('请先配置 AI');
      App.openSettings();
      return;
    }
    App.showGenericModal(`
      <div class="modal-header">
        <h2>✨ 优化文案</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>优化方向（可选）</label>
        <input id="optDirection" placeholder="更口语化 / 更有钩子 / 更干货...">
      </div>
      <button class="btn btn-block" onclick="Views.media.doOptimize(\`${escapeBacktick(content)}\`)">✨ 开始优化</button>
      <div id="optResult" class="mt-8"></div>
    `);
  }

  async function doOptimize(content) {
    const direction = document.getElementById('optDirection').value.trim();
    const resultEl = document.getElementById('optResult');
    resultEl.innerHTML = '<div class="ai-output"><div class="ai-loading"><div class="spinner"></div>优化中...</div></div>';
    try {
      const { content: optimized, notes } = await AI.optimizeContent(content, direction);
      resultEl.innerHTML = `
        <div class="ai-output">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong>✨ 优化结果</strong>
            <button class="btn btn-sm btn-ghost" onclick="Views.media.copyText(\`${escapeBacktick(optimized)}\`)">📋 复制</button>
          </div>
          <div>${escapeHtml(optimized)}</div>
          ${notes ? `<div class="mt-8" style="border-top:1px solid var(--border);padding-top:8px;font-size:12px;color:var(--text-dim)">📝 ${escapeHtml(notes)}</div>` : ''}
        </div>
      `;
      // 保存优化后的文案
      await Store.add(Store.STORES.writings, {
        topic: '(优化版)', content: optimized, requirements: direction, frameworkCount: 0
      });
    } catch (err) {
      resultEl.innerHTML = `<div class="ai-output" style="color:var(--danger)">❌ ${err.message}</div>`;
    }
  }

  async function viewWriting(id) {
    const w = await Store.getById(Store.STORES.writings, id);
    if (!w) return;
    const fwInfo = (w.usedFrameworkTitles && w.usedFrameworkTitles.length > 0)
      ? `用了 ${w.usedFrameworkTitles.length} 个框架：${escapeHtml(w.usedFrameworkTitles.join('、'))}`
      : `使用 ${w.frameworkCount || 0} 个框架`;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>📝 文案详情</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="card">
        <div class="list-item-title">${escapeHtml(w.topic)}</div>
        <div class="text-xs text-muted mb-8">${formatDate(w.createdAt)} · ${fwInfo}</div>
        <div style="white-space:pre-wrap;line-height:1.6">${escapeHtml(w.content)}</div>
        <div class="flex gap-8 mt-12">
          <button class="btn btn-sm btn-block" onclick="Views.media.copyText(\`${escapeBacktick(w.content)}\`)">📋 复制</button>
          <button class="btn btn-sm btn-secondary btn-block" onclick="App.closeGenericModal();Views.media.optimizeExisting('${id}')">✨ 优化</button>
        </div>
      </div>
    `);
  }

  async function deleteWriting(id) {
    if (!confirm('删除这条文案？')) return;
    await Store.remove(Store.STORES.writings, id);
    Store.showToast('已删除');
    await renderTab();
  }

  /* ===== 爆款分析 ===== */
  async function renderAnalysis() {
    const analyses = await Store.getAll(Store.STORES.analysis);
    const c = document.getElementById('media-content');
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🔍 爆款分析</div>
        <p class="text-sm text-muted mb-12">粘贴爆款内容，AI 分析为什么火、提取文案与框架、指出你能借鉴的点</p>
        <div class="field">
          <label>内容（推荐直接粘贴文案）</label>
          <textarea id="analysisInput" rows="5" placeholder="推荐：直接复制文案内容粘贴进来&#10;&#10;也可以粘贴链接：小红书/公众号等链接&#10;（链接可能抓取不到内容，建议优先粘贴文案）"></textarea>
        </div>
        <button class="btn btn-block" onclick="Views.media.runAnalysis()">🔍 开始分析</button>
        <div id="analysisResult"></div>
      </div>

      ${analyses.length > 0 ? `
        <div class="card-title mt-12">📊 历史分析（${analyses.length}）</div>
        ${analyses.map(a => `
          <div class="list-item">
            <div class="list-item-content">
              <div class="list-item-title">${escapeHtml(a.source.slice(0, 50))}...</div>
              <div class="list-item-desc" style="max-height:50px;overflow:hidden">${escapeHtml(a.content.slice(0, 80))}...</div>
              <div class="list-item-meta">${formatDate(a.createdAt)}</div>
            </div>
            <div class="list-item-actions">
              <button class="btn btn-sm btn-ghost" onclick="Views.media.viewAnalysis('${a.id}')" title="查看">👁️</button>
              <button class="btn btn-sm btn-ghost" onclick="Views.media.deleteAnalysis('${a.id}')" title="删除">🗑️</button>
            </div>
          </div>
        `).join('')}
      ` : ''}
    `;
  }

  async function startAnalysis() {
    document.getElementById('analysisInput')?.focus();
  }

  async function runAnalysis() {
    if (!AI.isReady()) {
      Store.showToast('请先配置 AI');
      App.openSettings();
      return;
    }
    const input = document.getElementById('analysisInput').value.trim();
    if (!input) { Store.showToast('请粘贴链接或内容'); return; }

    const resultEl = document.getElementById('analysisResult');
    resultEl.innerHTML = '<div class="ai-output"><div class="ai-loading"><div class="spinner"></div>正在分析爆款原因...</div></div>';

    try {
      const { analysis } = await AI.analyzeHotContent(input);
      resultEl.innerHTML = `
        <div class="ai-output">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong>📊 分析结果</strong>
            <button class="btn btn-sm btn-ghost" onclick="Views.media.copyText(\`${escapeBacktick(analysis)}\`)">📋 复制</button>
          </div>
          <div>${escapeHtml(analysis)}</div>
        </div>
      `;
      Store.showToast('✅ 分析完成');
      await renderTab();
    } catch (err) {
      resultEl.innerHTML = `<div class="ai-output" style="color:var(--danger)">❌ ${err.message}</div>`;
    }
  }

  async function viewAnalysis(id) {
    const a = await Store.getById(Store.STORES.analysis, id);
    if (!a) return;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>📊 分析详情</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="card">
        <div class="text-xs text-muted mb-8">来源：${escapeHtml(a.source)}</div>
        <div style="white-space:pre-wrap;line-height:1.6">${escapeHtml(a.content)}</div>
        <button class="btn btn-sm btn-block mt-12" onclick="Views.media.copyText(\`${escapeBacktick(a.content)}\`)">📋 复制</button>
      </div>
    `);
  }

  async function deleteAnalysis(id) {
    if (!confirm('删除这条分析？')) return;
    await Store.remove(Store.STORES.analysis, id);
    Store.showToast('已删除');
    await renderTab();
  }

  /* ===== 工具函数 ===== */
  function copyText(text) {
    navigator.clipboard.writeText(text).then(() => Store.showToast('✅ 已复制'));
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeBacktick(str) {
    return (str || '').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
  }

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  return {
    render, switchTab,
    showTopicEditor, saveTopic, editTopic, deleteTopic, useTopicForWrite,
    showFrameworkEditor, saveFramework, editFramework, deleteFramework,
    toggleAllFrameworks, generateContent, optimizeExisting, optimizeInline, doOptimize, viewWriting, deleteWriting,
    runAnalysis, viewAnalysis, deleteAnalysis,
    copyText
  };
})();
