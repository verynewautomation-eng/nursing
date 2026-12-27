const { readStore, writeStore, normalizeDigits, send } = require('./_store');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const store = readStore();

  if (req.method === 'GET') {
    return send(res, 200, { ok: true, orders: store.orders });
  }

  if (req.method === 'POST') {
    let body = req.body || {};
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { return send(res, 400, { ok: false, error: 'بيانات غير صالحة.' }); }
    }
    const svc = String(body.svc || '').trim();
    const day = String(body.day || '').trim();
    const tm = String(body.tm || '').trim();
    const name = String(body.name || '').trim();
    const age = Number(normalizeDigits(body.age));
    const ph = normalizeDigits(body.ph);
    const addr = String(body.addr || '').trim();
    const sex = String(body.sex || 'أي حد متاح').trim();
    const u = Boolean(body.u);
    const notes = String(body.notes || '').trim();

    if (!svc || !day || !tm || name.length < 3 || !(age > 0 && age <= 120) || !/^01[0125]\d{8}$/.test(ph) || addr.length < 5) {
      return send(res, 422, { ok: false, error: 'من فضلك راجع بيانات الحجز المطلوبة.' });
    }

    const assigned = sex === 'ممرضة'
      ? store.nurses.find((n) => n.gender === 'ممرضة') || store.nurses[0]
      : store.nurses[0];

    const order = {
      id: 'W' + Date.now().toString(36).slice(-5).toUpperCase(),
      svc, day, tm, sex, u, name, age, ph, addr, notes,
      price: 150,
      st: u ? 'في الطريق' : 'جديد',
      nurse: assigned.name,
      origin: assigned.area || 'المرور ومستشفى الكلى — شارع الحرية',
      createdAt: new Date().toISOString()
    };

    store.orders.unshift(order);
    writeStore(store);

    if (store.meta.sheetUrl && typeof fetch === 'function') {
      fetch(store.meta.sheetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(order)
      }).catch(() => {});
    }

    return send(res, 201, { ok: true, order, assignedNurse: assigned });
  }

  return send(res, 405, { ok: false, error: 'Method not allowed' });
};
