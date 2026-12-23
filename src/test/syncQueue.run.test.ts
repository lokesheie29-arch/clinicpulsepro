import { describe, it, expect } from 'vitest';
import { flushQueue, isNetworkError, pendingCount, failedOps, syncWrite, type SyncOp } from '../lib/syncQueue';

describe('offline sync queue', () => {
  it('recognises network failures', () => {
    expect(isNetworkError('TypeError: Failed to fetch')).toBe(true);
    expect(isNetworkError('duplicate key value violates unique constraint')).toBe(false);
  });

  it('keeps writes while offline, then sends them in order when the connection returns', async () => {
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true }); // offline: syncWrite only queues
    syncWrite('medicines', 'insert', { id: 'm1' });
    syncWrite('medicines', 'update', { stock: 4 }, { id: 'm1' });
    expect(pendingCount()).toBe(2);

    const sent: string[] = [];
    await flushQueue(async (op: SyncOp) => { sent.push(`${op.kind}:${op.table}`); return { error: null }; });
    expect(sent).toEqual(['insert:medicines', 'update:medicines']);
    expect(pendingCount()).toBe(0);
  });

  it('stops at a network error and keeps the rest; drops writes the database rejects', async () => {
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    syncWrite('a', 'insert', { n: 1 });
    syncWrite('b', 'insert', { n: 2 });
    await flushQueue(async () => ({ error: { message: 'Failed to fetch' } }));
    expect(pendingCount()).toBe(2);

    await flushQueue(async (op: SyncOp) => op.table === 'a' ? { error: { message: 'new row violates row-level security' } } : { error: null });
    expect(pendingCount()).toBe(0);
    expect(failedOps().map(o => o.table)).toEqual(['a']);
  });
});
