/**
 * IndexedDB storage for Universal Draft Manager.
 * One database, one object store. Draft records are small JSON snapshots.
 * If IndexedDB is unavailable the service rejects and callers show a retry.
 */

const DB_NAME = 'md-erp-drafts';
const DB_VERSION = 1;
const STORE = 'drafts';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const fail = (error) => {
      // A failed open must not stay cached, otherwise Retry can never succeed.
      dbPromise = null;
      reject(error);
    };
    if (typeof indexedDB === 'undefined') {
      fail(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('formKey', 'formKey', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => fail(request.error || new Error('Cannot open draft storage.'));
    request.onblocked = () => fail(new Error('Draft storage is blocked by another tab.'));
  });
  return dbPromise;
}

function run(mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        let result;
        try {
          result = action(store);
        } catch (error) {
          reject(error);
          return;
        }
        tx.oncomplete = () => resolve(result && result.__request ? result.__request.result : result);
        tx.onerror = () => reject(tx.error || new Error('Draft storage transaction failed.'));
        tx.onabort = () => reject(tx.error || new Error('Draft storage transaction aborted.'));
      }),
  );
}

export function putDraft(record) {
  return run('readwrite', (store) => {
    store.put(record);
    return record;
  });
}

export function getDraftRecord(id) {
  return run('readonly', (store) => {
    const request = store.get(id);
    return { __request: request };
  });
}

export function deleteDraftRecord(id) {
  return run('readwrite', (store) => {
    store.delete(id);
    return true;
  });
}

export function listDraftRecords(formKey) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const index = tx.objectStore(STORE).index('formKey');
        const request = index.getAll(formKey);
        request.onsuccess = () => {
          const rows = (request.result || []).sort(
            (left, right) => new Date(right.updatedAt) - new Date(left.updatedAt),
          );
          resolve(rows);
        };
        request.onerror = () => reject(request.error || new Error('Cannot read saved drafts.'));
      }),
  );
}
