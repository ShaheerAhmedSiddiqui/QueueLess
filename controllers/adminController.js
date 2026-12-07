const Admin = require('../models/models/Admin');
const AdminUser = require('../models/models/AdminUser');
const AdminService = require('../models/models/AdminService');
const AdminCounter = require('../models/models/AdminCounter');
const AdminQueue = require('../models/models/AdminQueue');
const AdminReport = require('../models/models/AdminReport');
const AdminActivityLog = require('../models/models/AdminActivityLog');

const adminNav = [
  { label: 'Dashboard', page: 'dashboard', href: '/admin/dashboard', icon: 'bi-grid-1x2' },
  { label: 'Users', page: 'users', href: '/admin/users', icon: 'bi-people' },
  { label: 'Services', page: 'services', href: '/admin/services', icon: 'bi-building' },
  { label: 'Counters', page: 'counters', href: '/admin/counters', icon: 'bi-shop-window' },
  { label: 'Staff Assignments', page: 'staff-assignments', href: '/admin/staff-assignments', icon: 'bi-person-workspace' },
  { label: 'Queue Monitor', page: 'queue-monitor', href: '/admin/queue-monitor', icon: 'bi-activity' },
  { label: 'Reports', page: 'reports', href: '/admin/reports', icon: 'bi-graph-up', },
  { label: 'Settings', page: 'settings', href: '/admin/settings', icon: 'bi-gear' }
];

const previewUsers = [
  { id: 1, name: 'Ahmed Khan', email: 'ahmed.khan@university.edu', role: 'STUDENT', status: 'Active', isActive: true, created: '02 Dec 2026' },
  { id: 2, name: 'Ayesha Malik', email: 'ayesha.malik@university.edu', role: 'STAFF', status: 'Active', isActive: true, created: '28 Nov 2026' },
  { id: 3, name: 'Sara Ahmed', email: 'sara.ahmed@university.edu', role: 'STUDENT', status: 'Active', isActive: true, created: '26 Nov 2026' },
  { id: 4, name: 'Usman Khan', email: 'usman.khan@university.edu', role: 'STUDENT', status: 'Inactive', isActive: false, created: '20 Nov 2026' }
];

const previewServices = [
  { id: 1, name: 'Student Affairs', code: 'SA', description: 'Academic records and student support', counters: 2, waiting: 4, status: 'Active', isActive: true },
  { id: 2, name: 'Fee Office', code: 'FEE', description: 'Fee statements and account assistance', counters: 2, waiting: 7, status: 'Active', isActive: true },
  { id: 3, name: 'Admissions Office', code: 'ADM', description: 'Admission and enrollment queries', counters: 1, waiting: 2, status: 'Active', isActive: true },
  { id: 4, name: 'Examination Office', code: 'EX', description: 'Examination forms, results and records', counters: 2, waiting: 8, status: 'Active', isActive: true },
  { id: 5, name: 'IT Support', code: 'IT', description: 'Student portal and campus technology help', counters: 1, waiting: 0, status: 'Paused', isActive: false },
  { id: 6, name: 'Document Verification', code: 'DV', description: 'Academic document verification', counters: 1, waiting: 3, status: 'Active', isActive: true }
];

const previewCounters = [
  { id: 1, name: 'Counter 01', service: 'Student Affairs', serviceId: 1, staff: 'Bilal Ahmed', status: 'Open', isOpen: true },
  { id: 2, name: 'Counter 02', service: 'Examination Office', serviceId: 4, staff: 'Ayesha Malik', status: 'Open', isOpen: true },
  { id: 3, name: 'Counter 03', service: 'Fee Office', serviceId: 2, staff: 'Usman Ali', status: 'Closed', isOpen: false }
];

const previewAssignments = [
  { staffId: 2, staff: 'Ayesha Malik', email: 'ayesha.malik@university.edu', service: 'Examination Office', serviceId: 4, counter: 'Counter 02', status: 'Active' },
  { staffId: 5, staff: 'Bilal Ahmed', email: 'bilal.ahmed@university.edu', service: 'Student Affairs', serviceId: 1, counter: 'Counter 01', status: 'Active' }
];

const previewQueues = [
  { id: 1, token: 'SA-018', service: 'Student Affairs', counter: 'Counter 01', student: 'Hassan Ali', waiting: 4, status: 'Serving' },
  { id: 2, token: 'FEE-031', service: 'Fee Office', counter: 'Counter 03', student: 'Sara Ahmed', waiting: 7, status: 'Waiting' },
  { id: 3, token: 'EX-042', service: 'Examination Office', counter: 'Counter 02', student: 'Ahmed Khan', waiting: 8, status: 'Serving' },
  { id: 4, token: 'ADM-011', service: 'Admissions Office', counter: 'Counter 04', student: 'Mariam Shah', waiting: 2, status: 'Waiting' }
];

const previewSettings = {
  defaultServiceTime: 8,
  openingTime: '08:00',
  closingTime: '16:00',
  allowStudentCancellation: true,
  showEstimatedWait: true
};

function isPreview(req) {
  return process.env.NODE_ENV !== 'production' && Boolean(req.session?.demoAdmin);
}

function dateLabel(value) {
  if (!value) return 'â€”';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'â€”'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function timeAgo(value) {
  if (!value) return 'â€”';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + ' hr ago';
  return Math.floor(hours / 24) + ' days ago';
}

function pageLocals(req, title, activePage, extra = {}) {
  const preview = isPreview(req);
  const user = req.session?.user || {};

  return {
    title,
    activePage,
    role: 'ADMIN',
    roleLabel: 'Administration',
    admin: {
      fullName: preview ? 'QueueLess Admin' : (user.fullName || user.name || 'Administrator'),
      email: preview ? 'admin@queueless.local' : (user.email || '')
    },
    demoMode: preview,
    previewSuffix: preview ? '?preview=1' : '',
    navItems: adminNav,
    pageScript: '/js/role-dashboard.js',
    users: [],
    services: [],
    counters: [],
    assignments: [],
    queues: [],
    metrics: null,
    recentActivity: [],
    reportData: null,
    systemSettings: null,
    ...extra
  };
}

function renderPreview(req, res, title, activePage, extra = {}) {
  const metrics = {
    users: '1,284',
    services: '6',
    activeQueues: '24',
    waiting: '31',
    completed: '86',
    averageWait: '11 min'
  };

  const recentActivity = [
    { action: 'Token completed', detail: 'EX-041 Â· Examination Office', time: '2 min ago' },
    { action: 'New queue joined', detail: 'SA-019 Â· Student Affairs', time: '6 min ago' },
    { action: 'Counter closed', detail: 'Counter 03 Â· Fee Office', time: '18 min ago' }
  ];

  return res.render('admin/' + activePage, pageLocals(req, title, activePage, {
    metrics,
    recentActivity,
    users: previewUsers,
    services: previewServices,
    counters: previewCounters,
    assignments: previewAssignments,
    queues: previewQueues,
    reportData: { served: 524, completed: 487, cancelled: 37, avgWait: '11 min', daily: [42, 58, 49, 73, 61, 86, 70], dailyLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
    systemSettings: previewSettings,
    ...extra
  }));
}

async function dashboard(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Admin Dashboard', 'dashboard');

    const [stats, services, logs] = await Promise.all([
      Admin.getDashboardStats(),
      AdminService.getAllServices(),
      AdminActivityLog.getRecent(6)
    ]);

    const metrics = {
      users: Number(stats.totalStudents || 0) + Number(stats.totalStaff || 0),
      services: Number(stats.activeServices || 0),
      activeQueues: Number(stats.waitingQueues || 0) + Number(stats.calledQueues || 0) + Number(stats.servingQueues || 0),
      waiting: Number(stats.waitingQueues || 0),
      completed: Number(stats.completedQueues || 0),
      averageWait: stats.averageWaitSeconds == null
        ? 'â€”'
        : Math.max(1, Math.round(stats.averageWaitSeconds / 60)) + ' min'
    };

    const recentActivity = logs.map(log => ({
      action: log.action,
      detail: (log.details || log.entity_type || 'System activity') + (log.admin_name ? ' Â· ' + log.admin_name : ''),
      time: timeAgo(log.created_at)
    }));

    return res.render('admin/dashboard', pageLocals(req, 'Admin Dashboard', 'dashboard', {
      metrics,
      services: services.map(service => ({
        name: service.name,
        waiting: service.waiting,
        counters: service.counters,
        available: service.available,
        staffedCounters: service.staffed_open_counters
      })),
      recentActivity
    }));
  } catch (error) {
    next(error);
  }
}

async function users(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'User Management', 'users');

    const [rows, services] = await Promise.all([
      AdminUser.getUsers('ALL', ''),
      AdminService.getAllServices()
    ]);

    return res.render('admin/users', pageLocals(req, 'User Management', 'users', {
      users: rows.map(user => ({
        id: user.id,
        name: user.full_name,
        email: user.email,
        studentId: user.student_id || 'â€”',
        role: user.role,
        isActive: user.is_active,
        status: user.is_active ? 'Active' : 'Inactive',
        created: dateLabel(user.created_at)
      })),
      services
    }));
  } catch (error) {
    next(error);
  }
}

async function services(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Service Management', 'services');

    const rows = await AdminService.getAllServices();
    return res.render('admin/services', pageLocals(req, 'Service Management', 'services', {
      services: rows.map(service => ({
        ...service,
        isActive: service.is_active,
        status: !service.is_active ? 'Paused' : (service.available ? 'Available' : 'No active staff')
      }))
    }));
  } catch (error) {
    next(error);
  }
}

async function counters(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Counter Management', 'counters');

    const rows = await AdminCounter.getAllCounters();
    const services = await AdminService.getAllServices();

    return res.render('admin/counters', pageLocals(req, 'Counter Management', 'counters', {
      counters: rows.map(counter => ({
        id: counter.id,
        name: counter.name,
        service: counter.service_name,
        serviceId: counter.service_id,
        staff: counter.staff_names || 'Unassigned',
        isOpen: counter.is_open,
        status: counter.is_open ? 'Open' : 'Closed'
      })),
      services
    }));
  } catch (error) {
    next(error);
  }
}

async function staffAssignments(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Staff Assignments', 'staff-assignments');

    const [rows, services, counterRows] = await Promise.all([
      AdminUser.getStaffAssignments(),
      AdminService.getAllServices(),
      AdminCounter.getAllCounters()
    ]);
    const activeServiceIds = new Set(
      services.filter(service => service.is_active).map(service => Number(service.id))
    );
    const availableCounters = counterRows.filter(counter =>
      counter.is_open && activeServiceIds.has(Number(counter.service_id))
    );

    return res.render('admin/staff-assignments', pageLocals(req, 'Staff Assignments', 'staff-assignments', {
      assignments: rows.map(row => ({
        staffId: row.staff_id,
        staff: row.full_name,
        email: row.email,
        serviceId: row.service_id,
        counterId: row.counter_id,
        service: row.service_name,
        counter: row.counter_name,
        staffIsActive: row.staff_is_active,
        status: row.staff_is_active ? 'Active' : 'Account inactive'
      })),
      services,
      availableCounters
    }));
  } catch (error) {
    next(error);
  }
}

async function queueMonitor(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Queue Monitor', 'queue-monitor');

    const rows = await AdminQueue.getAllQueues('ALL');
    return res.render('admin/queue-monitor', pageLocals(req, 'Queue Monitor', 'queue-monitor', {
      queues: rows.map(queue => ({
        id: queue.id,
        token: queue.token_number,
        service: queue.service_name,
        counter: queue.counter_name || 'Unassigned',
        student: queue.student_name,
        waiting: queue.waiting_count,
        status: queue.status.charAt(0) + queue.status.slice(1).toLowerCase()
      }))
    }));
  } catch (error) {
    next(error);
  }
}

async function reports(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'Reports & Analytics', 'reports');

    const [summary, dailyRows, serviceRows] = await Promise.all([
      AdminReport.getQueueSummary(),
      AdminReport.getDailyQueueReport(),
      AdminReport.getServiceQueueReport()
    ]);

    const byDate = new Map(dailyRows.map(row => [
      String(row.reportDate),
      Number(row.totalQueues || 0)
    ]));

    const daily = [];
    const dailyLabels = [];
    for (let offset = 6; offset >= 0; offset--) {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
      ].join('-');
      daily.push(byDate.get(dateKey) || 0);
      dailyLabels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
    }

    const services = serviceRows.map(row => ({
      name: row.serviceName,
      waiting: Number(row.waitingQueues || 0)
    }));

    return res.render('admin/reports', pageLocals(req, 'Reports & Analytics', 'reports', {
      reportData: {
        served: Number(summary.totalQueues || 0),
        completed: Number(summary.completedQueues || 0),
        cancelled: Number(summary.cancelledQueues || 0),
        avgWait: summary.averageWaitSeconds == null
          ? 'â€”'
          : Math.max(1, Math.round(summary.averageWaitSeconds / 60)) + ' min',
        daily,
        dailyLabels
      },
      services,
      availableCounters
    }));
  } catch (error) {
    next(error);
  }
}

async function settings(req, res, next) {
  try {
    if (isPreview(req)) return renderPreview(req, res, 'System Settings', 'settings');
    return res.render('admin/settings', pageLocals(req, 'System Settings', 'settings'));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  dashboard,
  users,
  services,
  counters,
  staffAssignments,
  queueMonitor,
  reports,
  settings,
  // Retain the backend controller's original method name for compatibility.
  getDashboard: dashboard
};
