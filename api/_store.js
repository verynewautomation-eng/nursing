const fs = require('fs');
const path = require('path');

const SEED_PATH = path.join(process.cwd(), 'data', 'store.json');
const TMP_PATH = '/tmp/wanas-care-store.json';

function readStore() {
  try {
    if (fs.existsSync(TMP_PATH)) {
      return JSON.parse(fs.readFileSync(TMP_PATH, 'utf8'));
    }
  } catch (_) {}
  return JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
}

function writeStore(store) {
  try {
    fs.writeFileSync(TMP_PATH, JSON.stringify(store), 'utf8');
  } catch (_) {}
}

function computeReviewStats(reviews) {
  const count = reviews.length;
  if (!count) {
    return { count: 0, average: 0, punctuality: 0, hygiene: 0, care: 0, breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } };
  }
  const sum = (fn) => reviews.reduce((acc, r) => acc + (Number(fn(r)) || 0), 0);
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    const b = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    breakdown[b] += 1;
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

function normalizeDigits(str) {
  return String(str ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
}

function send(res, status, data) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.statusCode = status;
  res.end(JSON.stringify(data));
}

module.exports = { readStore, writeStore, computeReviewStats, normalizeDigits, send };
