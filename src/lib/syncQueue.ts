/**
 * Offline-safe saving. Every screen already keeps its data on this computer first;
 * this queue makes sure the copy in the database is not lost when the internet is down.
 * A write that cannot reach the database is kept here and retried when the connection returns.
 */
export type SyncKind = 'insert' | 'upsert' | 'update';
export interface SyncOp {
  id: string;
  table: string;
  kind: SyncKind;
  payload: unknown;
  /** For updates: the column/value pairs that pick the row, e.g. { id: 'abc' } */
  match?: Record<string, string | number>;
  at: number;
}
export type Executor = (op: SyncOp) => Promise<{ error: { message: string } | null }>;

const KEY = 'clinicpulse_sync_queue_v1';
const FAILED_KEY = 'clinicpulse_sync_failed_v1';

const memory: Record<string, string> = {};
const store = {
  get: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : memory[k] ?? null),
  set: (k: string, v: string) => { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); else memory[k] = v; }
};

const read = (k: string): SyncOp[] => {
  try { return JSON.parse(store.get(k) || '[]'); } catch { return []; }
};
const write = (k: string, ops: SyncOp[]) => {
  try { store.set(k, JSON.stringify(ops)); } catch { /* storage full: nothing more we can do */ }
};

export const pendingCount = () => read(KEY).length;
export const failedOps = () => read(FAILED_KEY);

/** True for "could not reach the server" errors, which are worth retrying later. */
export const isNetworkError = (message: string) =>
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|offline/i.test(message);

const listeners = new Set<() => void>();
export const onQueueChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const notify = () => listeners.forEach(fn => fn());

let flushing = false;

/** Sends queued writes in order. Stops at the first network failure; drops writes the database rejects. */
export const flushQueue = async (exec: Executor): Promise<void> => {
  if (flushing) return;
  flushing = true;
  try {
    let ops = read(KEY);
    while (ops.length > 0) {
      const op = ops[0];
      let error: { message: string } | null = null;
      try { ({ error } = await exec(op)); } catch (e: any) { error = { message: e?.message || 'network error' }; }
      if (error && isNetworkError(error.message)) break; // still offline: try again later
      if (error) write(FAILED_KEY, [...read(FAILED_KEY), op].slice(-50)); // rejected by the database: keep for inspection
      ops = ops.slice(1);
      write(KEY, ops);
    }
  } finally {
    flushing = false;
    notify();
  }
};

const defaultExec: Executor = async (op) => {
  const { supabase } = await import('./supabase');
  const t: any = supabase.from(op.table);
  if (op.kind === 'insert') return t.insert(op.payload);
  if (op.kind === 'upsert') return t.upsert(op.payload);
  let q = t.update(op.payload);
  for (const [col, val] of Object.entries(op.match || {})) q = q.eq(col, val);
  return q;
};

/** Saves to the database now if online; otherwise (or on a network failure) queues it for later. */
export const syncWrite = (table: string, kind: SyncKind, payload: unknown, match?: Record<string, string | number>): void => {
  const op: SyncOp = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, table, kind, payload, match, at: Date.now() };
  write(KEY, [...read(KEY), op]); // always queue first, so nothing is lost if the tab closes mid-request
  notify();
  if (typeof navigator === 'undefined' || navigator.onLine) void flushQueue(defaultExec);
};

/** Call once at startup: retries on reconnect, on tab focus and every minute. */
export const startSync = () => {
  if (typeof window === 'undefined') return;
  const run = () => { if (navigator.onLine && pendingCount() > 0) void flushQueue(defaultExec); };
  window.addEventListener('online', run);
  window.addEventListener('focus', run);
  window.setInterval(run, 60_000);
  run();
};
