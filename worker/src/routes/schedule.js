import {
  handleAdminAssignSession,
  handleAdminCopyScheduleWeek,
  handleAdminDeleteSession,
  handleAdminGetSchedule,
  handleAdminGetTimetable,
  handleAdminMonthlySessions,
  handleAdminMonthlySummary,
  handleAdminQuarterlySummary,
  handleAdminRecurringTimetable,
  handleAdminReassignSession,
  handleAdminSessionStatus,
  handleAdminSetTarget,
  handleAdminSetWeeklyTimetable,
  handleAdminUpdateSession,
  handleAdminCloneSession,
  handleGetMySchedule,
  handleGetScheduleHistory,
} from '../api.js';

export async function routeScheduleRequest(request, env, session, url) {
  if (url.pathname === '/api/schedule/history' && request.method === 'GET') {
    return await handleGetScheduleHistory(env, url);
  }
  if (url.pathname === '/api/schedule/monthly' && request.method === 'GET') {
    return await handleAdminMonthlySummary(env, session, url);
  }
  if (url.pathname === '/api/schedule' && request.method === 'GET') {
    return await handleGetMySchedule(env, session, url);
  }
  if (url.pathname === '/api/admin/schedule' && request.method === 'GET') {
    return await handleAdminGetSchedule(env, session, url);
  }
  if (url.pathname === '/api/admin/schedule/assign' && request.method === 'POST') {
    return await handleAdminAssignSession(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/update' && request.method === 'POST') {
    return await handleAdminUpdateSession(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/clone' && request.method === 'POST') {
    return await handleAdminCloneSession(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/copy-week' && request.method === 'POST') {
    return await handleAdminCopyScheduleWeek(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/weekly-timetable' && request.method === 'POST') {
    return await handleAdminSetWeeklyTimetable(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/timetable' && request.method === 'GET') {
    return await handleAdminGetTimetable(env, session);
  }
  if (url.pathname === '/api/admin/schedule/timetable' && request.method === 'POST') {
    return await handleAdminRecurringTimetable(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/reassign' && request.method === 'POST') {
    return await handleAdminReassignSession(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/status' && request.method === 'POST') {
    return await handleAdminSessionStatus(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/delete' && request.method === 'POST') {
    return await handleAdminDeleteSession(env, session, await request.json());
  }
  if (url.pathname === '/api/admin/schedule/monthly' && request.method === 'GET') {
    return await handleAdminMonthlySummary(env, session, url);
  }
  if (url.pathname === '/api/admin/schedule/quarterly' && request.method === 'GET') {
    return await handleAdminQuarterlySummary(env, session, url);
  }
  if (url.pathname === '/api/admin/schedule/monthly/sessions' && request.method === 'GET') {
    return await handleAdminMonthlySessions(env, session, url);
  }
  if (url.pathname === '/api/admin/schedule/target' && request.method === 'POST') {
    return await handleAdminSetTarget(env, session, await request.json());
  }
  return null;
}
