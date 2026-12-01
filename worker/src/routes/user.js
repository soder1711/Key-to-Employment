import { handleGetMyTasks, handleGetTask, handleUpdateProgress } from '../api.js';

export async function routeUserRequest(request, env, session, url, employee) {
  /**
   * @api {get} /api/me Get current user
   * @apiName GetCurrentUser
   * @apiGroup Users
   * @apiHeader {String} Cookie Encrypted session cookie.
   * @apiSuccess {String} email Signed-in employee email.
   * @apiSuccess {Number} employeeId Employee identifier.
   * @apiSuccess {Boolean} isAdmin Whether the employee is an administrator.
   * @apiSuccess {String} [picture] Google profile picture URL.
   * @apiError 401 Unauthorized or inactive employee.
   */
  if (url.pathname === '/api/me' && request.method === 'GET') {
    return Response.json({
      email: session.email,
      employeeId: session.employeeId,
      isAdmin: session.isAdmin,
      picture: employee.picture_url ?? null,
    });
  }
  if (url.pathname === '/api/me/tasks' && request.method === 'GET') {
    return await handleGetMyTasks(env, session);
  }
  if (/^\/api\/tasks\/\d+$/.test(url.pathname) && request.method === 'GET') {
    const taskId = parseInt(url.pathname.split('/').pop(), 10);
    return await handleGetTask(env, session, taskId);
  }
  if (url.pathname === '/api/progress' && request.method === 'POST') {
    return await handleUpdateProgress(env, session, await request.json());
  }
  return null;
}
