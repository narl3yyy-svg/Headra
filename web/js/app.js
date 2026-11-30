// Headra in the browser: a compass card that turns so its N points north, true north by
// default (corrected with the World Magnetic Model for where you are), magnetic north
// with one tap, and a GPS panel. Same smoothing, colours and layout as the Android app.
// Everything happens on the device; nothing is sent anywhere.

import { qrSvg } from './qr.js';
import { magneticField } from './wmm.js';

const $ = (s) => document.querySelector(s);

const BG = '#12181e';
const NORTH = '#e53935';
const GRAY = '#808080';
const LTGRAY = '#cccccc';
const ALPHA = 0.12; // low-pass smoothing for the heading (lower = smoother)
const FIX_TIMEOUT_MS = 10_000; // an older GPS fix no longer counts as current
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const norm = (d) => ((d % 360) + 360) % 360;
const cardinal = (d) => POINTS[Math.round(d / 45) % 8];

const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(`headra-${k}`);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(`headra-${k}`, JSON.stringify(v));
    } catch {}
  },
};

/* ---------------------------------------------------------------- state */
let trueNorth = store.get('trueNorth', true);
// Declination changes slowly with distance, so the last place is a fine fallback.
let declination = store.get('declination', null);
let declinationFromLastFix = declination !== null;
let declinationAt = 0;
let hx = 0, hy = 0, haveHeading = false; // smoothed magnetic heading as a unit vector
let lowAccuracy = false;
let fix = null;
let locationState = 'unknown'; // unknown | denied | unavailable | ok
let sawSensor = false;

/* ---------------------------------------------------------------- heading */
// Heading of a device direction from the W3C orientation angles (Z-X'-Y'' rotation). When
// the phone lies flat it is the top edge; held upright, where the back camera points.
function headingFrom(alpha, beta, gamma) {
  const a = rad(alpha), b = rad(beta), g = rad(gamma);
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  // Rotation matrix columns in the Earth frame (x east, y north, z up).
  const top = [-cB * sA, cA * cB, sB];
  const back = [-(cA * sG + cG * sA * sB), -(sA * sG - cA * cG * sB), -cB * cG];
  const screenUp = cB * cG; // how much the screen faces up
  const v = Math.abs(screenUp) < 0.5 ? back : top;
  return norm(deg(Math.atan2(v[0], v[1])));
}

function addHeading(h) {
  sawSensor = true;
  const cx = Math.cos(rad(h)), cy = Math.sin(rad(h));
  if (!haveHeading) {
    hx = cx;
    hy = cy;
    haveHeading = true;
  } else {
    hx += ALPHA * (cx - hx);
    hy += ALPHA * (cy - hy);
  }
  requestDraw();
}

// Chrome and Edge on Android: orientation relative to magnetic north.
function onAbsolute(e) {
  if (e.alpha === null) return;
  addHeading(headingFrom(e.alpha, e.beta ?? 0, e.gamma ?? 0));
}

// Safari: a ready-made compass heading. Firefox: an absolute deviceorientation event.
function onOrientation(e) {
  if (typeof e.webkitCompassHeading === 'number') {
    lowAccuracy = e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25;
    addHeading(norm(e.webkitCompassHeading));
  } else if (e.absolute && e.alpha !== null) {
    addHeading(headingFrom(e.alpha, e.beta ?? 0, e.gamma ?? 0));
  }
}

function heading() {
  // The sensors measure magnetic north; add the declination for true north.
  let h = deg(Math.atan2(hy, hx));
  if (trueNorth && declination !== null) h += declination;
  return norm(h);
}

/* ---------------------------------------------------------------- location */
function setDeclinationFrom(pos) {
  const { latitude, longitude, altitude } = pos.coords;
  declination = magneticField(latitude, longitude, (altitude || 0) / 1000).declination;
  declinationFromLastFix = false;
  declinationAt = Date.now();
  store.set('declination', declination);
  refreshMode();
}

function startLocation() {
  if (!('geolocation' in navigator)) {
    locationState = 'unavailable';
    refreshMode();
    return;
  }
  navigator.geolocation.watchPosition(
    (pos) => {
      locationState = 'ok';
      const first = !fix;
      fix = pos;
      // Declination barely changes as you move; refreshing every few minutes is plenty.
      if (first || declinationFromLastFix || Date.now() - declinationAt > 5 * 60_000) setDeclinationFrom(pos);
      updateGps();
    },
    (err) => {
      locationState = err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable';
      refreshMode();
      updateGps();
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 30_000 }
  );
}

/* ---------------------------------------------------------------- header + notes */
function refreshMode() {
  const label = $('[data-mode-label]');
  const note = $('[data-note]');
  const d = declination === null ? null : `${declination >= 0 ? '+' : '−'}${Math.abs(declination).toFixed(1)}°`;
  let text;
  if (!trueNorth) {
    label.textContent = 'MAGNETIC NORTH · tap for true';
    text = d ? `Declination here ${d}` : '';
  } else {
    label.textContent = 'TRUE NORTH · tap for magnetic';
    if (d) text = `Declination ${d}${declinationFromLastFix ? ' (last known location)' : ''}`;
    else if (locationState === 'denied') text = 'Allow location for this site to get true north';
    else text = 'Waiting for GPS to correct to true north…';
  }
  note.textContent = lowAccuracy ? 'Low accuracy: wave the phone in a figure 8' : text;
  note.classList.toggle('warn', lowAccuracy);
  requestDraw();
}

$('[data-mode]').addEventListener('click', () => {
  trueNorth = !trueNorth;
  store.set('trueNorth', trueNorth);
  refreshMode();
});

/* ---------------------------------------------------------------- GPS panel */
function set(key, text, cls = '') {
  const el = document.querySelector(`[data-g="${key}"]`);
  el.textContent = text;
  el.className = cls;
}
const coord = (v, pos, neg) => `${Math.abs(v).toFixed(5)}° ${v >= 0 ? pos : neg}`;
function ago(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}

function updateGps() {
  const age = fix ? Date.now() - fix.timestamp : Infinity;
  const fresh = age < FIX_TIMEOUT_MS;
  if (locationState === 'denied') set('status', 'No permission', 'red');
  else if (locationState === 'unavailable' && !fix) set('status', 'Unavailable', 'red');
  else if (fresh) set('status', fix.coords.altitude !== null ? '3D fix' : '2D fix', 'green');
  else set('status', 'Searching…', 'amber');
  if (!fix) {
    for (const k of ['accuracy', 'lat', 'lon', 'alt', 'speed']) set(k, '—');
    set('age', 'never');
    return;
  }
  const c = fix.coords;
  const plain = fresh ? '' : 'stale';
  set('accuracy', `±${Math.round(c.accuracy)} m`, !fresh ? 'stale' : c.accuracy <= 10 ? 'green' : c.accuracy <= 30 ? 'amber' : 'red');
  set('lat', coord(c.latitude, 'N', 'S'), plain);
  set('lon', coord(c.longitude, 'E', 'W'), plain);
  set('alt', c.altitude !== null ? `${Math.round(c.altitude)} m` : '—', plain);
  set('speed', c.speed !== null && !Number.isNaN(c.speed) ? `${(c.speed * 3.6).toFixed(1)} km/h` : '—', plain);
  set('age', ago(age), fresh ? '' : 'amber');
}
setInterval(updateGps, 1000);

/* ---------------------------------------------------------------- dial */
const canvas = $('[data-dial]');
const ctx = canvas.getContext('2d');
let queued = false;
function requestDraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    draw();
  });
}

function draw() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);

  const approximate = trueNorth && declination === null;
  const hd = haveHeading ? heading() : 0;
  const readout = $('[data-heading]');
  readout.textContent = haveHeading ? `${approximate ? '~' : ''}${String(Math.round(hd) % 360).padStart(3, '0')}° ${cardinal(hd)}` : '---';
  readout.classList.toggle('approx', approximate);

  const cx = w / 2;
  const r = Math.max(40, Math.min(w * 0.42, (h - 40) / 2));
  const cy = 26 + r;

  // Fixed marker: which way the phone points.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r - 4);
  ctx.lineTo(cx - 10, cy - r - 22);
  ctx.lineTo(cx + 10, cy - r - 22);
  ctx.closePath();
  ctx.fill();

  // The rotating card.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad(-hd));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = GRAY;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let d = 0; d < 360; d += 5) {
    const len = d % 30 === 0 ? r * 0.12 : d % 10 === 0 ? r * 0.07 : r * 0.04;
    ctx.save();
    ctx.rotate(rad(d));
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, -r + len);
    ctx.strokeStyle = d === 0 ? NORTH : d % 30 === 0 ? '#fff' : GRAY;
    ctx.lineWidth = d % 30 === 0 ? 3 : 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const major = i % 2 === 0;
    ctx.save();
    ctx.rotate(rad(i * 45));
    ctx.font = `700 ${major ? Math.max(16, r * 0.17) : Math.max(12, r * 0.1)}px system-ui, sans-serif`;
    ctx.fillStyle = i === 0 ? NORTH : major ? '#fff' : LTGRAY;
    ctx.fillText(POINTS[i], 0, -r * 0.7);
    ctx.restore();
  }
  // Degree numbers every 30°, skipping the cardinal points.
  ctx.font = `${Math.max(10, r * 0.08)}px system-ui, sans-serif`;
  ctx.fillStyle = GRAY;
  for (let d = 30; d < 360; d += 30) {
    if (d % 90 === 0) continue;
    ctx.save();
    ctx.rotate(rad(d));
    ctx.fillText(String(d), 0, -r * 0.8);
    ctx.restore();
  }
  // Needle: the red end points north.
  const nw = r * 0.08, nl = r * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, -nl);
  ctx.lineTo(-nw, 0);
  ctx.lineTo(nw, 0);
  ctx.closePath();
  ctx.fillStyle = NORTH;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, nl);
  ctx.lineTo(-nw, 0);
  ctx.lineTo(nw, 0);
  ctx.closePath();
  ctx.fillStyle = '#cfd8dc';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, nw * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = BG;
  ctx.fill();
}
new ResizeObserver(requestDraw).observe(canvas);

/* ---------------------------------------------------------------- start */
let wakeLock = null;
async function keepAwake() {
  try {
    if (document.visibilityState === 'visible' && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen');
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (!wakeLock || wakeLock.released)) keepAwake();
});

function showNoSensor(reason) {
  if (reason) $('[data-nosensor-text]').textContent = reason;
  $('[data-qr]').innerHTML = qrSvg(location.href.split('#')[0], { label: 'Link to open Headra on your phone' });
  $('[data-nosensor]').hidden = false;
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  // Chrome and Edge give orientation relative to north; listen to both kinds, since
  // which one carries the compass differs between browsers.
  window.addEventListener('deviceorientationabsolute', onAbsolute);
  window.addEventListener('deviceorientation', onOrientation);
  startLocation();
  keepAwake();
  refreshMode();
  updateGps();
}

// Wait up to `ms` for the first real reading.
const gotReading = (ms) =>
  new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => (sawSensor ? resolve(true) : Date.now() - t0 > ms ? resolve(false) : setTimeout(tick, 100));
    tick();
  });

// Some browsers (Safari on iPhone and iPad, and sometimes others) only share the compass
// after a tap on a button. Ask that way; whatever the answer, keep listening and see.
function askWithTap(denied) {
  $('[data-start]').hidden = false;
  $('[data-go]').addEventListener('click', async () => {
    try {
      await DeviceOrientationEvent.requestPermission();
    } catch {}
    $('[data-start]').hidden = true;
    listen();
    if (!(await gotReading(2500))) showNoSensor(denied);
  }, { once: true });
}

const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canAsk = 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission === 'function';
const isComputer = !navigator.maxTouchPoints && matchMedia('(pointer: fine)').matches;
const DENIED = 'Headra can’t read the compass. Allow motion and orientation access for this site in your browser’s settings, then reload.';

async function start() {
  if (!('DeviceOrientationEvent' in window)) return showNoSensor();
  // iPhone and iPad never send compass data before a tap.
  if (iOS && canAsk) return askWithTap(DENIED);
  // Android and everything else: just listen.
  listen();
  if (await gotReading(1500)) return;
  if (isComputer) return showNoSensor();
  if (canAsk) return askWithTap(DENIED);
  if (!(await gotReading(2500))) showNoSensor(DENIED);
}
start();
refreshMode();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
