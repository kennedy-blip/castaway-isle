import { DATABASE_NAME, DATABASE_VERSION, STORE_SCHEMA } from './schema.js';

const memory = new Map(Object.keys(STORE_SCHEMA).map((name) => [name, new Map()]));
let connection;
let mode = 'indexeddb';

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed.'));
  });
}

export function openDatabase() {
  if (connection) return connection;
  if (typeof indexedDB === 'undefined') { mode = 'memory'; return Promise.resolve(null); }
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const [name, config] of Object.entries(STORE_SCHEMA)) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, config);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; };
      resolve(db);
    };
    request.onerror = () => { mode = 'memory'; resolve(null); };
    request.onblocked = () => { mode = 'memory'; resolve(null); };
  });
  return connection;
}

export function storageMode() { return mode; }

function memoryKey(storeName, value) {
  const path = STORE_SCHEMA[storeName]?.keyPath;
  return path ? value?.[path] : undefined;
}

export async function getRecord(storeName, key) {
  const db = await openDatabase();
  if (!db) return memory.get(storeName)?.get(key) ?? null;
  const transaction = db.transaction(storeName, 'readonly');
  return requestResult(transaction.objectStore(storeName).get(key));
}

export async function putRecord(storeName, value) {
  const db = await openDatabase();
  if (!db) {
    const store = memory.get(storeName);
    let key = memoryKey(storeName, value);
    if (key === undefined && STORE_SCHEMA[storeName]?.autoIncrement) key = Math.max(0, ...store.keys()) + 1;
    store.set(key, { ...value, [STORE_SCHEMA[storeName]?.keyPath]: key });
    return key;
  }
  const transaction = db.transaction(storeName, 'readwrite');
  const key = await requestResult(transaction.objectStore(storeName).put(value));
  return key;
}

export async function deleteRecord(storeName, key) {
  const db = await openDatabase();
  if (!db) return memory.get(storeName)?.delete(key) || false;
  const transaction = db.transaction(storeName, 'readwrite');
  await requestResult(transaction.objectStore(storeName).delete(key));
  return true;
}

export async function getAllRecords(storeName) {
  const db = await openDatabase();
  if (!db) return [...(memory.get(storeName)?.values() || [])];
  const transaction = db.transaction(storeName, 'readonly');
  return requestResult(transaction.objectStore(storeName).getAll());
}

export async function clearStore(storeName) {
  const db = await openDatabase();
  if (!db) return memory.get(storeName)?.clear();
  const transaction = db.transaction(storeName, 'readwrite');
  await requestResult(transaction.objectStore(storeName).clear());
}

export async function countRecords(storeName) {
  const db = await openDatabase();
  if (!db) return memory.get(storeName)?.size || 0;
  const transaction = db.transaction(storeName, 'readonly');
  return requestResult(transaction.objectStore(storeName).count());
}

export async function getAllStores() {
  const result = {};
  for (const name of Object.keys(STORE_SCHEMA)) result[name] = await getAllRecords(name);
  return result;
}
