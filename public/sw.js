// Adivinhe o time: funciona sem internet e pega a versão nova quando estiver online
const CACHE = "adivinhe-v27";
// estilo.css, times.js e jogo.js levam "?v=N" (o publicar troca o N): cada versão tem o seu endereço
const CORE = ["./", "./index.html", "./estilo.css?v=27", "./times.js?v=27", "./jogo.js?v=27", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // ranking geral: sempre direto da internet, nunca guardado
  if (url.pathname.startsWith("/api/")) return;
  // Página do jogo: tenta a internet primeiro (para receber atualizações) e usa a cópia salva se estiver offline
  if (req.mode === "navigate") {
    const home = url.pathname === "/" || url.pathname.endsWith("/index.html");
    if (!home) return; // outras páginas (ex.: /admin) não ficam guardadas no celular
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put("./index.html", c)); return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  if (url.pathname.startsWith("/admin")) return;
  // Arquivos do jogo com "?v=N": o conteúdo nunca muda nesse endereço, então a cópia salva basta
  if (url.origin === location.origin && url.searchParams.has("v")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })));
    return;
  }
  // Ícones, manifesto e fontes: usa a cópia salva e atualiza por trás
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
