'use strict';

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  return sendJson(res, status, { error });
}

module.exports = { sendJson, sendError };
