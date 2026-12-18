function sanitizeErrorForLog(err) {
  if (!err) return 'Unknown error';
  const summary = {
    name: err.name || 'Error',
    message: err.message || 'Unknown error',
    ...(err.code ? { code: err.code } : {}),
    ...(err.statusCode ? { statusCode: err.statusCode } : {})
  };
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    summary.stack = String(err.stack).split('\n').slice(0, 4).join(' | ');
  }
  return summary;
}

function logServerError(label, err) {
  console.error(label, sanitizeErrorForLog(err));
}

module.exports = { logServerError, sanitizeErrorForLog };
