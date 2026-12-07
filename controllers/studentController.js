const bcrypt = require('bcrypt');
const User = require('../models/User');
const Service = require('../models/Service');
const queueService = require('../services/queueService');
const QueueToken = require('../models/QueueToken');
const { parsePositiveInteger } = require('../services/inputValidation');

const previewServices = [
  { id: 1, name: 'Student Affairs', code: 'SA', icon: 'bi-people', description: 'Academic records, enrollment letters and general student support.', queue: 4, wait: 12, available: true },
  { id: 2, name: 'Fee Office', code: 'FEE', icon: 'bi-wallet2', description: 'Fee statements, challans and account-related assistance.', queue: 7, wait: 21, available: true },
  { id: 3, name: 'Admissions Office', code: 'ADM', icon: 'bi-mortarboard', description: 'Admission guidance, application status and enrollment queries.', queue: 2, wait: 6, available: true },
  { id: 4, name: 'Examination Office', code: 'EX', icon: 'bi-journal-check', description: 'Exam forms, transcripts, results and examination records.', queue: 8, wait: 24, available: true },
  { id: 5, name: 'IT Support', code: 'IT', icon: 'bi-pc-display', description: 'Help with student portals, accounts and campus technology.', queue: 0, wait: null, available: false },
  { id: 6, name: 'Document Verification', code: 'DV', icon: 'bi-file-earmark-check', description: 'Verification requests for academic and university documents.', queue: 3, wait: 9, available: true }
];

const previewActiveQueue = {
  id: 42,
  token_number: 'EX-042',
  service_name: 'Examination Office',
  counter_name: 'Counter 02',
  status: 'WAITING',
  position: 3,
  ahead: 2,
  joined_at: new Date().toISOString()
};

const previewHistory = [
  { id: 18, token_number: 'SA-018', service_name: 'Student Affairs', joined_at: '2026-10-28T11:42:00', completed_at: '2026-10-28T11:50:00', status: 'COMPLETED' },
  { id: 31, token_number: 'FEE-031', service_name: 'Fee Office', joined_at: '2026-10-19T09:15:00', completed_at: '2026-10-19T09:27:00', status: 'COMPLETED' },
  { id: 9, token_number: 'IT-009', service_name: 'IT Support', joined_at: '2026-10-12T14:05:00', completed_at: null, status: 'CANCELLED' },
  { id: 26, token_number: 'EX-026', service_name: 'Examination Office', joined_at: '2026-09-30T10:30:00', completed_at: '2026-09-30T10:36:00', status: 'COMPLETED' }
];

function isPreview(req) {
  return process.env.NODE_ENV !== 'production' &&
    Boolean(req.session?.demoStudent);
}

function render(req, res, view, title, activePage, extra = {}) {
  const demoMode = isPreview(req);
  const user = req.session?.user || {};
  const data = extra.data || {};
  const activeQueues = data.activeQueues || [];
  const student = demoMode
    ? {
      fullName: 'Ahmed Khan',
      email: 'ahmed.khan@university.edu',
      studentId: 'SU-2023-1042',
      role: 'Student'
    }
    : {
      fullName: user.fullName || user.name || 'Student',
      email: user.email || '',
      studentId: user.studentId || '—',
      role: 'Student'
    };

  return res.render(view, {
    title,
    activePage,
    student,
    services: previewServices,
    activeQueue: data.activeQueue || activeQueues[0] || (demoMode ? previewActiveQueue : null),
    history: previewHistory,
    activeQueues: [],
    demoMode,
    previewSuffix: demoMode ? '?preview=1' : '',
    pageCss: extra.pageCss || null,
    pageScript: extra.pageScript || null,
    queryStatus: req.query.status || null,
    ...data
  });
}

const dashboard = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return render(req, res, 'student/dashboard', 'Dashboard', 'dashboard', {
        data: {
          activeQueues: [previewActiveQueue],
          history: previewHistory,
          services: previewServices
        }
      });
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

    const [activeQueues, history, dbServices] = await Promise.all([
      queueService.getMyQueues(studentId),
      queueService.getMyHistory(studentId),
      Service.getAllServices()
    ]);

    return render(req, res, 'student/dashboard', 'Dashboard', 'dashboard', {
      data: { activeQueues, history, services: dbServices }
    });
  } catch (err) {
    next(err);
  }
};

const profile = (req, res) => render(
  req,
  res,
  'student/profile',
  'My Profile',
  'profile',
  { data: { queryStatus: req.query.status } }
);

const updateProfile = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return res.status(403).send('Profile updates are disabled in preview mode.');
    }

    const userId = req.session?.user?.id;
    if (!userId) return res.redirect('/login');

    const fullName = String(req.body.fullName || '').trim();
    if (!fullName) return res.status(400).send('Full name is required.');
    if (fullName.length > 120) {
      return res.status(400).send('Full name cannot exceed 120 characters.');
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).send('Account not found.');

    await User.updateProfile(userId, fullName);
    req.session.user.fullName = fullName;
    req.session.user.name = fullName;

    return res.redirect('/student/profile?status=profile-updated');
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return res.status(403).send('Password changes are disabled in preview mode.');
    }

    const userId = req.session?.user?.id;
    if (!userId) return res.redirect('/login');

    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmNewPassword || '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).send('All password fields are required.');
    }
    if (newPassword.length < 8) {
      return res.status(400).send('New password must be at least 8 characters.');
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).send('New passwords do not match.');
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).send('Account not found.');

    const currentIsValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!currentIsValid) {
      return res.status(400).send('Current password is incorrect.');
    }
    if (await bcrypt.compare(newPassword, user.password_hash)) {
      return res.status(400).send('New password must be different from the current password.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await User.updatePassword(userId, passwordHash);

    return res.redirect('/student/profile?status=password-updated');
  } catch (err) {
    next(err);
  }
};

const myQueues = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return render(req, res, 'student/my-queues', 'My Queues', 'my-queues', {
        data: { activeQueues: [previewActiveQueue], history: previewHistory }
      });
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

    const [activeQueues, history] = await Promise.all([
      queueService.getMyQueues(studentId),
      queueService.getMyHistory(studentId)
    ]);

    return render(req, res, 'student/my-queues', 'My Queues', 'my-queues', {
      data: { activeQueues, history }
    });
  } catch (err) {
    next(err);
  }
};

const service = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return render(req, res, 'student/services', 'Available Services', 'services', {
        data: { services: previewServices, queryStatus: req.query.status }
      });
    }

    const dbServices = await Service.getAllServices();
    return render(req, res, 'student/services', 'Available Services', 'services', {
      data: { services: dbServices, queryStatus: req.query.status }
    });
  } catch (err) {
    next(err);
  }
};

const queueStatus = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      const requestedToken = String(req.query.token || previewActiveQueue.token_number);
      if (requestedToken !== previewActiveQueue.token_number) {
        return res.status(404).send('Preview queue token not found.');
      }

      return render(req, res, 'student/queue-status', 'Queue Status', 'queue-status', {
        pageCss: '/css/queue-status.css',
        data: {
          activeQueue: {
            id: previewActiveQueue.id,
            token: previewActiveQueue.token_number,
            status: previewActiveQueue.status,
            position: previewActiveQueue.position,
            ahead: previewActiveQueue.ahead,
            serviceName: previewActiveQueue.service_name,
            joinedAt: previewActiveQueue.joined_at
          }
        }
      });
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

    const tokenNumber = String(req.query.token || '').trim();
    if (!tokenNumber) {
      return res.status(400).send('Queue token is required.');
    }

    const token = await QueueToken.getTokenByNumber(tokenNumber, studentId);
    if (!token) return res.status(404).send('Queue token not found.');

    const position = await QueueToken.getQueuePosition(token.id, studentId);
    if (!position) return res.status(404).send('Queue position not found.');

    const serviceRecord = await Service.getServiceById(token.service_id);
    const activeQueueData = {
      id: token.id,
      token: token.token_number,
      status: position.status,
      position: position.position,
      ahead: position.ahead,
      estimatedWaitMinutes: position.estimatedWaitMinutes,
      nowServingTokens: position.nowServingTokens,
      nextTokenNumber: position.nextTokenNumber,
      serviceName: serviceRecord ? serviceRecord.name : 'Unknown service',
      joinedAt: token.joined_at
    };

    return render(req, res, 'student/queue-status', 'Queue Status', 'queue-status', {
      pageCss: '/css/queue-status.css',
      data: { activeQueue: activeQueueData }
    });
  } catch (err) {
    next(err);
  }
};

async function queueStatusData(req, res, next) {
  try {
    const studentId = req.session?.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Sign in to view this queue.' });
    }

    const tokenNumber = String(req.query.token || '').trim();
    if (!tokenNumber) {
      return res.status(400).json({ success: false, message: 'Queue token is required.' });
    }

    const token = await QueueToken.getTokenByNumber(tokenNumber, studentId);
    if (!token) {
      return res.status(404).json({ success: false, message: 'Queue token not found.' });
    }

    const [tracking, serviceRecord] = await Promise.all([
      QueueToken.getQueuePosition(token.id, studentId),
      Service.getServiceById(token.service_id)
    ]);
    if (!tracking) {
      return res.status(404).json({ success: false, message: 'Queue token not found.' });
    }

    return res.json({
      success: true,
      queue: {
        token: token.token_number,
        status: tracking.status,
        position: tracking.position,
        ahead: tracking.ahead,
        estimatedWaitMinutes: tracking.estimatedWaitMinutes,
        nowServingTokens: tracking.nowServingTokens,
        nextTokenNumber: tracking.nextTokenNumber,
        serviceName: serviceRecord ? serviceRecord.name : 'Unknown service',
        updatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
}

const stdhistory = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return render(req, res, 'student/history', 'History', 'history', {
        data: { history: previewHistory }
      });
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

    const history = await queueService.getMyHistory(studentId);
    return render(req, res, 'student/history', 'History', 'history', {
      data: { history }
    });
  } catch (err) {
    next(err);
  }
};

const cancelQueue = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return res.status(403).send('Queue changes are disabled in preview mode.');
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

    const queueId = parsePositiveInteger(req.params.id);
    if (queueId === null) {
      return res.status(400).send('Invalid queue token selected.');
    }

    await queueService.cancelQueue(queueId, studentId);
    return res.redirect('/student/my-queues?status=cancelled');
  } catch (error) {
    if (error.message === 'Token could not be cancelled. It may already be called or completed.') {
      return res.status(409).send(error.message);
    }
    next(error);
  }
};

const joinQueue = async (req, res, next) => {
  try {
    if (isPreview(req)) {
      return res.status(403).send('Joining a queue is disabled in preview mode.');
    }

    const studentId = req.session?.user?.id;
    if (!studentId) return res.redirect('/login');

<<<<<<< HEAD
    console.log('JOIN QUEUE BODY:', req.body);
    console.log('RAW SERVICE ID:', req.body?.serviceId, typeof req.body?.serviceId);

    const rawServiceId = String(req.body.serviceId || '').trim();

    const normalizedServiceId = rawServiceId.replace(
      /^(['"])(.*)\1$/,
      '$2'
    );

    const serviceId = Number(normalizedServiceId);
    console.log('PARSED SERVICE ID:', serviceId);
    console.log(
      'IS VALID:',
      Number.isInteger(serviceId) && serviceId > 0
    );

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
=======
    const serviceId = parsePositiveInteger(req.body.serviceId);
    if (serviceId === null) {
>>>>>>> d8f0155337284eb7abe798384672330a843e7c00
      return res.status(400).send('Invalid service selected.');
    }

    const result = await queueService.joinQueue(studentId, serviceId);
    return res.redirect('/student/queue-status?token=' + encodeURIComponent(result.token));
  } catch (err) {
    if (err.message === 'You already have an active token for this service') {
      return res.redirect('/student/services?status=already-joined');
    }
    if (err.message === 'Service is unavailable' ||
      err.message === 'This service is currently unavailable') {
      return res.status(409).send('This service is currently unavailable.');
    }
    next(err);
  }
};

module.exports = {
  dashboard,
  profile,
  myQueues,
  cancelQueue,
  service,
  queueStatus,
  queueStatusData,
  stdhistory,
  joinQueue,
  updateProfile,
  changePassword
};
