// ================= Schedule feature (dates & state) =================

let scheduleWeekStart = null;
let scheduleLoaded = false;
let weeklyTimetableEnabled = false;
let monthCursor = (() => {
  const [year, month] = todayISO().split('-').map(Number);
  return { year, month };
})();
let monthlySummaryLoaded = false;
let adminPrograms = [];
let adminEmployees = [];
let sessionById = new Map();
let sessionByOccurrence = new Map();
let recurringEntries = [];
let scheduleViewMode = 'timetable';
let modalEmployeeId = null;
let modalDate = null;
let currentSession = null;

function mondayOf(dateStr) {
  const base = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : todayISO();
  const d = new Date(base + 'T00:00:00Z');
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return d.toISOString().slice(0, 10);
}

function shiftISO(iso, days) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function fmtTime(time) { return time ? String(time).slice(0, 5) : '—'; }
function fmtTimeRange(start, end) {
  const range = `${fmtTime(start)}${end ? `–${fmtTime(end)}` : ''}`;
  return start && end && String(end).slice(0, 5) < String(start).slice(0, 5)
    ? `${range} ${t('schedule.nextDay')}`
    : range;
}

function fmtShort(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  return `${d.getUTCDate()} ${monthName(d.getUTCMonth())}`;
}

function fmtCellDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const today = iso === todayISO() ? ` · ${t('common.today')}` : '';
  return `${dayName(d.getUTCDay())} ${d.getUTCDate()} ${monthName(d.getUTCMonth())}${today}`;
}

function fmtDayHeader(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  return `<span class="day-name">${dayName(d.getUTCDay())}</span>` +
         `<span class="day-num">${d.getUTCDate()}</span>` +
         `<span class="day-mon">${monthName(d.getUTCMonth())}</span>`;
}

// ---------- View switching ----------

function switchView(view) {
  const showTasks = view === 'tasks';
  const showSchedule = view === 'schedule';
  const showPlan = view === 'plan';
  const showMonthlySummary = view === 'monthly-summary';
  const showQuarterlyReport = view === 'quarterly-report' && currentUser?.isAdmin;
  const showHistory = view === 'history';
  const showStaff = view === 'staff' && currentUser?.isAdmin;

  document.getElementById('nav-tasks').classList.toggle('active', showTasks);
  document.getElementById('nav-schedule').classList.toggle('active', showSchedule);
  document.getElementById('nav-plan').classList.toggle('active', showPlan);
  document.getElementById('nav-monthly').classList.toggle('active', showMonthlySummary);
  document.getElementById('nav-quarterly').classList.toggle('active', showQuarterlyReport);
  document.getElementById('nav-history').classList.toggle('active', showHistory);
  document.getElementById('nav-staff').classList.toggle('active', showStaff);

  document.getElementById('my-tasks-section').style.display = showTasks ? 'block' : 'none';
  document.getElementById('schedule-section').style.display = showSchedule ? 'block' : 'none';
  document.getElementById('plan-section').style.display =
    showPlan ? 'block' : 'none';
  document.getElementById('monthly-summary-section').style.display =
    showMonthlySummary ? 'block' : 'none';
  document.getElementById('quarterly-report-section').style.display =
    showQuarterlyReport ? 'block' : 'none';
  document.getElementById('history-section').style.display = showHistory ? 'block' : 'none';
  document.getElementById('staff-section').style.display = showStaff ? 'block' : 'none';
  const container = document.querySelector('.container');
  container.classList.toggle('schedule-workspace', showSchedule);
  container.classList.toggle('monthly-summary-workspace', showMonthlySummary || showQuarterlyReport);
  container.classList.toggle('plan-page-workspace', showPlan);

  if (showPlan && !planLoaded) initPlan();
  if (showMonthlySummary) {
    monthlySummaryLoaded = true;
    loadMonthlySummary();
  }
  if (showQuarterlyReport) initQuarterlyReport();
  if (showHistory) loadHistory(1);
  if (showStaff) loadStaffDirectory();
  if (showTasks) loadMyTasks();
  if (showSchedule) {
    if (!scheduleLoaded) {
      scheduleWeekStart = mondayOf();
      scheduleViewMode = currentUser?.isAdmin ? 'timetable' : 'dated';
      scheduleLoaded = true;
    }
    loadSchedule();
  }
}

function loadSchedule() {
  const isAdmin = currentUser?.isAdmin;
  setScheduleMode(scheduleViewMode, false);
  document.getElementById('schedule-mode-switch').style.display = currentUser ? 'flex' : 'none';
  document.getElementById('schedule-tools').style.display = isAdmin ? 'block' : 'none';
  document.getElementById('schedule-template-disable').style.display =
    isAdmin && weeklyTimetableEnabled ? 'inline-block' : 'none';
  document.getElementById('schedule-series-tools').style.display = isAdmin ? 'block' : 'none';
  document.getElementById('schedule-timetable-hint').textContent =
    t(isAdmin ? 'schedule.timetableHint' : 'schedule.timetableViewerHint');
  document.getElementById('admin-schedule-hint').textContent =
    t(isAdmin ? 'schedule.adminHint' : 'schedule.viewerHint');
  document.getElementById('admin-schedule-hint').style.display = 'block';
  document.getElementById('admin-schedule-wrap').style.display = 'block';
  loadAdminSchedule();
}

function renderMonthProgress(summary, label) {
  if (!summary) return '';
  const earned = Number(summary.completed_points || 0);
  const estimated = Number(summary.estimated_points || 0);
  const target = Number(summary.target_points || 0);
  const pct = target > 0 ? Math.min(100, (earned / target) * 100) : 0;
  const excess = target > 0 ? Math.max(0, earned - target) : 0;
  const labelTxt = label ? `${label}: ` : '';
  const footer = target > 0
    ? (excess > 0
        ? `<div class="mp-excess">${t('mp.excess', { p: excess.toFixed(1) })}</div>`
        : `<div class="mp-remaining">${t('mp.remaining', { p: (target - earned).toFixed(1) })}</div>`)
    : `<div class="mp-remaining">${t('mp.noTarget')}</div>`;
  return `
    <div class="month-progress">
      <div class="mp-label">${labelTxt}<strong>${earned.toFixed(1)}</strong> / ${target.toFixed(1)} ${t('mp.credited')} ·
        ${t('mp.sessionsDone', { done: summary.completed_sessions || 0, total: summary.total_sessions || 0 })}</div>
      <div class="summary-cell-sub" title="${escapeHtml(t('summary.estimatedHelp'))}">${t('summary.estimated')}: ${estimated.toFixed(1)} ${t('unit.pts')}</div>
      ${progressBar(pct)}
      ${footer}
    </div>`;
}

// ---------- Admin week grid ----------

function slotChipHtml(s) {
  const interactive = currentUser?.isAdmin;
  const tag = interactive ? 'button' : 'span';
  const status = t('status.' + s.status);
  const programName = `${s.program_name}${Number(s.program_is_active) === 0
    ? `, ${t('programs.deletedTag')}` : ''}`;
  const label = t('schedule.openSession', {
    program: programName,
    status,
    date: fmtCellDate(s.session_date),
    time: fmtTimeRange(s.start_time, s.end_time),
    points: Number(s.points).toFixed(1),
    unit: t('unit.pts'),
  });
  const statusCue = s.status === 'completed' ? '✓ ' : s.status === 'cancelled' ? '× ' : '';
  return `
    <${tag} ${interactive ? `type="button" aria-label="${escapeHtml(label)}"` : ''}
          class="slot-chip ${escapeHtml(s.status)}${s.is_sudden ? ' sudden' : ''}${s.is_recurring ? ' recurring' : ''}${interactive ? '' : ' read-only'}"
          data-session-id="${s.session_id ?? ''}"
          data-series-id="${s.recurring_series_id ?? ''}"
          data-occurrence-date="${s.recurrence_date || s.session_date}"
          data-display-date="${s.session_date}" data-recurrence-date="${s.recurrence_date || s.session_date}"
          title="${escapeHtml(s.program_name)} · ${fmtTimeRange(s.start_time, s.end_time)} · ${Number(s.points).toFixed(1)} ${t('unit.pts')} · ${escapeHtml(status)}">
      <span>${escapeHtml(s.program_code)}${s.start_time || s.end_time ? ' ' + escapeHtml(fmtTimeRange(s.start_time, s.end_time)) : ''}${scheduleBadge(s)}${deletedProgramBadge(s)}</span>
      <span class="slot-status" ${interactive ? 'aria-hidden="true"' : ''}>${statusCue}${escapeHtml(status)}</span>
    </${tag}>`;
}

async function loadAdminSchedule() {
  const error = document.getElementById('schedule-error');
  try {
    const res = await api(`/api/admin/schedule?start=${scheduleWeekStart}`);
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    const data = await res.json();
    scheduleWeekStart = data.weekStart;
    weeklyTimetableEnabled = !!data.weeklyTimetableEnabled;
    document.getElementById('schedule-template-disable').style.display =
      weeklyTimetableEnabled ? 'inline-block' : 'none';
    adminPrograms = data.programs;
    adminEmployees = data.employees;
    sessionById = new Map(data.sessions.map(s => [s.session_id, s]));
    sessionByOccurrence = new Map(data.sessions.filter(s => s.is_recurring)
      .map(s => [`${s.recurring_series_id}:${s.recurrence_date || s.session_date}`, s]));
    if (scheduleViewMode === 'timetable') {
      if (currentUser?.isAdmin) await loadTimetableEditor();
      else renderTimetableEntries();
    }

    document.getElementById('schedule-week-label').textContent =
      `${fmtShort(data.dates[0])} – ${fmtShort(data.dates[6])}`;
    error.style.display = 'none';

    document.getElementById('admin-schedule-grid').innerHTML = renderScheduleGrid(data.dates, data.employees, data.sessions);
  } catch (err) {
    error.textContent = t('schedule.loadError', { msg: err.message });
    error.style.display = 'block';
  }
}

function timetableChipHtml(entry) {
  const effective = t(entry.effective_from > todayISO() ? 'schedule.upcomingFrom' : 'schedule.effectiveFrom', { date: entry.effective_from });
  const dates = t('schedule.ruleDates', { start: entry.start_date, end: entry.end_date || t('schedule.noEnd') });
  return `<button type="button" class="slot-chip recurring timetable-chip${entry.is_sudden ? ' sudden' : ''}"
    data-timetable-edit="${entry.series_id}">
    <span>${escapeHtml(entry.program_name)}${deletedProgramBadge(entry)} · ${escapeHtml(fmtTimeRange(entry.start_time, entry.end_time))}</span>
    <span class="mini-tag weekly-tag">${escapeHtml(t('schedule.weekly'))}</span>
    <small>${escapeHtml(dates)}</small><small>${escapeHtml(effective)}</small>
  </button>`;
}

function renderScheduleGrid(columns, employees, entries, timetable = false) {
  const byEmployee = new Map();
  for (const entry of entries) {
    const employeeIds = timetable ? [null] : (entry.employee_ids?.length
      ? entry.employee_ids : entry.employee_id == null ? [null] : [entry.employee_id]);
    for (const employeeId of employeeIds) {
      if (!byEmployee.has(employeeId)) byEmployee.set(employeeId, new Map());
      const column = timetable ? Number(entry.weekday) : entry.session_date;
      const days = byEmployee.get(employeeId);
      if (!days.has(column)) days.set(column, []);
      days.get(column).push(entry);
    }
  }
  const rows = timetable ? [] : [...employees];
  if (timetable || byEmployee.has(null)) rows.push({ employee_id: null });
  for (const [employeeId] of byEmployee) {
    if (employeeId !== null && !rows.some(employee => employee.employee_id === employeeId)) {
      const person = entries.flatMap(item => item.assignees || [])
        .find(item => item.employee_id === employeeId);
      rows.push({ employee_id: employeeId, first_name: person?.first_name, last_name: person?.last_name });
    }
  }
  let html = `<thead><tr><th class="sticky-col">${escapeHtml(t('grid.employee'))}</th>`;
  for (const column of columns) {
    const weekday = timetable ? column : new Date(`${column}T00:00:00Z`).getUTCDay();
    const classes = (!timetable && column === todayISO() ? ' today' : '') + (weekday === 0 || weekday === 6 ? ' weekend' : '');
    html += `<th class="day-head${classes}">${timetable ? escapeHtml(dayName(column)) : fmtDayHeader(column)}</th>`;
  }
  html += `<th class="pts-head">${escapeHtml(t(timetable ? 'plan.pointsTotal' : 'grid.pts'))}</th></tr></thead><tbody>`;
  for (const employee of rows) {
    const employeeId = employee.employee_id;
    const name = employeeId === null ? t('person.unassigned') :
      `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || t('modal.employee', { id: employeeId });
    html += `<tr><td class="sticky-col ${employeeId === null ? 'unassigned' : 'emp-cell'}" title="${escapeHtml(employee.email || '')}">${escapeHtml(name)}</td>`;
    let points = 0;
    for (const column of columns) {
      const list = byEmployee.get(employeeId)?.get(column) || [];
      const columnLabel = timetable ? dayName(column) : fmtShort(column);
      if (timetable) list.sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '') || a.series_id - b.series_id);
      points += list.filter(entry => timetable || entry.status === 'completed').reduce((sum, entry) => sum + Number(entry.points), 0);
      html += `<td class="grid-cell${list.length ? ' has' : ''}${!timetable && column === todayISO() ? ' today' : ''}"
        data-label="${escapeHtml(columnLabel)}"
        ${employeeId === null ? '' : `data-employee-id="${employeeId}"`} ${timetable ? `data-weekday="${column}"` : `data-date="${column}"`}>
        ${list.map(timetable ? timetableChipHtml : slotChipHtml).join('')}
        ${!timetable && currentUser?.isAdmin ? `<button type="button" class="grid-add-session"
          aria-label="${escapeHtml(t('schedule.addSessionFor', { employee: name, date: fmtCellDate(column) }))}"
          title="${escapeHtml(t('schedule.addSessionFor', { employee: name, date: fmtCellDate(column) }))}">+</button>` : ''}
        ${timetable ? `<button type="button" class="add-task-btn" data-timetable-add="${column}">${escapeHtml(t('schedule.createEntry'))}</button>` : ''}</td>`;
    }
    html += `<td class="pts-cell" data-label="${escapeHtml(t(timetable ? 'plan.pointsTotal' : 'grid.pts'))}">${timetable || points ? points.toFixed(1) : ''}</td></tr>`;
  }
  return html + '</tbody>';
}

function setScheduleMode(mode, reload = true) {
  scheduleViewMode = mode === 'timetable' ? 'timetable' : 'dated';
  const timetable = scheduleViewMode === 'timetable';
  document.getElementById('schedule-mode-switch').style.display = currentUser ? 'flex' : 'none';
  document.getElementById('dated-schedule-panel').style.display = timetable ? 'none' : 'block';
  document.getElementById('timetable-editor').style.display = timetable ? 'block' : 'none';
  document.querySelector('.container').classList.toggle('schedule-workspace',
    document.getElementById('schedule-section').style.display === 'block');
  for (const value of ['dated', 'timetable']) {
    const button = document.getElementById(`schedule-mode-${value}`);
    button.setAttribute('aria-pressed', String(value === scheduleViewMode));
    button.classList.toggle('ghost', value !== scheduleViewMode);
  }
  if (reload && timetable) loadTimetableEditor();
}

async function loadTimetableEditor() {
  const error = document.getElementById('timetable-editor-error');
  error.style.display = 'none';
  if (!currentUser?.isAdmin) {
    renderTimetableEntries();
    return;
  }
  try {
    await loadRecurringEntries();
    renderTimetableEntries();
    if (typeof planViewMode !== 'undefined' && planViewMode === 'timetable') {
      renderTimetableEntries('plan-timetable-grid');
    }
  } catch (err) {
    document.getElementById('timetable-grid').innerHTML = '';
    error.textContent = t('schedule.loadError', { msg: err.message });
    error.style.display = 'block';
  }
}

async function loadRecurringEntries() {
  const response = await api('/api/admin/schedule/timetable');
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  const data = await response.json();
  recurringEntries = data.entries;
  return recurringEntries;
}

function renderTimetableEntries(targetId = 'timetable-grid') {
  const grid = document.getElementById(targetId);
  if (targetId !== 'timetable-grid') {
    grid.innerHTML = renderScheduleGrid([1, 2, 3, 4, 5, 6, 0], adminEmployees, recurringEntries, true);
    return;
  }
  grid.innerHTML = renderScheduleAssignmentMatrix();
}

function renderScheduleAssignmentMatrix() {
  const interactive = currentUser?.isAdmin;
  const dates = Array.from({ length: 7 }, (_, index) => shiftISO(scheduleWeekStart, index));
  const occurrences = [...sessionByOccurrence.values()]
    .filter(session => session.session_date >= dates[0] && session.session_date <= dates[6])
    .sort((a, b) => a.session_date.localeCompare(b.session_date) ||
      String(a.start_time || '').localeCompare(String(b.start_time || '')) ||
      Number(a.recurring_series_id) - Number(b.recurring_series_id));
  const byDate = new Map(dates.map(date => [date, []]));
  for (const occurrence of occurrences) byDate.get(occurrence.session_date)?.push(occurrence);
  const days = dates.map(date => ({
    date,
    weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
    occurrences: byDate.get(date),
  }));
  const rows = [...adminEmployees];
  if (occurrences.some(occurrence => !occurrence.assignees?.length)) {
    rows.push({ employee_id: null });
  }
  const colspan = day => Math.max(1, day.occurrences.length);
  let html = '<thead><tr><th class="sticky-col" rowspan="2">' +
    escapeHtml(t('grid.employee')) + '</th>';
  for (const day of days) {
    const date = new Date(`${day.date}T00:00:00Z`);
    html += `<th class="assignment-day-head${day.weekday === 0 || day.weekday === 6 ? ' weekend' : ''}" colspan="${colspan(day)}">
      <span>${escapeHtml(dayName(day.weekday))} ${date.getUTCDate()} ${escapeHtml(monthName(date.getUTCMonth()))}</span>
      ${interactive ? `<button type="button" class="add-task-btn" data-timetable-add="${day.weekday}">${escapeHtml(t('schedule.createEntry'))}</button>` : ''}
    </th>`;
  }
  html += `<th class="pts-head" rowspan="2">${escapeHtml(t('plan.pointsTotal'))}</th></tr><tr>`;
  for (const day of days) {
    if (!day.occurrences.length) {
      html += `<th class="assignment-slot-head empty-slot">${escapeHtml(t('schedule.noTaskOnDay'))}</th>`;
      continue;
    }
    for (const occurrence of day.occurrences) {
      const statusClass = occurrence.status === 'cancelled' ? ' cancelled' : '';
      const tag = interactive ? 'button' : 'span';
      html += `<th class="assignment-slot-head${statusClass}" title="${escapeHtml(occurrence.program_name)} · ${fmtTime(occurrence.start_time)} · ${Number(occurrence.points).toFixed(1)} ${t('unit.pts')}">
        <${tag} ${interactive ? `type="button" class="timetable-session" data-timetable-edit="${occurrence.recurring_series_id}"
          data-occurrence-date="${occurrence.recurrence_date || occurrence.session_date}"
          aria-label="${escapeHtml(t('schedule.openSession', {
            program: occurrence.program_name, status: t(`status.${occurrence.status}`),
            date: fmtCellDate(occurrence.session_date),
            time: fmtTimeRange(occurrence.start_time, occurrence.end_time),
            points: Number(occurrence.points).toFixed(1), unit: t('unit.pts'),
          }))}" title="${escapeHtml(t('schedule.timetableEdit'))}"` : 'class="timetable-session read-only"'}>
          <span class="timetable-session-program">${escapeHtml(occurrence.program_name)}</span>
          <span class="timetable-session-meta">${escapeHtml(fmtTimeRange(occurrence.start_time, occurrence.end_time))} · ${Number(occurrence.points).toFixed(1)} ${escapeHtml(t('unit.pts'))}</span>
          ${scheduleBadge(occurrence)}
        </${tag}>
      </th>`;
    }
  }
  html += '</tr></thead><tbody>';
  for (const employee of rows) {
    const employeeId = employee.employee_id;
    const name = employeeId === null ? t('person.unassigned') :
      `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || t('modal.employee', { id: employeeId });
    let points = 0;
    html += `<tr><td class="sticky-col ${employeeId === null ? 'unassigned' : 'emp-cell'}"${interactive ? ` title="${escapeHtml(employee.email || '')}"` : ''}>${escapeHtml(name)}</td>`;
    for (const day of days) {
      if (!day.occurrences.length) {
        html += `<td class="assignment-cell empty-slot" data-label="${escapeHtml(dayName(day.weekday))} ${day.date}"></td>`;
        continue;
      }
      for (const occurrence of day.occurrences) {
        const assigned = occurrence.assignees || [];
        const isAssigned = employeeId === null ? assigned.length === 0 :
          assigned.some(person => Number(person.employee_id) === Number(employeeId));
        if (isAssigned && occurrence.status !== 'cancelled') points += Number(occurrence.points || 0);
        const label = occurrence.status === 'cancelled' ? t('status.cancelled') :
          isAssigned ? employeeId === null ? t('schedule.unassigned') : t('schedule.assigned') : t('schedule.notAssigned');
        const cellLabel = `${dayName(day.weekday)} ${day.date} · ${occurrence.program_name} ${fmtTime(occurrence.start_time)}`;
        html += `<td class="assignment-cell${isAssigned ? ' assigned' : ''}${occurrence.status === 'cancelled' ? ' cancelled' : ''}"
          data-label="${escapeHtml(cellLabel)}" aria-label="${escapeHtml(label)}">
          ${occurrence.status === 'cancelled' ? '—' : isAssigned ? employeeId === null ? `<span class="unassigned-mark">${escapeHtml(t('schedule.unassigned'))}</span>` : '<span class="assignment-mark" aria-hidden="true">✓</span>' : '<span class="assignment-empty" aria-hidden="true">—</span>'}
        </td>`;
      }
    }
    html += `<td class="pts-cell">${points.toFixed(1)}</td></tr>`;
  }
  if (!rows.length) html += `<tr><td class="empty" colspan="${days.reduce((sum, day) => sum + colspan(day), 2)}">${escapeHtml(t('plan.emptyPeople'))}</td></tr>`;
  return html + '</tbody>';
}

function openTaskEditorFromElement(element) {
  if (!currentUser?.isAdmin) return;
  const seriesId = Number(element.dataset.seriesId);
  const date = element.dataset.recurrenceDate || element.dataset.occurrenceDate;
  if (seriesId && date) {
    return openRecurringRuleFromOccurrence(seriesId, date);
  }
  const session = sessionById.get(Number(element.dataset.sessionId));
  if (!session) return;
  currentSession = session;
  openSessionEdit();
}

