const CACHE_NAME = 'akitamoios-v3'; // Atualizado para forçar novo cache após adicionar push

// Arquivos e bibliotecas estáticas necessárias para o app e a estilização
const ASSETS_TO_CACHE = [
  '/',
  '/akitamoios.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Instalação do Service Worker e pré-carregamento dos arquivos do layout
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Aviso no cache inicial:', err);
      });
    })
  );
  self.skipWaiting();
});

// Ativação e limpeza de caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Estratégia de requisição: Rede -> Cache
self.addEventListener('fetch', (event) => {
  // Ignora chamadas do Google Apps Script para não travar leitura/escrita da planilha
  if (
    event.request.url.includes('script.google.com') ||
    event.request.url.includes('script.googleusercontent.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          event.request.method === 'GET'
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.mode === 'navigate') {
            return caches.match('/akitamoios.html');
          }
        });
      })
  );
});

// Recebimento de notificação Web Push
self.addEventListener('push', (event) => {
  let dados = {
    titulo: 'Aki Tamoios',
    corpo: 'Tem novidade no portal!',
    url: '/akitamoios.html',
    icone: '/icon-192.png'
  };

  if (event.data) {
    try {
      const json = event.data.json();
      dados = { ...dados, ...json };
    } catch (_) {
      const texto = event.data.text();
      if (texto) dados.corpo = texto;
    }
  }

  event.waitUntil(
    self.registration.showNotification(dados.titulo, {
      body: dados.corpo,
      icon: dados.icone || '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: dados.url || '/akitamoios.html' }
    })
  );
});

// Clique na notificação: abre ou foca a janela do PWA na URL enviada
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlAlvo = (event.notification.data && event.notification.data.url) || '/akitamoios.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(urlAlvo);
          }
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlAlvo);
      }
    })
  );
});
