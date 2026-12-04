
const Admin = require('../models/models/Admin');

// Display admin dashboard
async function getDashboard(req, res, next) {
    try {
        const stats = await Admin.getDashboardStats();

        return res.render('admin/dashboard', {
            title: 'Admin Dashboard',
            stats
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getDashboard
};
const adminNav = [
  { label: 'Dashboard', page: 'dashboard', href: '/admin/dashboard', icon: 'bi-grid-1x2' },
  { label: 'Users', page: 'users', href: '/admin/users', icon: 'bi-people' },
  { label: 'Services', page: 'services', href: '/admin/services', icon: 'bi-building' },
  { label: 'Counters', page: 'counters', href: '/admin/counters', icon: 'bi-shop-window' },
  { label: 'Staff Assignments', page: 'staff-assignments', href: '/admin/staff-assignments', icon: 'bi-person-workspace' },
  { label: 'Queue Monitor', page: 'queue-monitor', href: '/admin/queue-monitor', icon: 'bi-activity' },
  { label: 'Reports', page: 'reports', href: '/admin/reports', icon: 'bi-graph-up' },
  { label: 'Settings', page: 'settings', href: '/admin/settings', icon: 'bi-gear' }
];

const sampleUsers = [
  { name: 'Ahmed Khan', email: 'ahmed.khan@university.edu', role: 'STUDENT', status: 'Active', created: '02 Dec 2026' },
  { name: 'Ayesha Malik', email: 'ayesha.malik@university.edu', role: 'STAFF', status: 'Active', created: '28 Nov 2026' },
  { name: 'Sara Ahmed', email: 'sara.ahmed@university.edu', role: 'STUDENT', status: 'Active', created: '26 Nov 2026' },
  { name: 'Usman Khan', email: 'usman.khan@university.edu', role: 'STUDENT', status: 'Inactive', created: '20 Nov 2026' },
  { name: 'Admin User', email: 'admin@queueless.local', role: 'ADMIN', status: 'Active', created: '15 Nov 2026' }
];
const sampleServices = [
  { name: 'Student Affairs', code: 'SA', description: 'Academic records and student support', counters: 2, waiting: 4, status: 'Active' },
  { name: 'Fee Office', code: 'FEE', description: 'Fee statements and account assistance', counters: 2, waiting: 7, status: 'Active' },
  { name: 'Admissions Office', code: 'ADM', description: 'Admission and enrollment queries', counters: 1, waiting: 2, status: 'Active' },
  { name: 'Examination Office', code: 'EX', description: 'Examination forms, results and records', counters: 2, waiting: 8, status: 'Active' },
  { name: 'IT Support', code: 'IT', description: 'Student portal and campus technology help', counters: 1, waiting: 0, status: 'Paused' },
  { name: 'Document Verification', code: 'DV', description: 'Academic document verification', counters: 1, waiting: 3, status: 'Active' }
];
const sampleCounters = [
  { name: 'Counter 01', service: 'Student Affairs', staff: 'Bilal Ahmed', status: 'Open' },
  { name: 'Counter 02', service: 'Examination Office', staff: 'Ayesha Malik', status: 'Open' },
  { name: 'Counter 03', service: 'Fee Office', staff: 'Usman Ali', status: 'Paused' },
  { name: 'Counter 04', service: 'Admissions Office', staff: 'Unassigned', status: 'Closed' }
];
const sampleAssignments = [
  { staff: 'Ayesha Malik', email: 'ayesha.malik@university.edu', service: 'Examination Office', counter: 'Counter 02', status: 'Active' },
  { staff: 'Bilal Ahmed', email: 'bilal.ahmed@university.edu', service: 'Student Affairs', counter: 'Counter 01', status: 'Active' },
  { staff: 'Usman Ali', email: 'usman.ali@university.edu', service: 'Fee Office', counter: 'Counter 03', status: 'Paused' }
];
const sampleQueues = [
  { token: 'SA-018', service: 'Student Affairs', counter: 'Counter 01', student: 'Hassan Ali', waiting: 4, status: 'Serving' },
  { token: 'FEE-031', service: 'Fee Office', counter: 'Counter 03', student: 'Sara Ahmed', waiting: 7, status: 'Paused' },
  { token: 'EX-042', service: 'Examination Office', counter: 'Counter 02', student: 'Ahmed Khan', waiting: 8, status: 'Serving' },
  { token: 'ADM-011', service: 'Admissions Office', counter: 'Counter 04', student: 'Mariam Shah', waiting: 2, status: 'Waiting' }
];

function isPreview(req) {
  return process.env.NODE_ENV !== 'production' && Boolean(req.session?.demoAdmin);
}

function renderPage(req, res, view, title, activePage, data = {}) {
  const preview = isPreview(req);
  const user = req.session?.user || {};
  const admin = preview
    ? { fullName: 'QueueLess Admin', email: 'admin@queueless.local' }
    : { fullName: user.fullName || user.name || 'Administrator', email: user.email || '' };

  return res.render(view, {
    title,
    activePage,
    role: 'ADMIN',
    roleLabel: 'Administration',
    admin,
    demoMode: preview,
    previewSuffix: preview ? '?preview=1' : '',
    navItems: adminNav,
    pageScript: '/js/role-dashboard.js',
    users: preview ? sampleUsers : [],
    services: preview ? sampleServices : [],
    counters: preview ? sampleCounters : [],
    assignments: preview ? sampleAssignments : [],
    queues: preview ? sampleQueues : [],
    metrics: preview ? { users: '1,284', services: '6', activeQueues: '24', waiting: '31', completed: '86', averageWait: '11 min' } : null,
    recentActivity: preview ? [
      { action: 'Token completed', detail: 'EX-041 · Examination Office', time: '2 min ago' },
      { action: 'New queue joined', detail: 'SA-019 · Student Affairs', time: '6 min ago' },
      { action: 'Counter paused', detail: 'Counter 03 · Fee Office', time: '18 min ago' }
    ] : [],
    reportData: preview ? { served: 524, cancelled: 37, completed: 487, avgWait: '11 min', daily: [42, 58, 49, 73, 61, 86, 70] } : null,
    settings: preview ? { defaultServiceTime: 8, openingTime: '08:00', closingTime: '16:00', allowStudentCancellation: true, showEstimatedWait: true } : null,
    ...data
  });
}

exports.dashboard = (req, res) => renderPage(req, res, 'admin/dashboard', 'Admin Dashboard', 'dashboard');
exports.users = (req, res) => renderPage(req, res, 'admin/users', 'User Management', 'users');
exports.services = (req, res) => renderPage(req, res, 'admin/services', 'Service Management', 'services');
exports.counters = (req, res) => renderPage(req, res, 'admin/counters', 'Counter Management', 'counters');
exports.staffAssignments = (req, res) => renderPage(req, res, 'admin/staff-assignments', 'Staff Assignments', 'staff-assignments');
exports.queueMonitor = (req, res) => renderPage(req, res, 'admin/queue-monitor', 'Queue Monitor', 'queue-monitor');
exports.reports = (req, res) => renderPage(req, res, 'admin/reports', 'Reports & Analytics', 'reports');
exports.settings = (req, res) => renderPage(req, res, 'admin/settings', 'System Settings', 'settings');
