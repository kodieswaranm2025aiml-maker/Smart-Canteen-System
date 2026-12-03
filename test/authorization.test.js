const test = require('node:test');
const assert = require('node:assert/strict');
const { requireAdmin, requireStudent } = require('../middleware/auth');

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('only admin role passes the authorization guard', () => {
  const adminRes = response();
  let continued = false;
  requireAdmin({ user: { role: 'admin' } }, adminRes, () => { continued = true; });
  assert.equal(continued, true);

  for (const user of [{ role: 'student' }, null]) {
    const res = response();
    requireAdmin({ user }, res, () => assert.fail('non-admin request must not continue'));
    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /Administrator/);
  }
});

test('student-only operations reject administrator accounts', () => {
  const res = response();
  requireStudent({ user: { role: 'admin' } }, res, () => assert.fail('admin must not enter student checkout'));
  assert.equal(res.statusCode, 403);
});
