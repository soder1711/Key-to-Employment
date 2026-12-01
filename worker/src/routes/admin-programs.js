import {
  handleAdminCreateProgram,
  handleAdminDeleteProgram,
  handleAdminListPrograms,
  handleAdminReactivateProgram,
  handleAdminUpdateProgram,
} from '../api.js';

export async function routeAdminProgramRequest(request, env, session, url) {
  if (url.pathname === '/api/admin/programs' && request.method === 'GET') {
    return await handleAdminListPrograms(env, session);
  }
  if (url.pathname === '/api/admin/programs' && request.method === 'POST') {
    return await handleAdminCreateProgram(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/programs/update' && request.method === 'POST') {
    return await handleAdminUpdateProgram(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/programs/delete' && request.method === 'POST') {
    return await handleAdminDeleteProgram(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/programs/reactivate' && request.method === 'POST') {
    return await handleAdminReactivateProgram(env, session, await request.json());
  }
  return null;
}
