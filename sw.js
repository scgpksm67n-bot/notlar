// Grafik bildirim görevlisi (service worker, 2.12.2026): yalnız sunucudan gelen bildirimleri gösterir ve tıklanınca
// uygulamayı açar. Sayfaları önbelleğe almaz, ağ isteklerine karışmaz (fetch dinleyicisi yok).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.baslik || 'Grafik', {
    body: d.metin || '',
    icon: 'ikon-192.png',
    badge: 'ikon-192.png',
    tag: d.etiket || undefined,
    data: { adres: self.registration.scope },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const adres = e.notification.data?.adres || self.registration.scope;
  e.waitUntil((async () => {
    const pencereler = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const acik = pencereler.find((p) => p.url.startsWith(adres));
    if (acik) return acik.focus();
    return self.clients.openWindow(adres);
  })());
});
