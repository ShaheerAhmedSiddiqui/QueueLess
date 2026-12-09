const Staff = require('../models/models/Staff');
const StaffQueue = require('../models/models/StaffQueue');

const staffNav = [
  { label: 'Dashboard', page: 'dashboard', href: '/staff/dashboard', icon: 'bi-grid-1x2' },
  { label: 'Queue Control', page: 'queue-management', href: '/staff/queue-management', icon: 'bi-sliders' },
  { label: 'Queue History', page: 'queue-history', href: '/staff/queue-history', icon: 'bi-clock-history' },
  { label: 'My Profile', page: 'profile', href: '/staff/profile', icon: 'bi-person-circle' }
];

const previewQueue = [
  { id: 41, token_number: 'EX-043', student_name: 'Hassan Ali', joined_at: new Date(), status: 'WAITING' },
  { id: 42, token_number: 'EX-044', student_name: 'Sara Ahmed', joined_at: new Date(), status: 'WAITING' },
  { id: 43, token_number: 'EX-045', student_name: 'Usman Khan', joined_at: new Date(), status: 'WAITING' }
];

const previewHistory = [
  { id: 38, token_number: 'EX-038', service_name: 'Examination Office', joined_at: new Date(), completed_at: new Date(), status: 'COMPLETED' },
  { id: 37, token_number: 'EX-037', service_name: 'Examination Office', joined_at: new Date(), completed_at: new Date(), status: 'COMPLETED' },
  { id: 36, token_number: 'EX-036', service_name: 'Examination Office', joined_at: new Date(), completed_at: null, status: 'SKIPPED' }
];

function isPreview(req) {
  return process.env.NODE_ENV !== 'production' && Boolean(req.session?.demoStaff);
}

function timeLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleTimeString('en-PK', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', hour12: true });
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', year: 'numeric' });
}

function elapsedLabel(value) {
  if (!value) return '—';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just joined';
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + ' hr ' + (minutes % 60) + ' min';
}

function staffIdentity(req, assignment) {
  const user = req.session?.user || {};
  return {
    fullName: isPreview(req) ? 'Ayesha Malik' : (user.fullName || user.name || 'Staff member'),
    email: isPreview(req) ? 'ayesha.malik@university.edu' : (user.email || ''),
    employeeId: isPreview(req) ? 'ST-0248' : (user.employeeId || (user.id ? 'ST-' + user.id : '—')),
    service: assignment?.service_name || (isPreview(req) ? 'Examination Office' : 'No active service assignment'),
    counter: assignment?.counter_name || (isPreview(req) ? 'Counter 02' : 'No active counter')
  };
}

function renderLocals(req, title, activePage, staff, data = {}) {
  return {
    title,
    activePage,
    role: 'STAFF',
    roleLabel: 'Staff Portal',
    staff,
    demoMode: isPreview(req),
    previewSuffix: isPreview(req) ? '?preview=1' : '',
    navItems: staffNav,
    pageScript: '/js/role-dashboard.js',
    currentToken: null,
    metrics: null,
    waitingQueue: [],
    history: [],
    ...data
  };
}

async function loadPageData(req) {
  if (isPreview(req)) {
    const staff = staffIdentity(req, {
      service_name: 'Examination Office',
      counter_name: 'Counter 02'
    });
    const currentToken = {
      id: 40,
      token: 'EX-042',
      student: 'Ahmed Khan',
      status: 'Serving',
      started: '10:24 AM'
    };

    return {
      staff,
      currentToken,
      waitingQueue: previewQueue.map(row => ({
        id: row.id,
        token: row.token_number,
        name: row.student_name,
        joined: timeLabel(row.joined_at),
        wait: '8 min',
        status: 'Waiting'
      })),
      history: previewHistory.map(row => ({
        id: row.id,
        token: row.token_number,
        service: row.service_name,
        date: dateLabel(row.joined_at),
        start: timeLabel(row.joined_at),
        duration: '—',
        status: row.status.charAt(0) + row.status.slice(1).toLowerCase()
      })),
      metrics: { waiting: 7, completed: 18, average: '—', skipped: 1 },
      currentToken
    };
  }

  const staffId = req.session?.user?.id;
  const assignment = staffId ? await Staff.getStaffAssignment(staffId) : null;
  const result = assignment
    ? await StaffQueue.getServiceQueues(staffId, 'ALL')
    : { assignment: null, queues: [] };

  const queues = result.queues || [];
  const todayKey = new Date().toDateString();
  const isToday = value => value && new Date(value).toDateString() === todayKey;
  const current = queues.find(queue => queue.status === 'SERVING') ||
    queues.find(queue => queue.status === 'CALLED') || null;

  const completedToday = queues.filter(queue =>
    queue.status === 'COMPLETED' && isToday(queue.completed_at)
  ).length;
  const skippedToday = queues.filter(queue =>
    queue.status === 'SKIPPED' && isToday(queue.skipped_at)
  ).length;

  const recentCutoff = Date.now() - (30 * 24 * 60 * 60 * 1000);
  const serviceDurations = queues
    .filter(queue => queue.status === 'COMPLETED' && queue.service_started_at && queue.completed_at)
    .map(queue => ({
      end: new Date(queue.completed_at).getTime(),
      duration: new Date(queue.completed_at).getTime() - new Date(queue.service_started_at).getTime()
    }))
    .filter(sample => sample.end >= recentCutoff && sample.duration > 0)
    .map(sample => sample.duration);

  const averageServiceTime = serviceDurations.length
    ? Math.max(1, Math.round(serviceDurations.reduce((sum, duration) => sum + duration, 0) / serviceDurations.length / 60000)) + ' min'
    : '—';

  return {
    staff: staffIdentity(req, assignment),
    currentToken: current ? {
      id: current.id,
      token: current.token_number,
      student: current.student_name,
      status: current.status.charAt(0) + current.status.slice(1).toLowerCase(),
      started: timeLabel(current.service_started_at || current.called_at || current.joined_at)
    } : null,
    waitingQueue: queues.filter(queue => queue.status === 'WAITING').map(queue => ({
      id: queue.id,
      token: queue.token_number,
      name: queue.student_name,
      joined: timeLabel(queue.joined_at),
      wait: elapsedLabel(queue.joined_at),
      status: 'Waiting'
    })),
    history: queues.filter(queue =>
      ['COMPLETED', 'SKIPPED', 'CANCELLED'].includes(queue.status)
    ).map(queue => ({
      id: queue.id,
      token: queue.token_number,
      service: queue.service_name,
      date: dateLabel(queue.joined_at),
      start: timeLabel(queue.joined_at),
      duration: queue.service_started_at && queue.completed_at
        ? Math.max(1, Math.round((new Date(queue.completed_at) - new Date(queue.service_started_at)) / 60000)) + ' min'
        : '—',
      status: queue.status.charAt(0) + queue.status.slice(1).toLowerCase()
    })),
    metrics: {
      waiting: queues.filter(queue => queue.status === 'WAITING').length,
      completed: completedToday,
      average: averageServiceTime,
      skipped: skippedToday
    }
  };
}

// JSON API: staff dashboard metrics.
async function dashboardApi(req, res, next) {
  try {
    const assignment = await Staff.getStaffAssignment(req.session.user.id);

    if (!assignment) {
      return res.status(403).json({
        success: false,
        message: 'No active service assignment found'
      });
    }

    const result = await StaffQueue.getServiceQueues(req.session.user.id, 'ALL');
    const counts = { waiting: 0, called: 0, serving: 0, completed: 0, skipped: 0 };

    result.queues.forEach(queue => {
      const key = queue.status.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key]++;
    });

    return res.json({
      success: true,
      staff: {
        id: req.session.user.id,
        name: req.session.user.fullName || req.session.user.name,
        service: assignment.service_name,
        counter: assignment.counter_name
      },
      counts
    });
  } catch (error) {
    next(error);
  }
}

async function listQueuesApi(req, res, next) {
  try {
    const status = String(req.query.status || 'ALL').toUpperCase();
    const result = await StaffQueue.getServiceQueues(req.session.user.id, status);

    return res.json({
      success: true,
      service: result.assignment.service_name,
      count: result.queues.length,
      queues: result.queues
    });
  } catch (error) {
    if (error.message === 'Invalid queue status') {
      return res.status(400).json({ success: false, message: error.message });
    }
    if (error.message === 'No active service assignment found') {
      return res.status(403).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function updateQueueStatusApi(req, res, next) {
  try {
    const queueId = Number(req.params.id);
    const action = String(req.body.action || '').toUpperCase();

    if (!Number.isInteger(queueId) || queueId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid queue ID' });
    }

    const result = await StaffQueue.updateQueueStatus(req.session.user.id, queueId, action);

    return res.json({
      success: true,
      message: 'Queue status updated successfully',
      result
    });
  } catch (error) {
    if (error.message === 'Invalid queue action' ||
        error.message === 'This action is not allowed for the current queue status' ||
        error.message === 'Counter already has an active token') {
      return res.status(409).json({ success: false, message: error.message });
    }
    if (error.message === 'No active service assignment found') {
      return res.status(403).json({ success: false, message: error.message });
    }
    if (error.message === 'Queue token not found in your assigned service') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function dashboardPage(req, res, next) {
  try {
    const data = await loadPageData(req);
    return res.render('staff/dashboard', renderLocals(
      req, 'Staff Dashboard', 'dashboard', data.staff, data
    ));
  } catch (error) {
    next(error);
  }
}

async function queueManagementPage(req, res, next) {
  try {
    const data = await loadPageData(req);
    return res.render('staff/queue-management', renderLocals(
      req, 'Queue Control', 'queue-management', data.staff, data
    ));
  } catch (error) {
    next(error);
  }
}

async function queueHistoryPage(req, res, next) {
  try {
    const data = await loadPageData(req);
    return res.render('staff/queue-history', renderLocals(
      req, 'Queue History', 'queue-history', data.staff, data
    ));
  } catch (error) {
    next(error);
  }
}

async function profilePage(req, res, next) {
  try {
    const data = await loadPageData(req);
    return res.render('staff/profile', renderLocals(
      req, 'My Profile', 'profile', data.staff, data
    ));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  dashboardApi,
  listQueuesApi,
  updateQueueStatusApi,
  dashboardPage,
  queueManagementPage,
  queueHistoryPage,
  profilePage
};
