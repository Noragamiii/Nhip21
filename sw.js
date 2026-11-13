// Nhịp 21 bản 2.6: mở được khi không có mạng; có mạng thì luôn lấy bản mới nhất.
// Giọng đọc thu sẵn (thư mục voice/) lấy từ bộ nhớ máy trước, không có mới tải; gói giọng nạp từ file nằm trong bộ nhớ riêng, không bị xóa khi cập nhật app.
const C = 'nhip21-v8', V = 'nhip21-voice';
const A = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(A)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if(e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if(/\/voice\/[0-9a-f]{8}\.mp3$/.test(u.pathname)){
    e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(r => r || fetch(e.request).then(n => { if(n && n.ok){ const cp = n.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return n; })));
    return;
  }
  if(/\/voice\/index\.json$/.test(u.pathname)){
    e.respondWith(fetch(e.request).then(n => n && n.ok ? n : caches.match(e.request, {ignoreSearch:true}).then(r => r || n)).catch(() => caches.match(e.request, {ignoreSearch:true})));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if(r && (r.ok || r.type === 'opaque')){ const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
