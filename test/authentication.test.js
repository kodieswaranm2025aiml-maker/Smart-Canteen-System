const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = 'test-only-secret-that-is-never-used-outside-tests';
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('authentication rejects missing bearer credentials', async () => {
  const res = response();
  await authenticate({ get: () => undefined }, res, () => assert.fail('must not authenticate'));
  assert.equal(res.statusCode, 401);
});

test('authentication verifies token and resolves only the safe account', async () => {
  const originalFindById = User.findById;
  const account = { _id: '507f1f77bcf86cd799439011', name: 'Student', email: 'student@example.test', role: 'student' };
  User.findById = () => ({ select: async () => account });
  try {
    const token = jwt.sign({ sub: account._id }, process.env.JWT_SECRET, { expiresIn: '1m' });
    const req = { get: name => name === 'authorization' ? `Bearer ${token}` : undefined };
    const res = response();
    let continued = false;
    await authenticate(req, res, () => { continued = true; });
    assert.equal(continued, true);
    assert.equal(req.user, account);
  } finally {
    User.findById = originalFindById;
  }
});
