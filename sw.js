const CACHE_NAME = 'horario-corriente-v4';
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalación: cachear los archivos
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activación: limpiar cachés viejas
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Interceptar peticiones
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

// --- LÓGICA DE NOTIFICACIONES ---
// Esta variable guardará los temporizadores programados
let notificacionesProgramadas = [];

self.addEventListener('message', (event) => {
  const data = event.data;
  
  if (data.type === 'PROGRAMAR_NOTIFICACIONES') {
    // Limpiamos los temporizadores anteriores
    notificacionesProgramadas.forEach(id => clearTimeout(id));
    notificacionesProgramadas = [];

    const { eventos, config } = data;

    // Programar notificaciones para los eventos futuros (hoy y mañana)
    eventos.forEach(evento => {
      const fechaEvento = new Date(evento.fechaHora).getTime();
      const ahora = new Date().getTime();
      
      // Calcular diferencia de tiempo
      const diferencia = fechaEvento - ahora;

      // Si el evento es en el futuro (menos de 24 horas)
      if (diferencia > 0 && diferencia < 24 * 60 * 60 * 1000) {
        
        // Notificación exacta
        if (config.exacta) {
          const timerExacto = setTimeout(() => {
            self.registration.showNotification("Estado de Corriente", {
              body: evento.mensajeExacto,
              icon: './icons/icon-192.png',
              vibrate: [200, 100, 200]
            });
          }, diferencia);
          notificacionesProgramadas.push(timerExacto);
        }

        // Notificación anticipada
        if (config.anticipada) {
          const tiempoAnticipado = config.minutos * 60 * 1000;
          const diferenciaAnticipada = diferencia - tiempoAnticipado;
          
          if (diferenciaAnticipada > 0) {
            const timerAnticipado = setTimeout(() => {
              self.registration.showNotification("Estado de Corriente", {
                body: evento.mensajeAnticipado,
                icon: './icons/icon-192.png',
                vibrate: [200, 100, 200]
              });
            }, diferenciaAnticipada);
            notificacionesProgramadas.push(timerAnticipado);
          }
        }
      }
    });
  }
});
