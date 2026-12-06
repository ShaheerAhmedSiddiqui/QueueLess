const { requireRole } = require('./roleMiddleware');
const requireActiveAccount = require('./activeAccount');

// Preview is deliberately read-only and must never be available in production.
module.exports = (role, sessionFlag) => (req, res, next) => {
  if (process.env.NODE_ENV !== 'production' && req.query.preview === '1') {
    req.session[sessionFlag] = true;
    res.locals.demoMode = true;
    return next();
  }

  req.session[sessionFlag] = false;
  res.locals.demoMode = false;

  if (!req.session?.user) return res.redirect('/login');

  return requireActiveAccount(req, res, error => {
    if (error) return next(error);
    return requireRole(role)(req, res, next);
  });
};
