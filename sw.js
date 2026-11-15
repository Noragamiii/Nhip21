// Nhịp 21 bản 2.7: mở được khi không có mạng; có mạng thì luôn lấy bản mới nhất.
// Giọng đọc thu sẵn (thư mục voice/) lấy từ bộ nhớ máy trước, không có mới tải; gói giọng nạp từ file nằm trong bộ nhớ riêng, không bị xóa khi cập nhật app.
// Sửa cho iPhone/Safari: file âm thanh phải trả lời được yêu cầu Range (206 Partial Content).
const C = 'nhip21-v17', V = 'nhip21-voice';
const A = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(A)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

async function rangeResponse(req, res){
  const range = req.headers.get('range');
  if(!range || !res || !res.ok) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if(!m) return res;
  const buf = await res.clone().arrayBuffer();
  const size = buf.byteLength;
  let start = m[1] === '' ? Math.max(0, size - parseInt(m[2], 10)) : parseInt(m[1], 10);
  let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(parseInt(m[2], 10), size - 1);
  if(isNaN(start) || start >= size || start > end) return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + size}});
  return new Response(buf.slice(start, end + 1), {status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Length': String(end - start + 1),
    'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
    'Accept-Ranges': 'bytes'
  }});
}

self.addEventListener('fetch', e => {
  if(e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if(/\/voice\/[0-9a-f]{8}\.mp3$/.test(u.pathname)){
    // Bỏ header Range khi tra cache / tải mạng để luôn có đủ file, rồi tự cắt khúc theo Range.
    const plain = new Request(e.request.url);
    e.respondWith((async () => {
      let r = await caches.match(plain, {ignoreSearch:true});
      if(!r){
        const n = await fetch(plain);
        if(n && n.ok){ const cp = n.clone(); caches.open(V).then(c => c.put(plain, cp)); }
        r = n;
      }
      return rangeResponse(e.request, r);
    })());
    return;
  }
  if(/\/voice\/index\.json$/.test(u.pathname)){
    e.respondWith(fetch(e.request).then(n => n && n.ok ? n : caches.match(e.request, {ignoreSearch:true}).then(r => r || n)).catch(() => caches.match(e.request, {ignoreSearch:true})));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if(r && (r.ok || r.type === 'opaque')){ const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
