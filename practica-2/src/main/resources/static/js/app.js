/**
 * GeoBitácora — Controlador principal PWA (SSR + CSR + IndexedDB + Sync + Hardware + Push)
 */

(() => {
  const dom = {
    syncBanner: document.getElementById('syncBanner'),
    connectionStatusText: document.getElementById('connectionStatusText'),
    pendingQueueBadge: document.getElementById('pendingQueueBadge'),
    manualSyncBtn: document.getElementById('manualSyncBtn'),
    statTotal: document.getElementById('statTotal'),
    statPhotos: document.getElementById('statPhotos'),
    statGps: document.getElementById('statGps'),
    statSubscribers: document.getElementById('statSubscribers'),
    entryForm: document.getElementById('entryForm'),
    submitEntryBtn: document.getElementById('submitEntryBtn'),
    entriesList: document.getElementById('entriesList'),
    emptyFeedState: document.getElementById('emptyFeedState'),
    categoryFilter: document.getElementById('categoryFilter'),
    refreshFeedBtn: document.getElementById('refreshFeedBtn'),
    captureGpsBtn: document.getElementById('captureGpsBtn'),
    gpsStatus: document.getElementById('gpsStatus'),
    latitude: document.getElementById('latitude'),
    longitude: document.getElementById('longitude'),
    accuracyMeters: document.getElementById('accuracyMeters'),
    openCameraBtn: document.getElementById('openCameraBtn'),
    closeCameraBtn: document.getElementById('closeCameraBtn'),
    takeSnapshotBtn: document.getElementById('takeSnapshotBtn'),
    cameraStreamBox: document.getElementById('cameraStreamBox'),
    cameraVideo: document.getElementById('cameraVideo'),
    photoCanvas: document.getElementById('photoCanvas'),
    photoFileInput: document.getElementById('photoFileInput'),
    photoPreviewBox: document.getElementById('photoPreviewBox'),
    photoPreviewImg: document.getElementById('photoPreviewImg'),
    clearPhotoBtn: document.getElementById('clearPhotoBtn'),
    cameraStatus: document.getElementById('cameraStatus'),
    vibrateTestBtn: document.getElementById('vibrateTestBtn'),
    pushToggleBtn: document.getElementById('pushToggleBtn'),
    testPushBtn: document.getElementById('testPushBtn'),
    installPwaBtn: document.getElementById('installPwaBtn'),
    toast: document.getElementById('toast'),
    capSw: document.getElementById('capSw'),
    capIdb: document.getElementById('capIdb'),
    capSync: document.getElementById('capSync'),
    capPush: document.getElementById('capPush'),
    capGps: document.getElementById('capGps'),
    capHardware: document.getElementById('capHardware')
  };

  let deferredInstallPrompt = null;
  let swRegistration = null;

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => dom.toast.classList.add('hidden'), 3400);
  }

  function generateUuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'entry-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  function updateConnectionBanner() {
    const online = navigator.onLine;
    dom.syncBanner.classList.toggle('online', online);
    dom.syncBanner.classList.toggle('offline', !online);
    dom.connectionStatusText.textContent = online
      ? 'Conectado al servidor Spring Boot (BD relacional activa)'
      : 'Sin conexión — Operando con IndexedDB y cola offline';
  }

  async function updatePendingBadge() {
    const outbox = await window.GeoDB.getOutbox();
    const count = outbox.length;
    dom.pendingQueueBadge.textContent =
      count === 1 ? '1 pendiente en IndexedDB' : `${count} pendientes en IndexedDB`;
    dom.manualSyncBtn.classList.toggle('hidden', count === 0 || !navigator.onLine);
    return outbox;
  }

  async function registerSW() {
    if (!('serviceWorker' in navigator)) {
      dom.capSw.textContent = 'No soportado';
      return;
    }

    try {
      swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      dom.capSw.textContent = 'Activo (/sw.js)';

      navigator.serviceWorker.addEventListener('message', async (event) => {
        if (event.data && event.data.type === 'SYNC_COMPLETED') {
          window.GeoHardware.vibrate([60, 40, 120]);
          showToast(`Sincronización en segundo plano completada (${event.data.created} nuevos).`);
          await refreshEntriesAndStats();
        }
      });
    } catch (err) {
      console.error('Error registrando SW:', err);
      dom.capSw.textContent = 'Error';
    }
  }

  async function updateCapabilitiesPanel() {
    dom.capIdb.textContent = 'indexedDB' in window ? 'Disponible (geobitacora-db)' : 'No soportado';
    dom.capSync.textContent =
      'serviceWorker' in navigator && 'SyncManager' in window
        ? 'Background Sync nativo'
        : 'Fallback evento online';
    dom.capGps.textContent = 'geolocation' in navigator ? 'Geolocation API lista' : 'No soportado';
    const hasCam = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasVib = 'vibrate' in navigator;
    dom.capHardware.textContent = `${hasCam ? 'Cámara OK' : 'Solo archivo'} · ${hasVib ? 'Vibración OK' : 'Sin vibración'}`;

    if (window.GeoPush.isSupported()) {
      const sub = await window.GeoPush.getCurrentSubscription();
      dom.capPush.textContent = sub ? 'Suscrito (VAPID activo)' : `Disponible (${Notification.permission})`;
      dom.pushToggleBtn.textContent = sub ? '🔕 Desactivar Push' : '🔔 Activar Push';
      dom.testPushBtn.classList.toggle('hidden', !sub);
    } else {
      dom.capPush.textContent = 'No soportado';
      dom.pushToggleBtn.disabled = true;
    }
  }

  function renderEntries(entries) {
    const category = dom.categoryFilter.value;
    const filtered =
      category && category !== 'Todas'
        ? entries.filter((e) => e.category && e.category.toLowerCase() === category.toLowerCase())
        : entries;

    dom.emptyFeedState.classList.toggle('hidden', filtered.length > 0);
    dom.entriesList.innerHTML = filtered
      .map((entry) => {
        const isPending = Boolean(entry._pending);
        const coordsHtml =
          entry.latitude != null && entry.longitude != null
            ? `<span>📍 ${Number(entry.latitude).toFixed(4)}, ${Number(entry.longitude).toFixed(4)}</span>`
            : '';
        const labelHtml = entry.locationLabel ? `<span>🗺️ ${escapeHtml(entry.locationLabel)}</span>` : '';
        const photoHtml = entry.photoData
          ? `<div class="entry-photo-wrap"><img src="${entry.photoData}" alt="Evidencia: ${escapeHtml(entry.title)}" loading="lazy" /></div>`
          : '';
        const detailBtn = isPending
          ? `<span class="muted-small">Esperando conexión para asignar ID de servidor</span>`
          : `<a href="/entry/${entry.id}" class="btn btn-secondary btn-sm">Ver detalle SSR →</a>`;

        return `
          <article class="entry-card ${isPending ? 'pending-entry' : ''}" data-entry-id="${entry.id || ''}" data-client-uuid="${escapeHtml(entry.clientUuid || '')}">
            <div class="entry-card-top">
              <span class="tag">${escapeHtml(entry.category)}</span>
              <span class="sync-tag ${isPending ? 'pending' : 'synced'}">
                ${isPending ? '⏳ Pendiente offline (IndexedDB)' : '✓ Sincronizado'}
              </span>
            </div>
            <h3>${escapeHtml(entry.title)}</h3>
            <p class="entry-notes">${escapeHtml(entry.notes)}</p>
            ${photoHtml}
            <div class="entry-meta">
              <span>👤 <strong>${escapeHtml(entry.authorName)}</strong></span>
              ${coordsHtml}
              ${labelHtml}
            </div>
            <div class="entry-actions">
              ${detailBtn}
              <button type="button" class="btn btn-ghost btn-sm btn-delete"
                data-delete-id="${entry.id || ''}"
                data-delete-uuid="${escapeHtml(entry.clientUuid || '')}"
                data-pending="${isPending}">Eliminar</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function refreshEntriesAndStats() {
    const outbox = await updatePendingBadge();
    let serverEntries = [];

    if (navigator.onLine) {
      try {
        const [entriesRes, statsRes] = await Promise.all([
          fetch('/api/entries'),
          fetch('/api/stats')
        ]);

        if (entriesRes.ok) {
          serverEntries = await entriesRes.json();
          await window.GeoDB.putAllEntries(serverEntries);
        }

        if (statsRes.ok) {
          const stats = await statsRes.json();
          dom.statTotal.textContent = String(stats.totalEntries ?? serverEntries.length);
          dom.statPhotos.textContent = String(stats.entriesWithPhoto ?? 0);
          dom.statGps.textContent = String(stats.entriesWithGps ?? 0);
          dom.statSubscribers.textContent = String(stats.pushSubscribers ?? 0);
        }
      } catch {
        serverEntries = await window.GeoDB.getCachedEntries();
      }
    } else {
      serverEntries = await window.GeoDB.getCachedEntries();
    }

    const pendingTagged = outbox.map((item) => Object.assign({}, item, { _pending: true }));
    const merged = [...pendingTagged, ...serverEntries].sort((a, b) => {
      const da = new Date(a.capturedAt || 0).getTime();
      const db = new Date(b.capturedAt || 0).getTime();
      return db - da;
    });

    renderEntries(merged);
  }

  async function syncOutboxNow() {
    const outbox = await window.GeoDB.getOutbox();
    if (!outbox.length) return;
    if (!navigator.onLine) {
      showToast('Sin conexión. Se sincronizará automáticamente al recuperar red.');
      return;
    }

    dom.manualSyncBtn.disabled = true;
    try {
      const response = await fetch('/api/entries/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: outbox })
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      await window.GeoDB.removeOutboxItems(outbox.map((i) => i.clientUuid));
      window.GeoHardware.vibrate([80, 40, 120]);
      showToast(`¡Sincronizado! ${result.created} registro(s) enviados a la base de datos.`);
      await refreshEntriesAndStats();
    } catch (err) {
      showToast('No se pudo sincronizar todavía: ' + err.message);
    } finally {
      dom.manualSyncBtn.disabled = false;
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();

    const title = document.getElementById('title').value.trim();
    const category = document.getElementById('category').value;
    const authorName = document.getElementById('authorName').value.trim();
    const notes = document.getElementById('notes').value.trim();
    const locationLabel = document.getElementById('locationLabel').value.trim();
    const latVal = dom.latitude.value.trim();
    const lngVal = dom.longitude.value.trim();
    const accVal = dom.accuracyMeters.value.trim();

    if (!title || !authorName || !notes) {
      showToast('Completa título, responsable y notas de campo.');
      return;
    }

    const payload = {
      clientUuid: generateUuid(),
      title,
      category,
      authorName,
      notes,
      locationLabel: locationLabel || null,
      latitude: latVal !== '' ? Number(latVal) : null,
      longitude: lngVal !== '' ? Number(lngVal) : null,
      accuracyMeters: accVal !== '' ? Number(accVal) : null,
      photoData: window.GeoHardware.getPhotoData(),
      deviceInfo: navigator.userAgent.slice(0, 180),
      capturedAt: new Date().toISOString()
    };

    dom.submitEntryBtn.disabled = true;
    try {
      if (navigator.onLine) {
        const resp = await fetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!resp.ok) throw new Error('Servidor no disponible');
        const created = await resp.json();
        await window.GeoDB.saveEntryCache(created);
        window.GeoHardware.vibrate([70, 30, 70]);
        showToast('Registro guardado en la base de datos del servidor.');
      } else {
        throw new Error('OFFLINE');
      }
    } catch {
      await window.GeoDB.enqueueOutbox(payload);
      window.GeoHardware.vibrate([120, 60, 120]);
      showToast('Sin conexión: guardado en IndexedDB. Se sincronizará automáticamente.');

      if (swRegistration && 'sync' in swRegistration) {
        try {
          await swRegistration.sync.register('sync-field-entries');
        } catch {
          // Fallback: listener window.online ejecutará syncOutboxNow()
        }
      }
    } finally {
      dom.submitEntryBtn.disabled = false;
      dom.entryForm.reset();
      dom.accuracyMeters.value = '';
      dom.gpsStatus.textContent = 'Aún sin coordenadas capturadas.';
      clearPhotoPreview();
      window.GeoHardware.stopCamera(dom.cameraVideo);
      dom.cameraStreamBox.classList.add('hidden');
      await refreshEntriesAndStats();
    }
  }

  function showPhotoPreview(dataUrl) {
    dom.photoPreviewImg.src = dataUrl;
    dom.photoPreviewBox.classList.remove('hidden');
    dom.cameraStatus.textContent = 'Fotografía lista y comprimida para guardado offline/BD.';
  }

  function clearPhotoPreview() {
    window.GeoHardware.clearPhotoData();
    dom.photoPreviewImg.removeAttribute('src');
    dom.photoPreviewBox.classList.add('hidden');
    dom.photoFileInput.value = '';
    dom.cameraStatus.textContent = 'Puedes capturar con cámara en vivo o seleccionar una imagen.';
  }

  function setupListeners() {
    dom.entryForm.addEventListener('submit', handleFormSubmit);
    dom.categoryFilter.addEventListener('change', refreshEntriesAndStats);
    dom.refreshFeedBtn.addEventListener('click', refreshEntriesAndStats);
    dom.manualSyncBtn.addEventListener('click', syncOutboxNow);

    // Hardware 1: GPS
    dom.captureGpsBtn.addEventListener('click', async () => {
      dom.gpsStatus.textContent = 'Solicitando señal GPS...';
      dom.captureGpsBtn.disabled = true;
      try {
        const coords = await window.GeoHardware.getCurrentPosition();
        dom.latitude.value = coords.latitude;
        dom.longitude.value = coords.longitude;
        dom.accuracyMeters.value = coords.accuracy;
        dom.gpsStatus.textContent = `Ubicación fijada: ${coords.latitude}, ${coords.longitude} (±${coords.accuracy} m).`;
        showToast('Coordenadas GPS capturadas.');
      } catch (err) {
        dom.gpsStatus.textContent = err.message;
        showToast(err.message);
      } finally {
        dom.captureGpsBtn.disabled = false;
      }
    });

    // Hardware 2: Cámara en vivo y archivo
    dom.openCameraBtn.addEventListener('click', async () => {
      try {
        await window.GeoHardware.startCamera(dom.cameraVideo);
        dom.cameraStreamBox.classList.remove('hidden');
        dom.cameraStatus.textContent = 'Cámara activa. Pulsa "Tomar foto".';
      } catch (err) {
        dom.cameraStatus.textContent = err.message;
        showToast(err.message);
      }
    });

    dom.closeCameraBtn.addEventListener('click', () => {
      window.GeoHardware.stopCamera(dom.cameraVideo);
      dom.cameraStreamBox.classList.add('hidden');
    });

    dom.takeSnapshotBtn.addEventListener('click', () => {
      try {
        const dataUrl = window.GeoHardware.captureFromVideo(dom.cameraVideo, dom.photoCanvas);
        showPhotoPreview(dataUrl);
        window.GeoHardware.stopCamera(dom.cameraVideo);
        dom.cameraStreamBox.classList.add('hidden');
        showToast('Fotografía capturada desde la cámara.');
      } catch (err) {
        showToast(err.message);
      }
    });

    dom.photoFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await window.GeoHardware.loadFromFile(file, dom.photoCanvas);
        showPhotoPreview(dataUrl);
        showToast('Imagen cargada y optimizada.');
      } catch (err) {
        showToast(err.message);
      }
    });

    dom.clearPhotoBtn.addEventListener('click', clearPhotoPreview);

    // Hardware 3: Vibración
    dom.vibrateTestBtn.addEventListener('click', () => {
      const ok = window.GeoHardware.vibrate([100, 50, 100]);
      showToast(ok ? 'Vibración háptica ejecutada.' : 'Este dispositivo/navegador no soporta vibración física.');
    });

    // Notificaciones Push
    dom.pushToggleBtn.addEventListener('click', async () => {
      dom.pushToggleBtn.disabled = true;
      try {
        const current = await window.GeoPush.getCurrentSubscription();
        if (current) {
          await window.GeoPush.unsubscribe();
          showToast('Notificaciones Push desactivadas.');
        } else {
          await window.GeoPush.subscribe();
          window.GeoHardware.vibrate([60, 40, 60]);
          showToast('¡Suscripción Push registrada en Spring Boot!');
        }
        await updateCapabilitiesPanel();
        await refreshEntriesAndStats();
      } catch (err) {
        showToast(err.message);
      } finally {
        dom.pushToggleBtn.disabled = false;
      }
    });

    dom.testPushBtn.addEventListener('click', async () => {
      try {
        await window.GeoPush.sendTestNotification();
        showToast('Solicitud de notificación enviada.');
      } catch (err) {
        showToast('Error enviando notificación: ' + err.message);
      }
    });

    // Eliminación de registros
    dom.entriesList.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('.btn-delete');
      if (!delBtn) return;

      const id = delBtn.dataset.deleteId;
      const uuid = delBtn.dataset.deleteUuid;
      const isPending = delBtn.dataset.pending === 'true';

      if (isPending && uuid) {
        await window.GeoDB.removeOutboxItems([uuid]);
        showToast('Registro pendiente eliminado de IndexedDB.');
        await refreshEntriesAndStats();
        return;
      }

      if (!navigator.onLine) {
        showToast('Conéctate a internet para eliminar registros sincronizados del servidor.');
        return;
      }

      if (id) {
        const resp = await fetch(`/api/entries/${id}`, { method: 'DELETE' });
        if (resp.ok || resp.status === 204) {
          await window.GeoDB.removeEntryByIdOrUuid(id, uuid);
          showToast('Registro eliminado de la base de datos.');
          await refreshEntriesAndStats();
        }
      }
    });

    // Eventos de red
    window.addEventListener('online', async () => {
      updateConnectionBanner();
      showToast('Conexión recuperada. Verificando cola de IndexedDB...');
      await syncOutboxNow();
      await refreshEntriesAndStats();
    });

    window.addEventListener('offline', () => {
      updateConnectionBanner();
      updatePendingBadge();
      showToast('Modo offline activo: tus capturas se almacenarán en IndexedDB.');
    });

    // Instalación PWA
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      dom.installPwaBtn.classList.remove('hidden');
    });

    dom.installPwaBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      dom.installPwaBtn.classList.add('hidden');
    });
  }

  async function init() {
    updateConnectionBanner();
    setupListeners();
    await registerSW();
    await updateCapabilitiesPanel();
    await refreshEntriesAndStats();
  }

  init();
})();
