const { requireRole } = require('./roleMiddleware');

module.exports = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production' && req.query.preview === '1') {
    req.session.demoStudent = true;
    res.locals.demoMode = true;
    return next();
  }

  req.session.demoStudent = false;
  res.locals.demoMode = false;

  if (!req.session?.user) {
    return res.redirect('/login');
  }

  return requireRole('STUDENT')(req, res, next);
};
