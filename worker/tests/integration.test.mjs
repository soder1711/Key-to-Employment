import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';
import { createSession } from '../src/session.js';

function makeEnv(employee) {
  const secret = 'integration-test-secret';
  return {
    secret,
    cookieEmployeeId: 7,
    env: {
      FRONTEND_URL: 'https://frontend.example',
      SESSION_SECRET: secret,
      DB: {
        prepare: sql => ({
          bind: () => ({
            first: async () => employee
              ? { employee_id: 7, email: employee.email, is_active: employee.isActive, is_admin: employee.isAdmin }
              : null,
            all: async () => ({ results: [] }),
          }),
        }),
      },
    },
  };
}

test('integration: anonymous API requests receive a 401', async () => {
  const { env } = makeEnv(null);
  const response = await worker.fetch(new Request('https://worker.example/api/me'), env);
  assert.equal(response.status, 401);
});

test('integration: active viewer can access read-only schedule data', async () => {
  const setup = makeEnv({ email: 'viewer@example.com', isActive: 1, isAdmin: 0 });
  const cookie = await createSession({ employeeId: 7, isAdmin: false }, setup.secret);
  const response = await worker.fetch(new Request('https://worker.example/api/schedule/history', {
    headers: { Cookie: `session=${cookie}`, Origin: 'https://frontend.example' },
  }), setup.env);
  assert.equal(response.status, 200);
});

test('integration: inactive employee sessions are rejected', async () => {
  const setup = makeEnv({ email: 'inactive@example.com', isActive: 0, isAdmin: 0 });
  const cookie = await createSession({ employeeId: 7, isAdmin: false }, setup.secret);
  const response = await worker.fetch(new Request('https://worker.example/api/me', {
    headers: { Cookie: `session=${cookie}`, Origin: 'https://frontend.example' },
  }), setup.env);
  assert.equal(response.status, 401);
});

test('integration: viewer writes are forbidden without querying route logic', async () => {
  const setup = makeEnv({ email: 'viewer@example.com', isActive: 1, isAdmin: 0 });
  const cookie = await createSession({ employeeId: 7, isAdmin: false }, setup.secret);
  const response = await worker.fetch(new Request('https://worker.example/api/admin/schedule/delete', {
    method: 'POST',
    headers: {
      Cookie: `session=${cookie}`,
      Origin: 'https://frontend.example',
      'Content-Type': 'application/json',
    },
    body: '{"sessionId":1}',
  }), setup.env);
  assert.equal(response.status, 403);
});

test('integration: untrusted state-changing origins are blocked', async () => {
  const setup = makeEnv({ email: 'admin@example.com', isActive: 1, isAdmin: 1 });
  const cookie = await createSession({ employeeId: 7, isAdmin: true }, setup.secret);
  const response = await worker.fetch(new Request('https://worker.example/api/admin/schedule/delete', {
    method: 'POST',
    headers: {
      Cookie: `session=${cookie}`,
      Origin: 'https://attacker.example',
      'Content-Type': 'application/json',
    },
    body: '{"sessionId":1}',
  }), setup.env);
  assert.equal(response.status, 403);
});
