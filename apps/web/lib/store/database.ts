import type { Workspace } from '../finance/types';

/**
 * Everything lives in IndexedDB, in this browser only. The workspace is one
 * record, so a change is saved completely or not at all.
 */
const NAME = 'ai-cfo';
const STORE = 'data';
const WORKSPACE = 'workspace';
const API_KEY = 'api-key';

const request = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('The browser storage failed.'));
  });

let connection: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => {
      r.result.onclose = () => (connection = null);
      resolve(r.result);
    };
    r.onerror = () => reject(r.error ?? new Error('The browser storage could not be opened.'));
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const tx = (await open()).transaction(STORE, mode);
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Saving was interrupted.'));
  });
  // Handled below; without this a failing `run` would report it twice.
  done.catch(() => undefined);
  try {
    const result = await run(tx.objectStore(STORE));
    await done;
    return result;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // It had already ended.
    }
    throw error;
  }
}

export const loadWorkspace = () =>
  transact('readonly', (s) => request<Workspace | undefined>(s.get(WORKSPACE)));

/**
 * Changes the stored workspace, not the copy on screen, so that two open tabs
 * cannot undo each other's work.
 */
export const changeWorkspace = (change: (current: Workspace | undefined) => Workspace) =>
  transact('readwrite', async (s) => {
    const next = change(await request<Workspace | undefined>(s.get(WORKSPACE)));
    await request(s.put(next, WORKSPACE));
    return next;
  });

export const loadApiKey = () =>
  transact('readonly', (s) => request<string | undefined>(s.get(API_KEY)));
export const saveApiKey = (key: string | null) =>
  transact('readwrite', async (s) => {
    await (key ? request(s.put(key, API_KEY)) : request(s.delete(API_KEY)));
  });

export const eraseEverything = () =>
  transact('readwrite', async (s) => {
    await request(s.clear());
  });
