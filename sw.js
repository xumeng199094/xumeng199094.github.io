/**
 * sw.js — Service Worker
 * 让应用可离线使用、可安装到桌面
 */

const CACHE_NAME = 'workbench-github-v1';  // GitHub Pages 部署版
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/storage.js',
  './js/ai.js',
  './js/app.js',
  './js/views/home.js',
  './js/views/media.js',
  './js/views/fitness.js',
  './js/views/pet.js',
  './js/views/book.js',
  './js/views/memo.js',
  './js/views/treehole.js',
  './js/views/mood.js',
  './js/views/english.js',
  './js/views/finance.js',
  './js/views/saving.js',
  './assets/icons/icon-192.svg',
  './assets/icons/icon-512.svg'
];

// 安装：预缓存核心资源
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

// 激活：清理旧缓存
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// 拦截请求：网络优先，回退缓存（开发期更友好）
self.addEventListener('fetch', (e) => {
  // 仅处理 GET
  if (e.request.method !== 'GET') return;
  // 跳过 AI API 请求
  if (e.request.url.includes('/chat/completions')) return;

  e.respondWith(
    fetch(e.request).then(resp => {
      // 缓存成功响应
      if (resp.ok && resp.type === 'basic') {
        const clone = resp.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
      }
      return resp;
    }).catch(() => caches.match(e.request).then(c => c || caches.match('./index.html')))
  );
});
