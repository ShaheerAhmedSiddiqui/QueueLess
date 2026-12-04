exports.requireRole = (...roles) => (req, res, next) => {
  const userRole = String(req.session?.user?.role || '').toUpperCase();
  const allowedRoles = roles.map(role => String(role).toUpperCase());

  if (!req.session?.user || !allowedRoles.includes(userRole)) {
    return res.status(403).send('403 - You are not allowed to view this page.');
  }

  next();
};
