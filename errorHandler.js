function errorHandler(err, _req, res, _next) {
  console.error('[API Error]', err.message);
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record violates unique constraint.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist.' });
  }
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
}

module.exports = errorHandler;
