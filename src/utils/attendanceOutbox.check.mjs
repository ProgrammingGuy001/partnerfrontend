// node src/utils/attendanceOutbox.check.mjs
// Only the pure ordering/retry logic; IndexedDB needs a browser.
import assert from 'node:assert/strict';
import { register } from 'node:module';
// stub the alias import so the module loads outside Vite
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>s==='@api/dashboardApi'?{url:'data:text/javascript,export const dashboardApi={}',shortCircuit:true}:n(s,c);`));
const { flushEntries } = await import('./attendanceOutbox.js');

const mk = (...ids) => ids.map((id, i) => ({ id, queuedAt: i, attendanceType: 'check_in' }));
const run = async (entries, send) => {
  const left = new Set(entries.map((e) => e.id));
  const res = await flushEntries(entries, send, async (id) => left.delete(id));
  return { ...res, left: [...left] };
};

let r = await run(mk('a', 'b'), async () => {});
assert.deepEqual(r.sent, ['a', 'b']); assert.deepEqual(r.left, []);

r = await run(mk('a', 'b', 'c'), async () => { throw { message: 'Connection lost' }; });
assert.deepEqual(r.sent, []); assert.deepEqual(r.left, ['a', 'b', 'c']); // stopped at first network failure

let n = 0;
r = await run(mk('a', 'b', 'c'), async () => { if (++n === 1) throw { status: 409, message: 'dup' }; if (n === 2) throw { status: 500 }; });
assert.deepEqual(r.rejected.map((x) => x.id), ['a']); assert.deepEqual(r.sent, []); assert.deepEqual(r.left, ['b', 'c']);

r = await run(mk('a', 'b'), async () => { throw { status: 401 }; });
assert.deepEqual(r.left, ['a', 'b']);
console.log('attendanceOutbox ok');
