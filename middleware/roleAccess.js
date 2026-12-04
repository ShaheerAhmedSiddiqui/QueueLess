const { requireRole } = require('./roleMiddleware');

// Explicitly requested previews are available only outside production.
// Preview mode is read-only and uses fictional sample data.
module.exports = (role, sessionFlag) => (req, res, next) => {
  if (process.env.NODE_ENV !== 'production' && req.query.preview === '1') {
    req.session[sessionFlag] = true;
    res.locals.demoMode = true;
    return next();
  }

  req.session[sessionFlag] = false;
  res.locals.demoMode = false;
  return requireRole(role)(req, res, next);
};
