/**
 * Çevrimdışı yazma kuyruğu.
 *
 * Ağ yokken yapılan yazma işlemleri (not, görev, mesaj) IndexedDB'de bekletilir;
 * bağlantı geri geldiğinde sırayla gönderilir. Kuyruk yalnızca tarayıcıda tutulur.
 */

export type QueuedOp =
  | { id: string; kind: 'task.create'; at: number; payload: { title: string; description?: string; priority?: string; dueDate?: string | null } }
  | { id: string; kind: 'message.send'; at: number; payload: { recipientId: string | null; body: string } }
  | { id: string; kind: 'todo.add'; at: number; payload: { title: string; dueDate?: string | null } };

const DB_NAME = 'ortak-alan-offline';
const STORE = 'queue';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB yok'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB açılamadı'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let request: IDBRequest<T> | void;
    try {
      request = fn(store);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(request && 'result' in request ? request.result : undefined);
    tx.onerror = () => reject(tx.error ?? new Error('Kuyruk işlemi başarısız'));
    tx.onabort = () => reject(tx.error ?? new Error('Kuyruk işlemi iptal'));
  });
}

export async function enqueue(op: QueuedOp): Promise<void> {
  await withStore('readwrite', (store) => store.put(op));
}

export async function listQueue(): Promise<QueuedOp[]> {
  const rows = await withStore<QueuedOp[]>('readonly', (store) => store.getAll());
  return (rows ?? []).sort((a, b) => a.at - b.at);
}

export async function removeFromQueue(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id));
}

export async function queueSize(): Promise<number> {
  const rows = await listQueue();
  return rows.length;
}

/**
 * Kuyruğu boşaltır. `send` başarısız olursa (ağ hâlâ yok) işlem kuyrukta kalır
 * ve döngü durur; sonraki denemede yeniden gönderilir.
 */
export async function flushQueue(
  send: (op: QueuedOp) => Promise<boolean>,
): Promise<{ sent: number; remaining: number }> {
  const ops = await listQueue();
  let sent = 0;
  for (const op of ops) {
    const ok = await send(op).catch(() => false);
    if (!ok) break;
    await removeFromQueue(op.id);
    sent += 1;
  }
  const remaining = (await listQueue()).length;
  return { sent, remaining };
}

export function newOpId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
