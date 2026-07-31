window.Views = window.Views || {};
/**
 * pet.js — 小精灵养成板块
 * 给孩子的激励养成：完成任务 → 获得食物 → 喂小精灵 → 成长升级
 * 支持多只精灵（两个孩子各一只）
 */
Views.pet = (() => {

  // 成长阶段（达到对应经验值解锁）
  const STAGES = [
    { minExp: 0, name: '蛋蛋', icon: '🥚', desc: '刚诞生，等待第一次喂食' },
    { minExp: 30, name: '幼灵', icon: '🐣', desc: '破壳而出啦' },
    { minExp: 80, name: '小精灵', icon: '🐥', desc: '活泼可爱' },
    { minExp: 160, name: '成长精灵', icon: '🐤', desc: '羽翼渐丰' },
    { minExp: 300, name: '大精灵', icon: '🦆', desc: '神气活现' },
    { minExp: 500, name: '王者精灵', icon: '🦅', desc: '霸气登场！' }
  ];

  // 任务模板
  const TASK_TEMPLATES = [
    { id: 'read', label: '读书 15 分钟', exp: 5, food: 2 },
    { id: 'exercise', label: '运动/锻炼', exp: 5, food: 2 },
    { id: 'housework', label: '做家务', exp: 4, food: 2 },
    { id: 'homework', label: '完成作业', exp: 6, food: 3 },
    { id: 'earlysleep', label: '早睡', exp: 4, food: 2 },
    { id: 'help', label: '帮助别人', exp: 5, food: 3 }
  ];

  async function render() {
    const el = document.getElementById('view-pet');
    const pets = await Store.getAll(Store.STORES.pets);

    if (pets.length === 0) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🥚</div>
          <p>还没有小精灵</p>
          <p class="text-xs text-dim mt-8">给你的孩子各领养一只小精灵吧</p>
          <p class="text-xs text-dim">完成任务就能喂食，小精灵会慢慢长大</p>
        </div>
        <button class="btn btn-block mt-12" onclick="Views.pet.adopt()">🥚 领养小精灵</button>
      `;
      App.setFab('pet', null, '+');
      return;
    }

    el.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(245,158,11,0.1),transparent)">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:22px">🐣</span>
          <div class="text-sm text-muted">让孩子完成任务来喂小精灵，小精灵会慢慢长大！</div>
        </div>
      </div>

      ${pets.map(p => petCard(p)).join('')}

      <button class="btn btn-secondary btn-block mt-12" onclick="Views.pet.adopt()">🥚 再领养一只</button>
    `;

    App.setFab('pet', () => showTaskPicker(), '✅');
  }

  function petCard(pet) {
    const stage = getStage(pet.exp || 0);
    const nextStage = STAGES[STAGES.indexOf(stage) + 1];
    const progressInStage = nextStage
      ? ((pet.exp - stage.minExp) / (nextStage.minExp - stage.minExp)) * 100
      : 100;

    return `
      <div class="card" style="text-align:center">
        <div style="font-size:64px;margin:10px 0">${stage.icon}</div>
        <div style="font-size:18px;font-weight:700">${escapeHtml(pet.name)}</div>
        <div class="text-muted text-sm">${stage.name} · ${stage.desc}</div>
        ${pet.owner ? `<div class="text-xs text-dim mt-8">归属：${escapeHtml(pet.owner)}</div>` : ''}

        <div class="mt-12">
          <div class="flex-between text-xs text-muted mb-8">
            <span>经验 ${pet.exp || 0}</span>
            <span>食物 ${pet.food || 0} 🍖</span>
          </div>
          <div class="progress">
            <div class="progress-bar" style="width:${Math.min(progressInStage, 100)}%"></div>
          </div>
          ${nextStage ? `<div class="text-xs text-dim mt-8">距离 ${nextStage.icon} ${nextStage.name} 还差 ${nextStage.minExp - (pet.exp || 0)} 经验</div>` : '<div class="text-xs text-success mt-8">已达到最高境界！</div>'}
        </div>

        <div class="flex gap-8 mt-12">
          <button class="btn btn-block" onclick="Views.pet.feed('${pet.id}')" ${(!pet.food || pet.food <= 0) ? 'disabled style="opacity:0.5"' : ''}>🍖 喂食</button>
          <button class="btn btn-secondary btn-block" onclick="Views.pet.edit('${pet.id}')">✏️</button>
          <button class="btn btn-secondary" onclick="Views.pet.remove('${pet.id}')">🗑️</button>
        </div>

        ${(pet.feedHistory && pet.feedHistory.length > 0) ? `
          <div class="text-xs text-dim mt-12">最近喂食：${pet.feedHistory.slice(0, 3).map(f => `${f.task} +${f.exp}经验`).join('，')}</div>
        ` : ''}
      </div>
    `;
  }

  /** 领养 */
  function adopt() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>🥚 领养小精灵</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field">
        <label>小精灵名字</label>
        <input id="petName" placeholder="如 小金">
      </div>
      <div class="field">
        <label>归属（哪个孩子的，可选）</label>
        <input id="petOwner" placeholder="如 宝宝/贝贝">
      </div>
      <p class="text-sm text-muted">领养后是小精灵是 🥚 蛋蛋状态，完成任务获得食物和经验，喂食后开始成长。</p>
      <button class="btn btn-block mt-12" onclick="Views.pet.saveAdopt()">🥚 确认领养</button>
    `);
  }

  async function saveAdopt() {
    const name = document.getElementById('petName').value.trim();
    if (!name) { Store.showToast('请起个名字'); return; }
    const owner = document.getElementById('petOwner').value.trim();
    await Store.add(Store.STORES.pets, {
      name, owner, exp: 0, food: 3, feedHistory: []
    });
    Store.showToast('🥚 领养成功！');
    App.closeGenericModal();
    await render();
  }

  async function edit(id) {
    const pet = await Store.getById(Store.STORES.pets, id);
    if (!pet) return;
    App.showGenericModal(`
      <div class="modal-header">
        <h2>✏️ 编辑</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <div class="field"><label>名字</label><input id="editPetName" value="${escapeHtml(pet.name)}"></div>
      <div class="field"><label>归属</label><input id="editPetOwner" value="${escapeHtml(pet.owner || '')}"></div>
      <div class="field"><label>经验值</label><input id="editPetExp" type="number" value="${pet.exp || 0}"></div>
      <div class="field"><label>食物</label><input id="editPetFood" type="number" value="${pet.food || 0}"></div>
      <button class="btn btn-block" onclick="Views.pet.saveEdit('${id}')">💾 保存</button>
    `);
  }

  async function saveEdit(id) {
    await Store.update(Store.STORES.pets, id, {
      name: document.getElementById('editPetName').value.trim(),
      owner: document.getElementById('editPetOwner').value.trim(),
      exp: parseInt(document.getElementById('editPetExp').value) || 0,
      food: parseInt(document.getElementById('editPetFood').value) || 0
    });
    Store.showToast('✅ 已更新');
    App.closeGenericModal();
    await render();
  }

  async function remove(id) {
    if (!confirm('送走这只小精灵？此操作不可撤销')) return;
    await Store.remove(Store.STORES.pets, id);
    Store.showToast('已送走');
    await render();
  }

  /** 显示任务选择器（完成任务获得食物和经验） */
  function showTaskPicker() {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>✅ 完成任务</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <p class="text-sm text-muted mb-12">选择刚完成的任务，获得食物和经验奖励</p>
      ${TASK_TEMPLATES.map(t => `
        <div class="list-item" onclick="Views.pet.completeTask('${t.id}')" style="cursor:pointer">
          <div class="list-item-content">
            <div class="list-item-title">${t.label}</div>
            <div class="list-item-desc">奖励 ${t.exp} 经验 + ${t.food} 🍖</div>
          </div>
          <div style="color:var(--success);font-size:20px;align-self:center">✓</div>
        </div>
      `).join('')}
    `);
  }

  async function completeTask(taskId) {
    const task = TASK_TEMPLATES.find(t => t.id === taskId);
    if (!task) return;
    const pets = await Store.getAll(Store.STORES.pets);

    if (pets.length === 1) {
      // 只有一只，直接奖励
      await rewardPet(pets[0], task);
    } else {
      // 多只，让用户选择
      App.closeGenericModal();
      setTimeout(() => showPetSelector(task, pets), 200);
      return;
    }

    App.closeGenericModal();
    Store.showToast(`✅ 完成「${task.label}」！获得 ${task.exp} 经验 + ${task.food} 🍖`);
    await render();
  }

  function showPetSelector(task, pets) {
    App.showGenericModal(`
      <div class="modal-header">
        <h2>奖励给谁？</h2>
        <button class="modal-close" onclick="App.closeGenericModal()">&times;</button>
      </div>
      <p class="text-sm text-muted mb-12">完成「${task.label}」，选择奖励哪只小精灵</p>
      ${pets.map(p => {
        const stage = getStage(p.exp || 0);
        return `
          <div class="list-item" onclick="Views.pet.rewardSelected('${task.id}','${p.id}')" style="cursor:pointer">
            <div style="font-size:28px">${stage.icon}</div>
            <div class="list-item-content">
              <div class="list-item-title">${escapeHtml(p.name)}${p.owner ? ` · ${escapeHtml(p.owner)}` : ''}</div>
              <div class="list-item-desc">${stage.name} · 经验 ${p.exp || 0} · 🍖 ${p.food || 0}</div>
            </div>
          </div>
        `;
      }).join('')}
    `);
  }

  async function rewardSelected(taskId, petId) {
    const task = TASK_TEMPLATES.find(t => t.id === taskId);
    const pet = await Store.getById(Store.STORES.pets, petId);
    if (!task || !pet) return;
    await rewardPet(pet, task);
    App.closeGenericModal();
    Store.showToast(`✅ 完成「${task.label}」！${pet.name} 获得 ${task.exp} 经验 + ${task.food} 🍖`);
    await render();
  }

  async function rewardPet(pet, task) {
    const oldStage = getStage(pet.exp || 0);
    const newExp = (pet.exp || 0) + task.exp;
    const newFood = (pet.food || 0) + task.food;
    const newStage = getStage(newExp);

    const feedHistory = pet.feedHistory || [];
    feedHistory.unshift({ task: task.label, exp: task.exp, food: task.food, at: Store.now() });

    await Store.update(Store.STORES.pets, pet.id, {
      exp: newExp, food: newFood, feedHistory: feedHistory.slice(0, 20)
    });

    // 升级提示
    if (newStage.minExp > oldStage.minExp) {
      setTimeout(() => Store.showToast(`🎉 ${pet.name} 升级啦！现在是 ${newStage.icon} ${newStage.name}！`, 4000), 600);
    }
  }

  /** 喂食 */
  async function feed(id) {
    const pet = await Store.getById(Store.STORES.pets, id);
    if (!pet) return;
    if (!pet.food || pet.food <= 0) {
      Store.showToast('没有食物了，先完成任务获得食物吧');
      return;
    }
    await Store.update(Store.STORES.pets, id, {
      food: pet.food - 1,
      exp: (pet.exp || 0) + 3,  // 喂食也给一点经验
      lastFedAt: Store.now()
    });
    Store.showToast(`🍖 ${pet.name} 吃得很开心！+3 经验`);
    await render();
  }

  /** 根据经验值获取当前阶段 */
  function getStage(exp) {
    let stage = STAGES[0];
    for (const s of STAGES) {
      if (exp >= s.minExp) stage = s;
      else break;
    }
    return stage;
  }

  function escapeHtml(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  return { render, adopt, saveAdopt, edit, saveEdit, remove, showTaskPicker, completeTask, rewardSelected, feed };
})();
