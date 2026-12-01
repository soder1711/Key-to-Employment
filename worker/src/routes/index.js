import { routeAdminEmployeeRequest } from './admin-employees.js';
import { routeAdminProgramRequest } from './admin-programs.js';
import { routeAdminTaskRequest } from './admin-tasks.js';
import { routeScheduleRequest } from './schedule.js';
import { routeUserRequest } from './user.js';

const routeHandlers = [
  routeUserRequest,
  routeAdminTaskRequest,
  routeAdminProgramRequest,
  routeAdminEmployeeRequest,
  routeScheduleRequest,
];

export async function routeApiRequest(request, env, session, url, employee) {
  for (const routeHandler of routeHandlers) {
    const response = await routeHandler(request, env, session, url, employee);
    if (response !== null) return response;
  }
  return null;
}
