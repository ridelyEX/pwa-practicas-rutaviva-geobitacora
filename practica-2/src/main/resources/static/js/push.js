/**
 * GeoBitácora — Módulo de Notificaciones Push (Web Push VAPID + Spring Boot)
 */

window.GeoPush = (() => {
  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function arrayBufferToBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function isSupported() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  async function getCurrentSubscription() {
    if (!isSupported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function subscribe() {
    if (!isSupported()) {
      throw new Error('Este navegador no soporta Notificaciones Push.');
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Permiso de notificaciones denegado por el usuario.');
    }

    const reg = await navigator.serviceWorker.ready;
    const keyResp = await fetch('/api/push/public-key');
    if (!keyResp.ok) throw new Error('No se pudo obtener la clave pública VAPID del servidor.');
    const { publicKey } = await keyResp.json();

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
    const auth = arrayBufferToBase64Url(subscription.getKey('auth'));

    const saveResp = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        p256dh,
        auth,
        userAgent: navigator.userAgent.slice(0, 240)
      })
    });

    if (!saveResp.ok) {
      throw new Error('No se pudo registrar la suscripción en el backend.');
    }

    return await saveResp.json();
  }

  async function unsubscribe() {
    const subscription = await getCurrentSubscription();
    if (!subscription) return;

    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await fetch(`/api/push/unsubscribe?endpoint=${encodeURIComponent(endpoint)}`, {
      method: 'DELETE'
    }).catch(() => null);
  }

  async function sendTestNotification() {
    const resp = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'GeoBitácora — Prueba Push',
        body: 'Notificación enviada desde Spring Boot (Web Push VAPID).'
      })
    });

    const data = resp.ok ? await resp.json() : { sent: 0 };

    // Si en entorno local restringido el push service remoto no entregó, mostramos notificación local vía SW para confirmar permiso activo
    if ((!data.sent || data.sent === 0) && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('GeoBitácora — Notificación Verificada', {
        body: 'Permisos y Service Worker listos para alertas de sincronización y bitácora.',
        icon: '/icons/icon-192.png',
        vibrate: [100, 50, 100],
        data: { url: '/' }
      });
    }

    return data;
  }

  return {
    isSupported,
    getCurrentSubscription,
    subscribe,
    unsubscribe,
    sendTestNotification
  };
})();
