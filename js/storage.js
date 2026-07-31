/**
 * storage.js — 全局数据层
 * 基于 IndexedDB 封装，支持 JSON 导入导出备份
 * AI API Key 加密存储于 localStorage
 */

const DB_NAME = 'WorkbenchDB';
const DB_VERSION = 3;
const STORES = {
  topics: 'topics',
  frameworks: 'frameworks',
  writings: 'writings',
  analysis: 'analysis',
  weightLogs: 'weightLogs',
  dietLogs: 'dietLogs',
  exerciseLogs: 'exerciseLogs',
  pets: 'pets',
  petFeedLogs: 'petFeedLogs',
  petTasks: 'petTasks',
  books: 'books',
  readingNotes: 'readingNotes',
  memos: 'memos',
  treehole: 'treehole',
  aiMemory: 'aiMemory',
  moods: 'moods',
  englishWords: 'englishWords',
  transactions: 'transactions',
  savingsGoals: 'savingsGoals'
};
// 中文描述（仅用于 UI 展示）
const STORE_LABELS = {
  topics: '自媒体选题', frameworks: '写作框架', writings: '文案记录',
  analysis: '爆款分析', weightLogs: '体重记录', dietLogs: '饮食记录',
  exerciseLogs: '运动记录', pets: '宠物档案', petFeedLogs: '喂食记录',
  petTasks: '激励任务', books: '图书', readingNotes: '读书笔记',
  memos: '备忘录', treehole: '树洞', aiMemory: 'AI记忆库',
  moods: '心情记录', englishWords: '英语单词', transactions: '记账流水',
  savingsGoals: '存钱目标'
};

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      Object.keys(STORES).forEach(name => {
        if (!d.objectStoreNames.contains(name)) {
          const store = d.createObjectStore(name, { keyPath: 'id', autoIncrement: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
          console.log('[WorkbenchDB] 创建数据表:', name);
        }
      });
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      // 数据库被其他连接删除/升级时，让本连接失效
      db.onversionchange = () => { db.close(); db = null; };
      resolve(db);
    };
    req.onerror = (e) => reject(e.target.error);
    req.onblocked = () => console.warn('[WorkbenchDB] 数据库升级被阻塞，请关闭其他标签页');
  });
}

/** 确保 db 可用且包含指定 store，否则重连 */
async function ensureDB(storeName) {
  if (!db) { await openDB(); }
  if (storeName && !db.objectStoreNames.contains(storeName)) {
    console.warn(`[ensureDB] store "${storeName}" 不存在于当前连接，重连。现有:`, Array.from(db.objectStoreNames));
    db.close();
    db = null;
    await openDB();
    console.log(`[ensureDB] 重连后 stores:`, Array.from(db.objectStoreNames));
  }
}

/** 生成唯一 ID */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 当前时间戳 */
function now() {
  return new Date().toISOString();
}

/**
 * 新增一条记录
 */
async function add(storeName, data) {
  await ensureDB(storeName);
  const record = {
    id: uid(),
    createdAt: now(),
    updatedAt: now(),
    ...data
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).add(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * 更新记录
 */
async function update(storeName, id, patch) {
  await ensureDB(storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result;
      if (!existing) { reject(new Error('记录不存在')); return; }
      const updated = { ...existing, ...patch, updatedAt: now() };
      store.put(updated);
      tx.oncomplete = () => resolve(updated);
      tx.onerror = () => reject(tx.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

/**
 * 删除记录
 */
async function remove(storeName, id) {
  await ensureDB(storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * 查询全部（按创建时间倒序）
 */
async function getAll(storeName) {
  await ensureDB(storeName);
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[Store] 存储 "${storeName}" 不存在，已跳过`);
    return [];
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => {
      const arr = req.result || [];
      arr.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      resolve(arr);
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * 按 ID 查询单条
 */
async function getById(storeName, id) {
  await ensureDB(storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * 清空某个 store
 */
async function clearStore(storeName) {
  await ensureDB(storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ===== 导出全部数据为 JSON ===== */
async function exportAll() {
  await ensureDB(storeName);
  const backup = { _meta: { exportedAt: now(), version: DB_VERSION, app: '个人工作台' } };
  for (const name of Object.keys(STORES)) {
    backup[name] = await getAll(name);
  }
  return backup;
}

/**
 * 触发下载备份文件
 */
async function downloadBackup() {
  const data = await exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `工作台备份_${date}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ===== 从 JSON 导入（覆盖） ===== */
async function importBackup(jsonData) {
  await ensureDB(storeName);
  const data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
  for (const name of Object.keys(STORES)) {
    if (!data[name]) continue;
    await clearStore(name);
    const tx = db.transaction(name, 'readwrite');
    const store = tx.objectStore(name);
    for (const item of data[name]) {
      store.put(item);
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return true;
}

/* ===== AI API Key 管理（加密存储于 localStorage） ===== */
const AI_KEY_STORAGE = 'workbench_ai_keys';

function getAIKeys() {
  try {
    const raw = localStorage.getItem(AI_KEY_STORAGE);
    if (!raw) return null;
    // 简单 base64 编码（非强加密，防止直接明文可见）
    return JSON.parse(atob(raw));
  } catch { return null; }
}

function saveAIKeys(config) {
  const encoded = btoa(JSON.stringify(config));
  localStorage.setItem(AI_KEY_STORAGE, encoded);
}

function clearAIKeys() {
  localStorage.removeItem(AI_KEY_STORAGE);
}

/* ===== Toast 提示 ===== */
function showToast(msg, duration = 2200) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), duration);
}

/* ===== 模态弹窗工具 ===== */
function openModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.add('active');
}
function closeModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.remove('active');
}

// 暴露到全局
window.Store = {
  STORES, STORE_LABELS, openDB, uid, now,
  add, update, remove, getAll, getById, clearStore,
  exportAll, downloadBackup, importBackup,
  getAIKeys, saveAIKeys, clearAIKeys,
  showToast, openModal, closeModal
};
