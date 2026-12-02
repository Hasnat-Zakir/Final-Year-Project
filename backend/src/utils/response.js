exports.ok = (res, data, meta, status = 200) =>
  res.status(status).json({ success: true, data, ...(meta && { meta }) });
exports.created = (res, data) => exports.ok(res, data, undefined, 201);
exports.noContent = (res) => res.status(204).end();
