const { readStore, send } = require('./_store');

module.exports = (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const store = readStore();
  return send(res, 200, {
    ok: true,
    service: 'wanas-care-backend',
    city: store.meta.city,
    ordersCount: store.orders.length,
    reviewsCount: store.reviews.length,
    nursesCount: store.nurses.length,
    timestamp: new Date().toISOString()
  });
};
