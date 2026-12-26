import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/rollup.js';

const call = async (body, method = 'POST') => {
  const response = await onRequest({
    request: new Request('http://x/api/rollup', {
      method,
      body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
  });
  return { status: response.status, body: await response.json() };
};
const row = (label, parent = null, value = 0) => ({ label, parent, value });

test('rolls values up through every level, in any row order', async () => {
  const { status, body } = await call({ rows: [row('c', 'b', 5), row('b', 'a', 2), row('a'), row('d', 'a', -3)] });
  assert.equal(status, 200);
  assert.equal(body.total, 4);
  assert.equal(body.tree[0].children[0].total, 7);
});

for (const [code, rows] of Object.entries({
  invalid_rows: [],
  too_many_rows: Array.from({ length: 101 }, (_, i) => row(`r${i}`)),
  invalid_label: [row(' ')],
  duplicate_label: [row('a'), row('a')],
  invalid_value: [row('a', null, '5')],
  invalid_parent: [row('a', 3)],
  unknown_parent: [row('a', 'zzz')],
  cycle: [row('ok'), row('a', 'b'), row('b', 'a')],
})) {
  test(`422 ${code}`, async () => {
    const { status, body } = await call({ rows });
    assert.equal(status, 422);
    assert.equal(body.error.code, code);
  });
}

test('rejects null rows, null body, bad JSON, big bodies and GET', async () => {
  assert.equal((await call({ rows: [null] })).status, 422);
  assert.equal((await call('null')).status, 422);
  assert.equal((await call('{')).status, 400);
  assert.equal((await call('x'.repeat(20_001))).status, 413);
  assert.equal((await call(null, 'GET')).status, 405);
});
