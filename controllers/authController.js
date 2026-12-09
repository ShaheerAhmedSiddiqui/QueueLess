const bcrypt = require('bcrypt');
const User = require('../models/User');

const HOME = {
  STUDENT: '/student/dashboard',
  STAFF: '/staff/dashboard',
  ADMIN: '/admin/dashboard'
};

async function register(req, res, next) {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const studentId = typeof req.body.studentId === 'string' ? req.body.studentId.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!fullName || !email || !studentId || !password || !confirmPassword) {
      return res.status(400).send('All fields are required.');
    }
    if (fullName.length > 120 || studentId.length > 50 || email.length > 190) {
      return res.status(400).send('One or more fields exceed the allowed length.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).send('Enter a valid email address.');
    }
    if (password.length < 8) {
      return res.status(400).send('Password must be at least 8 characters.');
    }
    if (password !== confirmPassword) {
      return res.status(400).send('Passwords do not match.');
    }

    if (await User.findByEmail(email)) {
      return res.status(409).send('Email already registered.');
    }
    if (await User.findByStudentId(studentId)) {
      return res.status(409).send('Student ID already registered.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({ fullName, email, studentId, passwordHash });

    return res.redirect('/login');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).send('Email or student ID already registered.');
    }
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = email ? await User.findByEmail(email) : null;


    if (!user || !user.is_active ||
        !(await bcrypt.compare(password, user.password_hash))) {
      req.session.flash = {
        type: 'danger',
        message: 'Invalid email or password. Please try again.'
      };
      return res.redirect('/login');
    }


    const destination = HOME[String(user.role || '').toUpperCase()];
    if (!destination) {
      return res.status(403).send('This account does not have an application role.');
    }

    req.session.regenerate(error => {
      if (error) return next(error);

      req.session.user = {
        id: user.id,
        name: user.full_name,
        fullName: user.full_name,
        email: user.email,
        studentId: user.student_id,
        role: String(user.role).toUpperCase()
      };

      return res.redirect(destination);
    });
  } catch (error) {
    next(error);
  }
}

function logout(req, res, next) {
  if (!req.session) return res.redirect('/login');

  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie('queueless.sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
    });
    return res.redirect('/login');
  });
}

module.exports = {
  register,
  login,
  logout
};
