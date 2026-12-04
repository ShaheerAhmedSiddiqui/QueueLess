function isApiRequest(req) {
  return /(^|\/)api\//.test(req.originalUrl || req.path || '');
}

exports.requireRole = (...roles) => (req, res, next) => {
  const userRole = String(req.session?.user?.role || '').toUpperCase();
  const allowedRoles = roles.map(role => String(role).toUpperCase());

  if (!req.session?.user || !allowedRoles.includes(userRole)) {
    if (isApiRequest(req)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to perform this action.'
      });
    }

    return res.status(403).send('403 - You are not allowed to view this page.');
  }

  next();
};
