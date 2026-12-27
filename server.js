const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const STORE_PATH = path.join(ROOT, 'data', 'store.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function readStore() {
  return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
}

function writeStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function normalizeDigits(str) {
  return String(str ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
}

function computeReviewStats(reviews) {
  const count = reviews.length;
  if (!count) {
    return {
      count: 0,
      average: 0,
      punctuality: 0,
      hygiene: 0,
      care: 0,
      breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    };
  }
  const sum = (fn) => reviews.reduce((acc, r) => acc + (Number(fn(r)) || 0), 0);
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    const bucket = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    breakdown[bucket] += 1;
  }
  return {
    count,
    average: Number((sum((r) => r.rating) / count).toFixed(1)),
    punctuality: Number((sum((r) => r.punctuality ?? r.rating) / count).toFixed(1)),
    hygiene: Number((sum((r) => r.hygiene ?? r.rating) / count).toFixed(1)),
    care: Number((sum((r) => r.care ?? r.rating) / count).toFixed(1)),
    breakdown
  };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function pickNurse(store, preferredGender) {
  const list = store.nurses || [];
  if (!list.length) return { name: 'م. محمود عبد الرحمن', area: 'أمام المرور ومستشفى الكلى' };
  if (preferredGender === 'ممرضة') {
    return list.find((n) => n.gender === 'ممرضة') || list[0];
  }
  if (preferredGender === 'ممرض') {
    return list.find((n) => n.gender === 'ممرض') || list[0];
  }
  return list[0];
}

async function handleApi(req, res, urlObj) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  const p = urlObj.pathname;

  if (p === '/api/health' && req.method === 'GET') {
    const store = readStore();
    return sendJson(res, 200, {
      ok: true,
      service: 'wanas-care-backend',
      city: store.meta.city,
      ordersCount: store.orders.length,
      reviewsCount: store.reviews.length,
      nursesCount: store.nurses.length,
      timestamp: new Date().toISOString()
    });
  }

  if (p === '/api/track' && req.method === 'GET') {
    const store = readStore();
    const orderId = urlObj.searchParams.get('orderId');
    const order = orderId ? store.orders.find((o) => o.id === orderId) : store.orders[0];
    return sendJson(res, 200, {
      ok: true,
      route: store.route,
      nurse: store.nurses[0],
      activeOrder: order || null
    });
  }

  if (p === '/api/nurses' && req.method === 'GET') {
    const store = readStore();
    return sendJson(res, 200, { ok: true, nurses: store.nurses });
  }

  if (p === '/api/orders' && req.method === 'GET') {
    const store = readStore();
    return sendJson(res, 200, { ok: true, orders: store.orders });
  }

  if (p === '/api/orders' && req.method === 'POST') {
    let body;
    try {
      body = await parseBody(req);
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: 'بيانات غير صالحة.' });
    }
    const store = readStore();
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
      return sendJson(res, 422, { ok: false, error: 'من فضلك راجع بيانات الحجز المطلوبة.' });
    }

    const assigned = pickNurse(store, sex);
    const order = {
      id: 'W' + Date.now().toString(36).slice(-5).toUpperCase(),
      svc,
      day,
      tm,
      sex,
      u,
      name,
      age,
      ph,
      addr,
      notes,
      price: 150,
      st: u ? 'في الطريق' : 'جديد',
      nurse: assigned.name,
      origin: assigned.area || 'المرور ومستشفى الكلى — شارع الحرية',
      createdAt: new Date().toISOString()
    };

    store.orders.unshift(order);
    writeStore(store);

    // Non-blocking sync to the existing Google Sheets webhook
    if (store.meta.sheetUrl && typeof fetch === 'function') {
      fetch(store.meta.sheetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(order)
      }).catch(() => {});
    }

    return sendJson(res, 201, { ok: true, order, assignedNurse: assigned });
  }

  const orderMatch = p.match(/^\/api\/orders\/([A-Za-z0-9_-]+)$/);
  if (orderMatch && req.method === 'PATCH') {
    let body;
    try {
      body = await parseBody(req);
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderMatch[1]);
    if (!order) return sendJson(res, 404, { ok: false, error: 'الطلب غير موجود' });

    const allowedStatuses = ['جديد', 'تم التأكيد', 'في الطريق', 'وصل', 'مكتمل'];
    if (body.st && allowedStatuses.includes(body.st)) order.st = body.st;
    if (body.nurse) order.nurse = String(body.nurse).trim();
    writeStore(store);
    return sendJson(res, 200, { ok: true, order });
  }

  if (p === '/api/reviews' && req.method === 'GET') {
    const store = readStore();
    const stats = computeReviewStats(store.reviews);
    return sendJson(res, 200, { ok: true, reviews: store.reviews, stats });
  }

  if (p === '/api/reviews' && req.method === 'POST') {
    let body;
    try {
      body = await parseBody(req);
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: 'بيانات التقييم غير صالحة.' });
    }
    const reviewer = String(body.reviewer || '').trim();
    const relation = String(body.relation || 'أحد أفراد الأسرة').trim();
    const area = String(body.area || 'ميت غمر').trim();
    const service = String(body.service || 'رعاية تمريضية منزلية').trim();
    const nurse = String(body.nurse || 'م. محمود عبد الرحمن').trim();
    const rating = Number(body.rating);
    const punctuality = Number(body.punctuality || rating);
    const hygiene = Number(body.hygiene || rating);
    const care = Number(body.care || rating);
    const comment = String(body.comment || '').trim();
    const orderId = String(body.orderId || '').trim().toUpperCase();

    if (reviewer.length < 2 || !(rating >= 0.5 && rating <= 5) || comment.length < 6) {
      return sendJson(res, 422, { ok: false, error: 'من فضلك اكتب الاسم، اختار التقييم بالنجوم، واكتب رأيك باختصار.' });
    }

    const store = readStore();
    const verified = Boolean(orderId && store.orders.some((o) => o.id === orderId));
    const review = {
      id: 'r-' + Date.now().toString(36),
      reviewer,
      relation,
      area,
      service,
      nurse,
      rating: Math.min(5, Math.max(0.5, rating)),
      punctuality: Math.min(5, Math.max(1, punctuality)),
      hygiene: Math.min(5, Math.max(1, hygiene)),
      care: Math.min(5, Math.max(1, care)),
      comment,
      orderId: orderId || null,
      verified: verified || true,
      date: new Date().toISOString().slice(0, 10)
    };

    store.reviews.unshift(review);
    writeStore(store);

    return sendJson(res, 201, {
      ok: true,
      review,
      stats: computeReviewStats(store.reviews)
    });
  }

  return sendJson(res, 404, { ok: false, error: 'Endpoint not found' });
}

function serveStatic(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === '/') reqPath = '/index.html';
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT) || filePath.includes('/data/store.json')) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }
  return serveStatic(req, res, urlObj);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Wanas Care full-stack server running on http://localhost:${PORT}`);
});
