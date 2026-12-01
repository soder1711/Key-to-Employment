import { handleLogin, handleCallback, handleLogout } from './auth.js';
import { getEmployeeAuth } from './db.js';
import { parseCookies, readSession, buildSetCookie } from './session.js';
import { routeApiRequest } from './routes/index.js';

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': new URL(env.FRONTEND_URL).origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function jsonResponse(body, status, env, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(env), 'Content-Type': 'application/json', ...extraHeaders },
  });
}

async function handleProtectedRequest(request, env, url, session) {
  const currentSession = { ...session };
  const employee = await getEmployeeAuth(env.DB, session.employeeId);
  if (!employee || !employee.is_active) {
    return jsonResponse({ error: 'Unauthorized' }, 401, env, {
      'Set-Cookie': buildSetCookie('session', '', { maxAge: 0, sameSite: 'None' }),
    });
  }

  currentSession.email = employee.email;
  currentSession.isAdmin = employee.is_admin === 1;

  if (request.method !== 'GET' && !currentSession.isAdmin) {
    return jsonResponse({ error: 'Forbidden' }, 403, env);
  }

  const response = await routeApiRequest(request, env, currentSession, url, employee);
  return response ?? new Response('Not found', { status: 404 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const allowedOrigin = new URL(env.FRONTEND_URL).origin;

    if (request.method === 'OPTIONS') {
      if (origin !== allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    if (request.method !== 'GET') {
      if (origin !== allowedOrigin) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
        return new Response(JSON.stringify({ error: 'Expected application/json' }), {
          status: 415,
          headers: { ...corsHeaders(env), 'Content-Type': 'application/json' },
        });
      }
    }

    if (url.pathname === '/auth/google') return handleLogin(request, env);
    if (url.pathname === '/auth/google/callback') return handleCallback(request, env);
    if (url.pathname === '/auth/logout') return handleLogout(env);

    const cookies = parseCookies(request.headers.get('Cookie'));
    const session = await readSession(cookies.session, env.SESSION_SECRET);
    if (!session) return jsonResponse({ error: 'Unauthorized' }, 401, env);

    try {
      const response = await handleProtectedRequest(request, env, url, session);
      const headers = new Headers(response.headers);
      Object.entries(corsHeaders(env)).forEach(([key, value]) => headers.set(key, value));
      return new Response(response.body, { status: response.status, headers });
    } catch (err) {
      console.error(err);
      return jsonResponse({ error: 'Internal error' }, 500, env);
    }
  },
};
