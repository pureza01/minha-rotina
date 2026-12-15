/* "Ajudante offline": guarda o app no celular/PC para abrir mesmo sem internet.
   Sempre que mudar o app, aumente o número da VERSAO para o navegador baixar a nova. */
const VERSAO = "rotina-v4";
const ARQUIVOS = ["./", "./index.html", "./manifest.webmanifest", "./icones/icone-192.png", "./icones/icone-512.png", "./icones/favicon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Tenta a internet primeiro (para pegar a versão nova); sem internet, usa o que foi guardado
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(resp => {
      if (resp.ok || resp.type === "opaque") { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
      return resp;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./index.html")))
  );
});
