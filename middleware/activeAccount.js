const User = require('../models/User');

function isApiRequest(req) {
  const url = req.originalUrl || req.path || '';
  return url.includes('/api/');
}

function rejectSession(req, res, next) {
  const respond = () => {
    if (isApiRequest(req)) {
      return res.status(401).json({
        success: false,
        message: 'This account is inactive or no longer authorized. Please sign in again.'
      });
    }
    return res.redirect('/login?status=account-disabled');
  };

  if (typeof req.session?.destroy === 'function') {
    return req.session.destroy(error => error ? next(error) : respond());
  }

  if (req.session) delete req.session.user;
  return respond();
}

async function requireActiveAccount(req, res, next) {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id) return next();

  try {
    const account = await User.getAuthState(sessionUser.id);
    const databaseRole = String(account?.role || '').toUpperCase();
    const sessionRole = String(sessionUser.role || '').toUpperCase();

    if (!account || !account.is_active || !databaseRole || databaseRole !== sessionRole) {
      return rejectSession(req, res, next);
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireActiveAccount;
