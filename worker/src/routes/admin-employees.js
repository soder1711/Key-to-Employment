import {
  handleAdminCreateEmployee,
  handleAdminDeactivateEmployee,
  handleAdminListEmployees,
  handleAdminReactivateEmployee,
  handleAdminUpdateEmployee,
} from '../api.js';

export async function routeAdminEmployeeRequest(request, env, session, url) {
  if (url.pathname === '/api/admin/employees' && request.method === 'GET') {
    return await handleAdminListEmployees(env, session);
  }
  if (url.pathname === '/api/admin/employees' && request.method === 'POST') {
    return await handleAdminCreateEmployee(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/employees/update' && request.method === 'POST') {
    return await handleAdminUpdateEmployee(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/employees/deactivate' && request.method === 'POST') {
    return await handleAdminDeactivateEmployee(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/employees/reactivate' && request.method === 'POST') {
    return await handleAdminReactivateEmployee(env, session, await request.json());
  }
  return null;
}
