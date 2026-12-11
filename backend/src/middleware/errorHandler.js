function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError)
    return res.status(400).json({ success:false, error:{ code:'VALIDATION_ERROR', message:'Request body must be valid JSON.' } });
  const status = err.status || 500;
  res.status(status).json({ success: false, error: { code: err.code || 'INTERNAL_ERROR', message: status === 500 ? 'Something went wrong.' : err.message } });
}
function httpError(status, code, message) { const e = new Error(message); e.status = status; e.code = code; return e; }
module.exports = { errorHandler, httpError };
