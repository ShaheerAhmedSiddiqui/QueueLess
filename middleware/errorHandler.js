function isApiRequest(req) {
  return /(^|\/)api\//.test(req.originalUrl || req.path || '');
}

function notFound(req, res, next) {
  if (isApiRequest(req)) {
    return res.status(404).json({
      success: false,
      message: 'API endpoint not found.'
    });
  }

  res.status(404).render('errors/404', { title: 'Page not found' });
}

function errorHandler(err, req, res, next) {
  console.error(err);

  if (res.headersSent) return next(err);

  const status = Number(err.status) || 500;

  if (isApiRequest(req)) {
    const message = status >= 500
      ? 'An unexpected server error occurred.'
      : (err.message || 'The request could not be completed.');

    return res.status(status).json({
      success: false,
      message
    });
  }

  res.status(status).render(status === 403 ? 'errors/403' : 'errors/500', {
    title: status === 403 ? 'Access denied' : 'Something went wrong'
  });
}

module.exports = { notFound, errorHandler };
