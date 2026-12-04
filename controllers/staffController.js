const staffNav = [
  { label: 'Dashboard', page: 'dashboard', href: '/staff/dashboard', icon: 'bi-grid-1x2' },
  { label: 'Queue Control', page: 'queue-management', href: '/staff/queue-management', icon: 'bi-sliders' },
  { label: 'Queue History', page: 'queue-history', href: '/staff/queue-history', icon: 'bi-clock-history' },
  { label: 'My Profile', page: 'profile', href: '/staff/profile', icon: 'bi-person-circle' }
];

const sampleQueue = [
  { token: 'EX-043', name: 'Hassan Ali', joined: '10:31 AM', wait: '8 min', status: 'Waiting' },
  { token: 'EX-044', name: 'Sara Ahmed', joined: '10:35 AM', wait: '4 min', status: 'Waiting' },
  { token: 'EX-045', name: 'Usman Khan', joined: '10:38 AM', wait: '1 min', status: 'Waiting' },
  { token: 'EX-046', name: 'Mariam Shah', joined: '10:41 AM', wait: 'Just joined', status: 'Waiting' }
];

const sampleHistory = [
  { token: 'EX-038', service: 'Examination Office', date: '04 Dec 2026', start: '09:12 AM', duration: '7 min', status: 'Completed' },
  { token: 'EX-037', service: 'Examination Office', date: '04 Dec 2026', start: '09:02 AM', duration: '10 min', status: 'Completed' },
  { token: 'EX-036', service: 'Examination Office', date: '04 Dec 2026', start: '08:54 AM', duration: '6 min', status: 'Skipped' }
];

function isPreview(req) {
  return process.env.NODE_ENV !== 'production' && Boolean(req.session?.demoStaff);
}

function renderPage(req, res, view, title, activePage, sampleData = {}) {
  const preview = isPreview(req);
  const user = req.session?.user || {};
  const staff = preview
    ? {
        fullName: 'Ayesha Malik',
        email: 'ayesha.malik@university.edu',
        employeeId: 'ST-0248',
        service: 'Examination Office',
        counter: 'Counter 02'
      }
    : {
        fullName: user.fullName || user.name || 'Staff member',
        email: user.email || '',
        employeeId: user.employeeId || '—',
        service: 'Assignment information unavailable',
        counter: 'Assignment information unavailable'
      };

  return res.render(view, {
    title,
    activePage,
    role: 'STAFF',
    roleLabel: 'Staff Portal',
    staff,
    demoMode: preview,
    previewSuffix: preview ? '?preview=1' : '',
    navItems: staffNav,
    pageScript: '/js/role-dashboard.js',
    currentToken: preview ? { token: 'EX-042', student: 'Ahmed Khan', status: 'Serving', started: '10:24 AM' } : null,
    metrics: preview ? { waiting: 7, completed: 18, average: '8 min', skipped: 1 } : null,
    waitingQueue: preview ? sampleQueue : [],
    history: preview ? sampleHistory : [],
    ...sampleData
  });
}

exports.dashboard = (req, res) => renderPage(req, res, 'staff/dashboard', 'Staff Dashboard', 'dashboard');
exports.queueManagement = (req, res) => renderPage(req, res, 'staff/queue-management', 'Queue Control', 'queue-management');
exports.queueHistory = (req, res) => renderPage(req, res, 'staff/queue-history', 'Queue History', 'queue-history');
exports.profile = (req, res) => renderPage(req, res, 'staff/profile', 'My Profile', 'profile');
