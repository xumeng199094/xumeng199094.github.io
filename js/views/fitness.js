window.Views = window.Views || {};
/**
 * fitness.js — 减肥板块
 * 体重/饮食/运动记录 + AI 建议
 */
Views.fitness = (() => {
  let currentTab = 'weight';

  async function render() {
    const el = document.getElementById('view-fitness');
    el.innerHTML = `
      <div class="segment">
        <button class="segment-btn active" onclick="Views.fitness.switchTab('weight', this)">⚖️ 体重</button>
        <button class="segment-btn" onclick="Views.fitness.switchTab('diet', this)">🍽️ 饮食</button>
        <button class="segment-btn" onclick="Views.fitness.switchTab('exercise', this)">🏃 运动</button>
        <button class="segment-btn" onclick="Views.fitness.switchTab('advice', this)">🤖 AI建议</button>
      </div>
      <div id="fitness-content"></div>
    `;
    App.setFab('fitness', () => onFab(), '+');
    await renderTab();
  }

  function switchTab(tab, btn) {
    currentTab = tab;
    document.querySelectorAll('#view-fitness .segment-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTab();
  }

  function onFab() {
    if (currentTab === 'weight') showWeightEditor();
    else if (currentTab === 'diet') showDietEditor();
    else if (currentTab === 'exercise') showExerciseEditor();
  }

  async function renderTab() {
    if (currentTab === 'weight') await renderWeight();
    else if (currentTab === 'diet') await renderDiet();
    else if (currentTab === 'exercise') await renderExercise();
    else if (currentTab === 'advice') await renderAdvice();
  }

  /* ===== 体重 ===== */
  async function renderWeight() {
    const logs = await Store.getAll(Store.STORES.weightLogs);
    const c = document.getElementById('fitness-content');

    if (logs.length === 0) {
      c.innerHTML = emptyState('⚖️', '还没有记录', '点击 + 添加第一条体重记录');
      return;
    }

    // 按时间正序计算趋势
    const sorted = [...logs].reverse();
    const latest = logs[0];
    const first = sorted[0];
    const diff = (latest.weight - first.weight).toFixed(1);
    const trendLabel = diff > 0 ? `↑${diff}kg` : diff < 0 ? `↓${Math.abs(diff)}kg` : '持平';
    const trendColor = diff < 0 ? 'var(--success)' : diff > 0 ? 'var(--danger)' : 'var(--text-muted)';

    // 简单 SVG 折线图
    const weights = sorted.map(l => l.weight);
    const minW = Math.min(...weights), maxW = Math.max(...weights);
    const range = maxW - minW || 1;
    const w = 300, h = 100, pad = 10;
    const points = weights.map((v, i) => {
      const x = pad + (i / Math.max(weights.length - 1, 1)) * (w - pad * 2);
      const y = h - pad - ((v - minW) / range) * (h - pad * 2);
      return `${x},${y}`;
    }).join(' ');

    c.innerHTML = `
      <div class="card">
        <div class="card-title">📊 趋势</div>
        <div style="display:flex;justify-content:space-around;text-align:center">
          <div>
            <div style="font-size:24px;font-weight:700;color:var(--primary-light)">${latest.weight}kg</div>
            <div class="text-xs text-muted">当前</div>
          </div>
          <div>
            <div style="font-size:24px;font-weight:700;color:${trendColor}">${trendLabel}</div>
            <div class="text-xs text-muted">总变化</div>
          </div>
          <div>
            <div style="font-size:24px;font-weight:700;color:var(--text-muted)">${first.weight}kg</div>
            <div class="text-xs text-muted">起始</div>
          </div>
        </div>
        <svg viewBox="0 0 ${w} ${h}" style="width:100%;margin-top:10px">
          <polyline points="${points}" fill="none" stroke="var(--primary-light)" stroke-width="2" stroke-linejoin="round"/>
          ${weights.map((v, i) => {
            const x = pad + (i / Math.max(weights.length - 1, 1)) * (w - pad * 2);
            const y = h - pad - ((v - minW) / range) * (h - pad * 2);
            return `<circle cx="${x}" cy="${y}" r="3" fill="var(--primary)"/>`;
          }).join('')}
        </svg>
      </div>

      <div class="card-title">📋 记录列表</div>
      ${logs.map(l => `
        <div class="list-item">
          <div class="list-item-content">
            <div class="list-item-title">${l.weight} kg</div>
            ${l.note ? `<div class="list-item-desc">${escapeHtml(l.note)}</div>` : ''}
            <div class="list-item-meta">${formatDate(l.createdAt)}</div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-sm btn-ghost" onclick="Views.fitness.deleteWeight('${l.id}')">🗑️</button>
          </div>
        </div>
      `).join('')}
    `;
  }

  function showWeightEditor() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>⚖️ 记录体重</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>体重 (kg)</label>
        <input id="weightValue" type="number" step="0.1" placeholder="如 65.5">
      </div>
      <div class="field">
        <label>备注（可选）</label>
        <input id="weightNote" placeholder="如 晨起空腹">
      </div>
      <button class="btn btn-block" onclick="Views.fitness.saveWeight()">💾 保存</button>
    `);
  }

  async function saveWeight() {
    const w = parseFloat(document.getElementById('weightValue').value);
    if (!w || w <= 0) { Store.showToast('请输入有效体重'); return; }
    await Store.add(Store.STORES.weightLogs, { weight: w, note: document.getElementById('weightNote').value.trim() });
    Store.showToast('✅ 已记录');
    App.closeGenericModal();
    await renderTab();
  }

  async function deleteWeight(id) {
    if (!confirm('删除？')) return;
    await Store.remove(Store.STORES.weightLogs, id);
    await renderTab();
  }

  /* ===== 饮食 ===== */
  async function renderDiet() {
    const logs = await Store.getAll(Store.STORES.dietLogs);
    const c = document.getElementById('fitness-content');
    if (logs.length === 0) {
      c.innerHTML = emptyState('🍽️', '还没有饮食记录', '点击 + 记录今天的饮食');
      return;
    }
    // 今日热量统计
    const today = new Date().toDateString();
    const todayLogs = logs.filter(l => new Date(l.createdAt).toDateString() === today);
    const todayCal = todayLogs.reduce((s, l) => s + (l.calories || 0), 0);

    c.innerHTML = `
      <div class="card">
        <div class="card-title">📊 今日摄入</div>
        <div style="text-align:center">
          <div style="font-size:28px;font-weight:700;color:var(--warning)">${todayCal}</div>
          <div class="text-xs text-muted">千卡 · ${todayLogs.length} 餐</div>
        </div>
      </div>
      <div class="card-title">📋 饮食记录</div>
      ${logs.map(l => `
        <div class="list-item">
          <div class="list-item-content">
            <div class="list-item-title">${escapeHtml(l.food)}</div>
            ${l.calories ? `<div class="list-item-desc">${l.calories} 千卡</div>` : ''}
            <div class="list-item-meta">${l.meal || ''} · ${formatDate(l.createdAt)}</div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-sm btn-ghost" onclick="Views.fitness.deleteDiet('${l.id}')">🗑️</button>
          </div>
        </div>
      `).join('')}
    `;
  }

  function showDietEditor() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>🍽️ 记录饮食</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>吃了什么</label>
        <input id="dietFood" placeholder="如 燕麦粥+鸡蛋">
      </div>
      <div class="field">
        <label>热量（千卡，可选）</label>
        <input id="dietCal" type="number" placeholder="如 350">
      </div>
      <div class="field">
        <label>餐次</label>
        <select id="dietMeal">
          <option value="早餐">早餐</option>
          <option value="午餐">午餐</option>
          <option value="晚餐">晚餐</option>
          <option value="加餐">加餐</option>
        </select>
      </div>
      <button class="btn btn-block" onclick="Views.fitness.saveDiet()">💾 保存</button>
    `);
  }

  async function saveDiet() {
    const food = document.getElementById('dietFood').value.trim();
    if (!food) { Store.showToast('请输入食物'); return; }
    await Store.add(Store.STORES.dietLogs, {
      food, calories: parseInt(document.getElementById('dietCal').value) || 0,
      meal: document.getElementById('dietMeal').value
    });
    Store.showToast('✅ 已记录');
    App.closeGenericModal();
    await renderTab();
  }

  async function deleteDiet(id) {
    if (!confirm('删除？')) return;
    await Store.remove(Store.STORES.dietLogs, id);
    await renderTab();
  }

  /* ===== 运动 ===== */
  async function renderExercise() {
    const logs = await Store.getAll(Store.STORES.exerciseLogs);
    const c = document.getElementById('fitness-content');
    if (logs.length === 0) {
      c.innerHTML = emptyState('🏃', '还没有运动记录', '点击 + 记录运动');
      return;
    }
    const totalMin = logs.reduce((s, l) => s + (l.duration || 0), 0);
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📊 累计运动</div>
        <div style="text-align:center">
          <div style="font-size:28px;font-weight:700;color:var(--success)">${totalMin}</div>
          <div class="text-xs text-muted">分钟 · ${logs.length} 次</div>
        </div>
      </div>
      <div class="card-title">📋 运动记录</div>
      ${logs.map(l => `
        <div class="list-item">
          <div class="list-item-content">
            <div class="list-item-title">${escapeHtml(l.type)}</div>
            <div class="list-item-desc">${l.duration} 分钟 ${l.calories ? `· ${l.calories}千卡` : ''}</div>
            <div class="list-item-meta">${formatDate(l.createdAt)}</div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-sm btn-ghost" onclick="Views.fitness.deleteExercise('${l.id}')">🗑️</button>
          </div>
        </div>
      `).join('')}
    `;
  }

  function showExerciseEditor() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>🏃 记录运动</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>运动类型</label>
        <input id="exType" placeholder="如 跑步/跳绳/瑜伽">
      </div>
      <div class="field">
        <label>时长（分钟）</label>
        <input id="exDuration" type="number" placeholder="如 30">
      </div>
      <div class="field">
        <label>消耗热量（千卡，可选）</label>
        <input id="exCal" type="number" placeholder="如 200">
      </div>
      <button class="btn btn-block" onclick="Views.fitness.saveExercise()">💾 保存</button>
    `);
  }

  async function saveExercise() {
    const type = document.getElementById('exType').value.trim();
    const duration = parseInt(document.getElementById('exDuration').value) || 0;
    if (!type) { Store.showToast('请输入运动类型'); return; }
    await Store.add(Store.STORES.exerciseLogs, {
      type, duration, calories: parseInt(document.getElementById('exCal').value) || 0
    });
    Store.showToast('✅ 已记录');
    App.closeGenericModal();
    await renderTab();
  }

  async function deleteExercise(id) {
    if (!confirm('删除？')) return;
    await Store.remove(Store.STORES.exerciseLogs, id);
    await renderTab();
  }

  /* ===== AI 建议 ===== */
  async function renderAdvice() {
    const c = document.getElementById('fitness-content');
    const weights = await Store.getAll(Store.STORES.weightLogs);
    const diets = await Store.getAll(Store.STORES.dietLogs);
    const exercises = await Store.getAll(Store.STORES.exerciseLogs);

    c.innerHTML = `
      <div class="card">
        <div class="card-title">🤖 AI 减肥建议</div>
        <p class="text-sm text-muted mb-12">根据你的身体数据和近期记录，AI 给出个性化建议</p>
        <div class="field">
          <label>身高 (cm)</label>
          <input id="profileHeight" type="number" placeholder="如 165">
        </div>
        <div class="field">
          <label>目标体重 (kg)</label>
          <input id="profileTarget" type="number" placeholder="如 55">
        </div>
        <div class="field">
          <label>补充说明（可选）</label>
          <textarea id="profileNote" rows="2" placeholder="如 产后、易饿、膝盖不好..."></textarea>
        </div>
        <button class="btn btn-block" onclick="Views.fitness.getAdvice()">🤖 获取建议</button>
        <div id="adviceResult"></div>
      </div>

      <div class="card">
        <div class="card-title">📈 数据概览</div>
        <div class="text-sm text-muted">
          体重记录 ${weights.length} 条 · 饮食 ${diets.length} 条 · 运动 ${exercises.length} 条
        </div>
        ${weights.length > 0 ? `<div class="text-sm mt-8">最新体重：<strong>${weights[0].weight}kg</strong></div>` : ''}
      </div>
    `;
  }

  async function getAdvice() {
    if (!AI.isReady()) {
      Store.showToast('请先配置 AI');
      App.openSettings();
      return;
    }
    const height = document.getElementById('profileHeight').value;
    const target = document.getElementById('profileTarget').value;
    const note = document.getElementById('profileNote').value;

    if (!height || !target) { Store.showToast('请填写身高和目标体重'); return; }

    const weights = await Store.getAll(Store.STORES.weightLogs);
    const diets = await Store.getAll(Store.STORES.dietLogs);
    const exercises = await Store.getAll(Store.STORES.exerciseLogs);

    const profile = {
      height: parseInt(height), target: parseFloat(target),
      currentWeight: weights[0]?.weight, note,
      recordsCount: { weights: weights.length, diets: diets.length, exercises: exercises.length }
    };
    const recentLogs = {
      recentWeights: weights.slice(0, 7),
      recentDiets: diets.slice(0, 5),
      recentExercises: exercises.slice(0, 5)
    };

    const resultEl = document.getElementById('adviceResult');
    resultEl.innerHTML = '<div class="ai-output"><div class="ai-loading"><div class="spinner"></div>正在生成建议...</div></div>';

    try {
      const advice = await AI.fitnessAdvice(profile, recentLogs);
      resultEl.innerHTML = `<div class="ai-output">${escapeHtml(advice)}</div>`;
    } catch (err) {
      resultEl.innerHTML = `<div class="ai-output" style="color:var(--danger)">❌ ${err.message}</div>`;
    }
  }

  /* ===== 工具 ===== */
  function emptyState(icon, title, desc) {
    return `<div class="empty-state"><div class="empty-icon">${icon}</div><p>${title}</p><p class="text-xs text-dim mt-8">${desc}</p></div>`;
  }
  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  }

  return {
    render, switchTab,
    saveWeight, deleteWeight,
    saveDiet, deleteDiet,
    saveExercise, deleteExercise,
    getAdvice
  };
})();
