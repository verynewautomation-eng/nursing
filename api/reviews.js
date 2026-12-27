const { readStore, writeStore, computeReviewStats, send } = require('./_store');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const store = readStore();

  if (req.method === 'GET') {
    return send(res, 200, { ok: true, reviews: store.reviews, stats: computeReviewStats(store.reviews) });
  }

  if (req.method === 'POST') {
    let body = req.body || {};
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { return send(res, 400, { ok: false, error: 'بيانات التقييم غير صالحة.' }); }
    }
    const reviewer = String(body.reviewer || '').trim();
    const rating = Number(body.rating);
    const comment = String(body.comment || '').trim();

    if (reviewer.length < 2 || !(rating >= 0.5 && rating <= 5) || comment.length < 6) {
      return send(res, 422, { ok: false, error: 'من فضلك اكتب الاسم، اختار التقييم بالنجوم، واكتب رأيك باختصار.' });
    }

    const review = {
      id: 'r-' + Date.now().toString(36),
      reviewer,
      relation: String(body.relation || 'أحد أفراد الأسرة').trim(),
      area: String(body.area || 'ميت غمر').trim(),
      service: String(body.service || 'رعاية تمريضية منزلية').trim(),
      nurse: String(body.nurse || 'م. محمود عبد الرحمن').trim(),
      rating: Math.min(5, Math.max(0.5, rating)),
      punctuality: Math.min(5, Math.max(1, Number(body.punctuality || rating))),
      hygiene: Math.min(5, Math.max(1, Number(body.hygiene || rating))),
      care: Math.min(5, Math.max(1, Number(body.care || rating))),
      comment,
      orderId: body.orderId ? String(body.orderId).trim().toUpperCase() : null,
      verified: true,
      date: new Date().toISOString().slice(0, 10)
    };

    store.reviews.unshift(review);
    writeStore(store);
    return send(res, 201, { ok: true, review, stats: computeReviewStats(store.reviews) });
  }

  return send(res, 405, { ok: false, error: 'Method not allowed' });
};
