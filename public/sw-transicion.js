// Las versiones publicadas antes del aviso "Hay una versión nueva" no saben activar
// una versión en espera: se quedarían atoradas aunque recarguen. Se reconocen porque
// guardaron /registerSW.js; en ese caso la nueva se activa sola, como hasta entonces.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.match('/registerSW.js', { ignoreSearch: true }).then((vieja) => vieja && self.skipWaiting()))
})
