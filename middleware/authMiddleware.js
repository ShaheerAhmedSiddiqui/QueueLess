function isApiRequest(req) {
  return /(^|\/)api\//.test(req.originalUrl || req.path || '');
}

exports.requireAuth = (req, res, next) => {
  if (!req.session?.user) {
    if (isApiRequest(req)) {
      return res.status(401).json({
        success: false,
        message: 'Authentication is required. Please sign in again.'
      });
    }

    return res.redirect('/login');
  }

  next();
};
