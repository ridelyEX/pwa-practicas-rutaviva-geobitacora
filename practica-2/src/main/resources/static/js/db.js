/**
 * GeoBitácora — Capa de persistencia local IndexedDB
 * Object stores:
 * - entries: espejo local de registros sincronizados para lectura 100% offline
 * - outbox: cola de registros creados sin conexión pendientes de sincronización
 */

window.GeoDB = (() => {
  const DB_NAME = 'geobitacora-db';
  const DB_VERSION = 1;
  const ENTRIES_STORE = 'entries';
  const OUTBOX_STORE = 'outbox';

  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
          db.createObjectStore(ENTRIES_STORE, { keyPath: 'clientUuid' });
        }
        if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
          db.createObjectStore(OUTBOX_STORE, { keyPath: 'clientUuid' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function putAllEntries(entries) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(ENTRIES_STORE, 'readwrite');
      const store = tx.objectStore(ENTRIES_STORE);
      store.clear();
      entries.forEach((entry) => {
        if (entry && entry.clientUuid) {
          store.put(entry);
        }
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveEntryCache(entry) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(ENTRIES_STORE, 'readwrite');
      tx.objectStore(ENTRIES_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getCachedEntries() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(ENTRIES_STORE, 'readonly');
      const req = tx.objectStore(ENTRIES_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function enqueueOutbox(entry) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      tx.objectStore(OUTBOX_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getOutbox() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readonly');
      const req = tx.objectStore(OUTBOX_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function removeOutboxItems(uuids) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      const store = tx.objectStore(OUTBOX_STORE);
      uuids.forEach((uuid) => store.delete(uuid));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function removeEntryByIdOrUuid(id, clientUuid) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([ENTRIES_STORE, OUTBOX_STORE], 'readwrite');
      if (clientUuid) {
        tx.objectStore(ENTRIES_STORE).delete(clientUuid);
        tx.objectStore(OUTBOX_STORE).delete(clientUuid);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  return {
    openDB,
    putAllEntries,
    saveEntryCache,
    getCachedEntries,
    enqueueOutbox,
    getOutbox,
    removeOutboxItems,
    removeEntryByIdOrUuid
  };
})();
