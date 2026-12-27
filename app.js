/* =========================================================
   ونس Care — Interactive Front-End & Full-Stack Client
   ========================================================= */

const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxYIh731rMQCUZdcL_tJFQBL1I_-98QsvAKbxaWq4zCv0qA85kfccWHrvU-YTB0WqamZQ/exec';

const SERVICES = [
  ['drip', 'حقن ومحاليل وكانيولا'],
  ['band', 'غيار جرح أو عملية'],
  ['flame', 'غيار حروق بسيطة'],
  ['elder', 'رعاية كبار السن'],
  ['gauge', 'قياس ضغط وسكر'],
  ['cross', 'خدمة تمريضية تانية']
];

const DEFAULT_WAYPOINTS = [
  { id: 'wp-1', name: 'المرور ومستشفى الكلى', street: 'شارع الحرية', pct: 0, eta: 7, status: 'تم استلام الطلب والتحرك من أمام مستشفى الكلى والمرور' },
  { id: 'wp-2', name: 'طريق شارع الحرية', street: 'بجوار المدارس', pct: 25, eta: 5, status: 'الممرض على شارع الحرية متجهاً لوسط ميت غمر' },
  { id: 'wp-3', name: 'ميدان المحطة', street: 'شارع أحمد عرابي', pct: 52, eta: 3, status: 'تجاوز ميدان المحطة وداخل شارع أحمد عرابي' },
  { id: 'wp-4', name: 'تقاطع 26 يوليو', street: 'قبل شارع الجيش', pct: 78, eta: 2, status: 'قرّب يوصل — دخل تقاطع شارع 26 يوليو' },
  { id: 'wp-5', name: 'برج الأطباء', street: 'شارع الجيش', pct: 100, eta: 0, status: 'وصل الممرض لبرج الأطباء بشارع الجيش بالسلامة!' }
];

const FALLBACK_REVIEWS = [
  {
    id: 'r-101', reviewer: 'د. هالة عبد الفتاح', relation: 'ابنة المريض', area: 'برج الأطباء — شارع الجيش',
    service: 'رعاية كبار السن', nurse: 'م. سلمى إبراهيم', rating: 5, punctuality: 5, hygiene: 5, care: 5,
    comment: 'كنت في الشغل وخايفة على والدي بعد ما ضغطه علي، طلبت ونس Care وشفت الممرض على الخريطة وهو خارج من عند مستشفى الكلى لحد ما وصل برج الأطباء. تعامل راقي جداً وطمّنوني بكل قراءة على الواتساب.',
    verified: true, date: '2026-12-24'
  },
  {
    id: 'r-102', reviewer: 'م. طارق الجمال', relation: 'ابن المريضة', area: 'شارع الحرية — أمام المرور',
    service: 'غيار جرح أو عملية', nurse: 'م. فاطمة الشافعي', rating: 5, punctuality: 5, hygiene: 5, care: 5,
    comment: 'أول مرة أشوف نظام تمريض منزلي في ميت غمر بالنظافة والدقة دي. أستاذة فاطمة حضرت في معادها بالظبط، معقمة كل حاجة، وشرحت لوالدتي الخطوات بصبر وابتسامة. ربنا يبارك فيكم.',
    verified: true, date: '2026-12-21'
  },
  {
    id: 'r-103', reviewer: 'الحاجة نادية سليمان', relation: 'المريضة نفسها', area: 'دقادوس — ميدان المحطة',
    service: 'حقن ومحاليل وكانيولا', nurse: 'م. محمود عبد الرحمن', rating: 4.5, punctuality: 5, hygiene: 5, care: 4.5,
    comment: 'أخدت الكانيولا من غير أي ألم تقريباً، والمحلول اتعلق بهدوء وأنا في سريري من غير ما أتبهدل في مواصلات أو زحمة المستشفى. السعر واضح من الأول زي ما اتقال.',
    verified: true, date: '2026-12-18'
  }
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const normDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
}

/* ---------- Sticky Header Scroll State ---------- */
const siteHeader = $('siteHeader');
window.addEventListener('scroll', () => {
  siteHeader.classList.toggle('scrolled', window.scrollY > 24);
}, { passive: true });

/* ---------- Scroll Reveal Fallback (MWG) ---------- */
if (
  !CSS.supports('(animation-timeline: view()) and (animation-range: entry)') &&
  window.matchMedia('(prefers-reduced-motion: no-preference)').matches
) {
  const revealEls = document.querySelectorAll('.reveal');
  revealEls.forEach((el) => el.classList.add('js-reveal-init'));
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      }
    }
  }, { threshold: 0.12 });
  revealEls.forEach((el) => io.observe(el));
}

/* ---------- Live Mit Ghamr Nurse Tracker Engine ---------- */
const routePath = $('routeActive');
const nurseMarker = $('nurseMarker');
const progressFill = $('progressFill');
const trackerShell = $('trackerShell');
const checkpointBar = $('checkpointBar');
const dispatchFeed = $('dispatchFeed');

let waypoints = DEFAULT_WAYPOINTS;
let totalDistanceKm = 2.4;
let totalDurationMin = 7;
let pathLen = 0;
let progress = 0; // 0 .. 1
let playing = false;
let speed = 1;
let rafId = null;
let lastFrameTime = 0;
let reachedIndex = -1;

function formatNowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function renderCheckpoints() {
  checkpointBar.innerHTML = waypoints.map((wp, idx) => `
    <button class="cp-btn" type="button" data-idx="${idx}">
      <strong>${idx + 1}. ${esc(wp.name)}</strong>
      <span>${esc(wp.street)}</span>
    </button>
  `).join('');

  checkpointBar.querySelectorAll('.cp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const target = waypoints[idx].pct / 100;
      progress = target;
      reachedIndex = -1;
      applyTrackerFrame(true);
      logUpToIndex(idx);
    });
  });
}

function logUpToIndex(maxIdx) {
  dispatchFeed.innerHTML = '';
  for (let i = 0; i <= maxIdx; i++) {
    const wp = waypoints[i];
    const row = document.createElement('div');
    row.className = 'feed-row' + (i === maxIdx ? ' active' : '');
    row.innerHTML = `<span class="feed-time">${formatNowTime()}</span><span>${esc(wp.status)}</span>`;
    dispatchFeed.prepend(row);
  }
}

function applyTrackerFrame(forceUpdate) {
  if (!pathLen) {
    pathLen = routePath.getTotalLength();
    routePath.style.strokeDasharray = `${pathLen}`;
  }
  const drawLen = pathLen * progress;
  routePath.style.strokeDashoffset = `${pathLen - drawLen}`;

  const pt = routePath.getPointAtLength(drawLen);
  nurseMarker.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

  const pct = Math.round(progress * 100);
  const remDist = Math.max(0, totalDistanceKm * (1 - progress));
  const remEta = Math.max(0, Math.ceil(totalDurationMin * (1 - progress)));

  $('kpiPct').textContent = `${pct}%`;
  $('kpiDist').textContent = `${remDist.toFixed(1)} كم`;
  $('kpiEta').textContent = remEta === 0 ? 'وصل!' : `${remEta} د`;
  progressFill.style.width = `${pct}%`;

  // Determine current checkpoint
  let activeIdx = 0;
  for (let i = 0; i < waypoints.length; i++) {
    if (pct >= waypoints[i].pct) activeIdx = i;
  }

  checkpointBar.querySelectorAll('.cp-btn').forEach((btn, i) => {
    btn.classList.toggle('current', i === activeIdx);
    btn.classList.toggle('done', i < activeIdx);
  });

  if (activeIdx !== reachedIndex || forceUpdate) {
    reachedIndex = activeIdx;
    const wp = waypoints[activeIdx];
    $('trackerStatusText').textContent = wp.status;
    $('heroStripTitle').textContent = pct >= 100
      ? 'م. محمود عبد الرحمن — وصل لبرج الأطباء!'
      : `م. محمود عبد الرحمن — متبقي ${remEta === 0 ? 'دقيقة' : remEta + ' دقائق'}`;
    $('heroStripSub').textContent = `${wp.name} • ${wp.street}`;
    if (!forceUpdate) {
      logUpToIndex(activeIdx);
    }
  }
}

function tick(now) {
  if (!playing) return;
  if (!lastFrameTime) lastFrameTime = now;
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  // Complete full Mit Ghamr route in ~18 seconds at 1x
  progress += (dt / 18) * speed;
  if (progress >= 1) {
    progress = 1;
    playing = false;
    trackerShell.classList.add('tracker-paused');
    applyTrackerFrame(false);
    toast('وصل الممرض لبرج الأطباء بشارع الجيش بالسلامة!');
    return;
  }

  applyTrackerFrame(false);
  rafId = requestAnimationFrame(tick);
}

function startTracker(resetIfDone = true) {
  if (resetIfDone && progress >= 0.99) {
    progress = 0;
    reachedIndex = -1;
  }
  playing = true;
  lastFrameTime = 0;
  trackerShell.classList.remove('tracker-paused');
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tick);
}

function pauseTracker() {
  playing = false;
  trackerShell.classList.add('tracker-paused');
  cancelAnimationFrame(rafId);
}

$('trackStartBtn').addEventListener('click', () => startTracker(true));
$('trackPauseBtn').addEventListener('click', () => {
  if (playing) {
    pauseTracker();
    toast('تم إيقاف المحاكاة مؤقتاً.');
  } else {
    startTracker(false);
  }
});
$('trackReplayBtn').addEventListener('click', () => {
  progress = 0;
  reachedIndex = -1;
  startTracker(true);
});

document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed) || 1;
    document.querySelectorAll('.speed-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  });
});

// Hero "اطلب تليفون وشوف الممرض بيتحرك" CTA
$('simulateCallBtn').addEventListener('click', () => {
  document.getElementById('tracker').scrollIntoView({ behavior: 'smooth', block: 'center' });
  progress = 0;
  reachedIndex = -1;
  setTimeout(() => {
    startTracker(true);
    toast('تم استلام اتصالك! م. محمود يتحرك الآن من أمام المرور ومستشفى الكلى.');
  }, 450);
});

/* ---------- Booking Form & Visit Pass ---------- */
$('chips').innerHTML = SERVICES.map((s, i) => `
  <label>
    <input type="radio" name="svc" id="svc${i}" value="${esc(s[1])}">
    <svg class="i" style="color:var(--teal)"><use href="#i-${s[0]}"/></svg>
    <span>${esc(s[1])}</span>
  </label>
`).join('');

const today = new Date();
$('date').min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const getSelectedSvc = () => document.querySelector('[name=svc]:checked')?.value;

function updatePass() {
  $('pSvc').textContent = getSelectedSvc() || 'لسه ما اخترتش';
  $('pWhen').textContent = [$('date').value, $('time').value].filter(Boolean).join('، ') || 'لسه';
  $('pSex').textContent = $('sex').value;
  $('pDep').textContent = $('urgent').checked ? 'من غير، زيارة عاجلة' : '50 جنيه، بيتخصم من الزيارة';
}

$('book').addEventListener('input', updatePass);
$('book').addEventListener('change', updatePass);

// Service feature cards auto-fill booking form
document.querySelectorAll('.pick-svc').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.service;
    const radio = [...document.querySelectorAll('[name=svc]')].find((r) => r.value === val);
    if (radio) radio.checked = true;
    updatePass();
    $('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast(`تم اختيار: ${val}`);
  });
});

function setFieldErr(el, msg) {
  const errEl = el.closest('label').querySelector('.err');
  errEl.textContent = msg;
  el.setAttribute('aria-invalid', String(Boolean(msg)));
  return msg ? el : null;
}

$('book').addEventListener('submit', async (e) => {
  e.preventDefault();
  const bad = [];
  const chosenSvc = getSelectedSvc();
  $('eSvc').textContent = chosenSvc ? '' : 'اختار الخدمة.';
  if (!chosenSvc) bad.push($('svc0'));

  const day = $('date').value;
  const tm = $('time').value;
  const ph = normDigits($('phone').value);
  const age = Number(normDigits($('age').value));

  bad.push(setFieldErr($('date'), !day ? 'اختار اليوم.' : day < $('date').min ? 'اليوم ده فات.' : ''));
  bad.push(setFieldErr($('time'), !tm ? 'اختار الساعة.' : (tm < '08:00' && !$('urgent').checked) ? 'قبل 8 الصبح علّم "زيارة عاجلة".' : ''));
  bad.push(setFieldErr($('name'), $('name').value.trim().length < 3 ? 'اكتب الاسم (3 حروف على الأقل).' : ''));
  bad.push(setFieldErr($('age'), age > 0 && age <= 120 ? '' : 'اكتب سن صحيح.'));
  bad.push(setFieldErr($('phone'), /^01[0125]\d{8}$/.test(ph) ? '' : 'الموبايل 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.'));
  bad.push(setFieldErr($('addr'), $('addr').value.trim().length < 5 ? 'اكتب العنوان بالتفصيل في ميت غمر.' : ''));
  $('eCon').textContent = $('consent').checked ? '' : 'لازم توافق علشان نسجل الطلب.';
  if (!$('consent').checked) bad.push($('consent'));

  const firstErr = bad.find(Boolean);
  if (firstErr) {
    firstErr.focus();
    return;
  }

  const payload = {
    svc: chosenSvc,
    day,
    tm,
    sex: $('sex').value,
    u: $('urgent').checked,
    name: $('name').value.trim(),
    age,
    ph,
    addr: $('addr').value.trim(),
    notes: $('notes').value.trim()
  };

  let order = {
    id: 'W' + Date.now().toString(36).slice(-5).toUpperCase(),
    ...payload,
    price: 150,
    st: payload.u ? 'في الطريق' : 'جديد',
    nurse: payload.sex === 'ممرضة' ? 'م. فاطمة الشافعي' : 'م. محمود عبد الرحمن'
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.order) order = data.order;
    } else {
      throw new Error('api fallback');
    }
  } catch (_) {
    // Fallback to Google Sheets webhook + localStorage
    fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(order) }).catch(() => {});
    const saved = JSON.parse(localStorage.getItem('wanas_orders') || '[]');
    saved.unshift(order);
    localStorage.setItem('wanas_orders', JSON.stringify(saved));
  }

  const msg = `السلام عليكم، طلب ${order.id}: ${order.svc}، يوم ${order.day} الساعة ${order.tm}${order.u ? ' (عاجل)' : ''} — ${order.addr}. محتاج تأكيد.`;
  $('done').innerHTML = `
    <h3 style="color:var(--green);margin-bottom:6px">تم تسجيل طلبك بنجاح — كود: ${esc(order.id)}</h3>
    <p style="margin-bottom:12px">الممرض المبدئي: <strong>${esc(order.nurse)}</strong>. ابعت الطلب واتساب لتأكيد السعر والميعاد فوراً.</p>
    <div style="display:flex;flex-wrap:wrap;gap:10px">
      <a class="btn" target="_blank" rel="noopener" href="https://wa.me/201147597400?text=${encodeURIComponent(msg)}">
        <svg class="i"><use href="#i-chat"/></svg>
        <span>ابعت الطلب واتساب</span>
      </a>
      <button class="btn alt" type="button" id="trackNewOrderBtn">
        <svg class="i"><use href="#i-pin"/></svg>
        <span>تتبّع الممرض الآن على الخريطة</span>
      </button>
    </div>
  `;
  $('done').hidden = false;
  $('trackNewOrderBtn').addEventListener('click', () => {
    document.getElementById('tracker').scrollIntoView({ behavior: 'smooth', block: 'center' });
    progress = 0;
    reachedIndex = -1;
    startTracker(true);
  });

  e.target.reset();
  updatePass();
  $('done').scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast(`تم حفظ الطلب ${order.id}`);
});

/* ---------- Patient & Family Reviews Model ---------- */
let allReviews = [];
let activeFilter = 'الكل';

function computeStats(reviews) {
  const count = reviews.length || 1;
  const sum = (fn) => reviews.reduce((a, r) => a + (Number(fn(r)) || 0), 0);
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    const b = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    breakdown[b] += 1;
  }
  return {
    count: reviews.length,
    average: Number((sum((r) => r.rating) / count).toFixed(1)),
    punctuality: Number((sum((r) => r.punctuality ?? r.rating) / count).toFixed(1)),
    hygiene: Number((sum((r) => r.hygiene ?? r.rating) / count).toFixed(1)),
    care: Number((sum((r) => r.care ?? r.rating) / count).toFixed(1)),
    breakdown
  };
}

function renderStats(stats) {
  $('avgScoreNum').textContent = stats.average.toFixed(1);
  $('heroAvgRating').textContent = `${stats.average.toFixed(1)} / 5`;
  const meter = $('avgStarMeter');
  meter.value = stats.average;
  meter.style.setProperty('--control-value', stats.average);
  meter.setAttribute('aria-valuetext', `${stats.average} من 5 نجوم`);
  $('avgCountLabel').textContent = `من واقع ${stats.count} تقييمات موثقة`;
  $('subPunctuality').textContent = stats.punctuality.toFixed(1);
  $('subHygiene').textContent = stats.hygiene.toFixed(1);
  $('subCare').textContent = stats.care.toFixed(1);

  $('ratingBars').innerHTML = [5, 4, 3, 2, 1].map((star) => {
    const c = stats.breakdown[star] || 0;
    const pct = stats.count ? Math.round((c / stats.count) * 100) : 0;
    return `
      <div class="bar-row">
        <span>${star} ★</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span style="text-align:end">${c}</span>
      </div>
    `;
  }).join('');
}

function renderReviews() {
  const list = activeFilter === 'الكل'
    ? allReviews
    : allReviews.filter((r) => r.service === activeFilter);

  if (!list.length) {
    $('reviewsList').innerHTML = '<div class="review-card"><p style="margin:0;color:var(--mute)">لا توجد تقييمات في هذا القسم حالياً.</p></div>';
    return;
  }

  $('reviewsList').innerHTML = list.map((r) => `
    <article class="review-card">
      <div class="review-head">
        <div class="review-author">
          <strong>${esc(r.reviewer)}</strong>
          <span>${esc(r.relation)} • ${esc(r.area)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <meter class="rating" min="0" max="5" value="${Number(r.rating)}" style="--control-value:${Number(r.rating)};--star-size:1.25rem" aria-valuetext="${r.rating} من 5">${r.rating} من 5</meter>
          <strong style="font-size:14px">${Number(r.rating).toFixed(1)}</strong>
        </div>
      </div>
      <p style="margin:0;color:var(--ink-soft)">"${esc(r.comment)}"</p>
      <div class="review-tags">
        ${r.verified ? '<span class="tag verified">✓ زيارة موثقة</span>' : ''}
        <span class="tag">${esc(r.service)}</span>
        <span class="tag">الممرض: ${esc(r.nurse || 'فريق ونس Care')}</span>
        <span class="tag" style="background:var(--bg-warm);color:var(--mute)">${esc(r.date || '')}</span>
      </div>
    </article>
  `).join('');
}

document.querySelectorAll('.filter-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    activeFilter = pill.dataset.filter;
    document.querySelectorAll('.filter-pill').forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
    renderReviews();
  });
});

// Accessible interactive half-star range rating (MWG guide)
const revRange = $('revRatingInput');
const revOutput = $('revRatingOutput');
function syncRatingInput() {
  revRange.style.setProperty('--control-value', revRange.value);
  revRange.setAttribute('aria-valuetext', `${revRange.value} من 5 نجوم`);
  revOutput.textContent = `${Number(revRange.value).toFixed(1)} / 5`;
}
syncRatingInput();
revRange.addEventListener('input', syncRatingInput);

$('reviewForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const reviewer = $('revName').value.trim();
  const comment = $('revComment').value.trim();
  const rating = Number(revRange.value);
  if (reviewer.length < 2 || comment.length < 6 || rating < 0.5) {
    $('revErr').textContent = 'من فضلك اكتب اسمك، اختار النجوم، واكتب تجربتك باختصار.';
    return;
  }
  $('revErr').textContent = '';

  const payload = {
    reviewer,
    relation: $('revRelation').value,
    area: $('revArea').value.trim() || 'ميت غمر',
    service: $('revService').value,
    nurse: 'م. محمود عبد الرحمن',
    rating,
    punctuality: Number($('revPunctuality').value),
    hygiene: Number($('revHygiene').value),
    care: rating,
    comment
  };

  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json();
      allReviews.unshift(data.review);
      renderStats(data.stats);
    } else {
      throw new Error('fallback');
    }
  } catch (_) {
    const localRev = { id: 'r-' + Date.now(), ...payload, verified: true, date: new Date().toISOString().slice(0, 10) };
    allReviews.unshift(localRev);
    renderStats(computeStats(allReviews));
  }

  activeFilter = 'الكل';
  document.querySelectorAll('.filter-pill').forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.filter === 'الكل')));
  renderReviews();
  e.target.reset();
  revRange.value = '5';
  syncRatingInput();
  toast('شكراً لك! تم نشر تقييمك وتحديث المتوسط.');
});

/* ---------- Operations Backend Dialog ---------- */
const opsDialog = $('opsDialog');
$('openOpsBtn').addEventListener('click', async () => {
  await loadOpsOrders();
  opsDialog.showModal();
});
$('closeOpsBtn').addEventListener('click', () => opsDialog.close());

async function loadOpsOrders() {
  const body = $('opsBody');
  body.innerHTML = '<p style="color:var(--mute)">جاري تحميل الطلبات من الخادم...</p>';
  let orders = [];
  try {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const data = await res.json();
      orders = data.orders || [];
    }
  } catch (_) {
    orders = JSON.parse(localStorage.getItem('wanas_orders') || '[]');
  }

  if (!orders.length) {
    body.innerHTML = '<p style="color:var(--mute)">لا توجد طلبات مسجلة بعد.</p>';
    return;
  }

  body.innerHTML = orders.map((o) => `
    <div class="ops-order">
      <div class="ops-order-top">
        <strong>#${esc(o.id)} — ${esc(o.name)} (${esc(o.age)} سنة)</strong>
        <span class="tag verified">${esc(o.st)}</span>
      </div>
      <div style="font-size:14px;color:var(--ink-soft)">
        <strong>الخدمة:</strong> ${esc(o.svc)} • <strong>الموعد:</strong> ${esc(o.day)} ${esc(o.tm)}<br>
        <strong>العنوان:</strong> ${esc(o.addr)}<br>
        <strong>الممرض:</strong> ${esc(o.nurse || 'غير محدد')} • <strong>موبايل:</strong> <bdi dir="ltr">${esc(o.ph)}</bdi>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        ${['تم التأكيد', 'في الطريق', 'وصل'].map((st) => `
          <button class="btn alt sm ops-status-btn" type="button" data-id="${esc(o.id)}" data-st="${st}">${st}</button>
        `).join('')}
      </div>
    </div>
  `).join('');

  body.querySelectorAll('.ops-status-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { id, st } = btn.dataset;
      try {
        await fetch(`/api/orders/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ st })
        });
      } catch (_) {}
      toast(`تم تحديث الطلب ${id} إلى: ${st}`);
      loadOpsOrders();
    });
  });
}

/* ---------- Bootstrap Initial Data from Backend ---------- */
async function init() {
  renderCheckpoints();
  applyTrackerFrame(true);
  logUpToIndex(0);
  updatePass();

  try {
    const [trackRes, revRes, healthRes] = await Promise.all([
      fetch('/api/track'),
      fetch('/api/reviews'),
      fetch('/api/health')
    ]);

    if (trackRes.ok) {
      const t = await trackRes.json();
      if (t.route?.waypoints?.length) {
        waypoints = t.route.waypoints;
        totalDistanceKm = t.route.distanceKm || 2.4;
        totalDurationMin = t.route.durationMinutes || 7;
        renderCheckpoints();
        applyTrackerFrame(true);
      }
      if (t.nurse) {
        $('trackerNurseName').textContent = t.nurse.name;
        $('trackerNurseRole').textContent = `${t.nurse.role} • ${t.nurse.license}`;
      }
    }

    if (revRes.ok) {
      const r = await revRes.json();
      allReviews = r.reviews || FALLBACK_REVIEWS;
      renderStats(r.stats || computeStats(allReviews));
    } else {
      throw new Error('rev fallback');
    }

    if (healthRes.ok) {
      const h = await healthRes.json();
      $('backendStatusText').textContent = `متصل بالخادم الخلفي • ${h.ordersCount} طلبات • ${h.reviewsCount} تقييمات`;
    }
  } catch (_) {
    allReviews = FALLBACK_REVIEWS;
    renderStats(computeStats(allReviews));
    $('backendStatusText').textContent = 'وضع العرض المحلي السريع (جاهز للمزامنة مع الخادم)';
  }

  renderReviews();

  // Gentle auto-start after a short pause so the hero/tracker feels alive immediately
  if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    setTimeout(() => {
      if (!playing && progress === 0) startTracker(false);
    }, 900);
  }
}

init();
