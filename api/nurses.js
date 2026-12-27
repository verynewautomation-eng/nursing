const { readStore, send } = require('./_store');

module.exports = (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const store = readStore();
  return send(res, 200, { ok: true, nurses: store.nurses });
};
