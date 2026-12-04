const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function csrfProtection(req, res, next) {
  if (!req.session) {
    return next(new Error('Session middleware must run before CSRF protection.'));
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  res.locals.csrfToken = req.session.csrfToken;

  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const suppliedToken = String(
    req.get('x-csrf-token') || req.body?._csrf || ''
  );
  const expectedToken = String(req.session.csrfToken);
  const supplied = Buffer.from(suppliedToken);
  const expected = Buffer.from(expectedToken);
  const valid = supplied.length === expected.length &&
    crypto.timingSafeEqual(supplied, expected);

  if (!valid) {
    const isApiRequest = /(^|\/)api\//.test(req.path);
    if (isApiRequest) {
      return res.status(403).json({
        success: false,
        message: 'The request security token is missing or invalid. Refresh the page and try again.'
      });
    }

    return res.status(403).send(
      'Invalid request security token. Refresh the page and try again.'
    );
  }

  next();
}

module.exports = csrfProtection;
