import {
  handleAdminGetAllTasks,
  handleAdminGetTask,
  handleAdminUpdateProgress,
} from '../api.js';

export async function routeAdminTaskRequest(request, env, session, url) {
  if (url.pathname === '/api/admin/tasks' && request.method === 'GET') {
    return await handleAdminGetAllTasks(env, session, url);
  }
  if (/^\/api\/admin\/tasks\/\d+$/.test(url.pathname) && request.method === 'GET') {
    const taskId = parseInt(url.pathname.split('/').pop(), 10);
    return await handleAdminGetTask(env, session, taskId);
  }
  if (url.pathname === '/api/admin/progress' && request.method === 'POST') {
    return await handleAdminUpdateProgress(env, session, await request.json());
  }
  return null;
}
