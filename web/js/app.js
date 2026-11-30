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
// A location typed in by hand: true north without the browser's location at all (some
// Android browsers, such as some Chromium builds, crash when a page asks for location).
let manual = store.get('manual', null);
if (manual) {
  declination = magneticField(manual.lat, manual.lon, 0).declination;
  declinationFromLastFix = false;
}
let hx = 0, hy = 0, haveHeading = false; // smoothed magnetic heading as a unit vector
let lowAccuracy = false;
let fix = null;
let locationState = 'unknown'; // unknown | denied | unavailable | ok
let sawSensor = false;

/* ---------------------------------------------------------------- heading */
// Heading from the phone's orientation in the Earth frame (x east, y north, z up). When the
// phone lies flat it is where the top edge points; held upright, where the back camera points.
function headingFromVectors(top, back, screenUp) {
  const v = Math.abs(screenUp) < 0.5 ? back : top;
  return norm(deg(Math.atan2(v[0], v[1])));
}

// From the W3C orientation angles (Z-X'-Y'' rotation).
function headingFrom(alpha, beta, gamma) {
  const a = rad(alpha), b = rad(beta), g = rad(gamma);
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  const top = [-cB * sA, cA * cB, sB];
  const back = [-(cA * sG + cG * sA * sB), -(sA * sG - cA * cG * sB), -cB * cG];
  return headingFromVectors(top, back, cB * cG);
}

// From a device-to-Earth quaternion [x, y, z, w] (Generic Sensor API).
function headingFromQuaternion([x, y, z, w]) {
  const top = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
  const back = [-2 * (x * z + y * w), -2 * (y * z - x * w), -(1 - 2 * (x * x + y * y))];
  return headingFromVectors(top, back, 1 - 2 * (x * x + y * y));
}

// Chrome, Edge and Samsung Internet on Android: the Generic Sensor API, which also reports
// exactly why the compass can't be used (blocked, missing...).
let sensor = null;
let sensorError = '';
let orientationEvents = 0;
function startOrientationSensor() {
  if (!window.AbsoluteOrientationSensor || sensor) return;
  try {
    sensor = new AbsoluteOrientationSensor({ frequency: 30, referenceFrame: 'device' });
    sensor.addEventListener('reading', () => {
      if (sensor?.quaternion) addHeading(headingFromQuaternion(sensor.quaternion), 'sensor');
    });
    sensor.addEventListener('error', (e) => {
      sensorError = `${e.error?.name || 'Error'}: ${e.error?.message || ''}`.trim();
      sensor = null;
    });
    sensor.start();
  } catch (e) {
    sensorError = `${e.name}: ${e.message}`;
    sensor = null;
  }
}

// Use one compass source: the first that delivers. Running two at once is wasted work, and
// on some phones a strain on the browser.
let source = '';
function addHeading(h, from) {
  if (!source) {
    source = from;
    if (from === 'event' && sensor) {
      try { sensor.stop(); } catch {}
      sensor = null;
    } else if (from === 'sensor') {
      window.removeEventListener('deviceorientationabsolute', onAbsolute);
      window.removeEventListener('deviceorientation', onOrientation);
    }
  } else if (from !== source) return;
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
  orientationEvents++;
  if (e.alpha === null) return;
  addHeading(headingFrom(e.alpha, e.beta ?? 0, e.gamma ?? 0), 'event');
}

// Safari: a ready-made compass heading. Firefox: an absolute deviceorientation event.
function onOrientation(e) {
  orientationEvents++;
  if (typeof e.webkitCompassHeading === 'number') {
    lowAccuracy = e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25;
    addHeading(norm(e.webkitCompassHeading), 'event');
  } else if (e.absolute && e.alpha !== null) {
    addHeading(headingFrom(e.alpha, e.beta ?? 0, e.gamma ?? 0), 'event');
  }
}

function heading() {
  // The sensors measure magnetic north; add the declination for true north.
  let h = deg(Math.atan2(hy, hx));
  if (trueNorth && declination !== null) h += declination;
  return norm(h);
}

/* ---------------------------------------------------------------- location */
/** Read a place from text: "36.17, -115.14", "36.17° N 115.14° W", or a maps link with "@lat,lon". */
function parsePlace(text) {
  const t = String(text).trim();
  const at = t.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) || t.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  let lat, lon;
  if (at) [lat, lon] = [Number(at[1]), Number(at[2])];
  else {
    const parts = [...t.matchAll(/(-?\d+(?:\.\d+)?)\s*°?\s*([NSEWnsew])?/g)];
    if (parts.length < 2) return null;
    const val = (m, neg) => (m[2] && neg.includes(m[2].toUpperCase()) ? -Math.abs(Number(m[1])) : Number(m[1]));
    lat = val(parts[0], 'S');
    lon = val(parts[1], 'W');
    // "115.14 W, 36.17 N": hemisphere letters say which is which.
    if (/[EW]/i.test(parts[0][2] || '') && /[NS]/i.test(parts[1][2] || '')) [lat, lon] = [val(parts[1], 'S'), val(parts[0], 'W')];
  }
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
  return { lat, lon };
}

function setManual(place) {
  manual = place;
  store.set('manual', place);
  if (place) {
    declination = magneticField(place.lat, place.lon, 0).declination;
    declinationFromLastFix = false;
    store.set('declination', declination);
  }
  refreshMode();
}

const manualSheet = $('[data-manual]');
const manualInput = $('[data-manual-input]');
const manualError = $('[data-manual-error]');
function openManual() {
  manualInput.value = manual ? `${manual.lat.toFixed(4)}, ${manual.lon.toFixed(4)}` : '';
  manualError.hidden = true;
  $('[data-manual-clear]').hidden = !manual;
  manualSheet.hidden = false;
  manualInput.focus();
}
$('[data-manual-open]').addEventListener('click', openManual);
$('[data-manual-cancel]').addEventListener('click', () => (manualSheet.hidden = true));
$('[data-manual-clear]').addEventListener('click', () => {
  setManual(null);
  manualSheet.hidden = true;
});
$('[data-manual-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const place = parsePlace(manualInput.value);
  if (!place) {
    manualError.textContent = 'Enter a latitude and a longitude, for example 36.17, -115.14';
    manualError.hidden = false;
    return;
  }
  setManual(place);
  manualSheet.hidden = true;
});

function setDeclinationFrom(pos) {
  const { latitude, longitude, altitude } = pos.coords;
  declination = magneticField(latitude, longitude, (altitude || 0) / 1000).declination;
  declinationFromLastFix = false;
  declinationAt = Date.now();
  store.set('declination', declination);
  refreshMode();
}

// Location is asked for only when you tap "Use my location" (or when it's already allowed).
// True north needs one rough position; live GPS for the panel starts a moment later.
// Headra remembers how far it got: if the browser closed while getting location last time,
// it keeps true north but leaves live GPS off until you turn it on.
const stage = store.get('stage', '');
let gpsSafeMode = stage === 'locating' || stage === 'gps';
let watching = false;
function setStage(s) {
  store.set('stage', s);
}
// A normal close or reload isn't a crash.
window.addEventListener('pagehide', () => {
  const s = store.get('stage', '');
  if (s === 'locating' || s === 'gps') setStage(fix ? 'ok' : '');
});

function locationError(err) {
  locationState = err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable';
  setStage(locationState === 'denied' ? '' : store.get('stage', ''));
  refreshMode();
  updateGps();
}

function startLocation() {
  if (!('geolocation' in navigator)) {
    locationState = 'unavailable';
    refreshMode();
    return;
  }
  $('[data-locate]').hidden = true;
  locationState = 'asking';
  refreshMode();
  setStage('locating');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locationState = 'ok';
      setStage('declination');
      setDeclinationFrom(pos);
      fix = pos;
      updateGps();
      if (!gpsSafeMode) setTimeout(startLiveGps, 1500);
      else updateGps();
    },
    locationError,
    { enableHighAccuracy: false, maximumAge: 15 * 60_000, timeout: 30_000 }
  );
}

function startLiveGps() {
  if (watching || !('geolocation' in navigator)) return;
  watching = true;
  gpsSafeMode = false;
  $('[data-gps-start]').hidden = true;
  setStage('gps');
  navigator.geolocation.watchPosition(
    (pos) => {
      locationState = 'ok';
      fix = pos;
      setStage('ok');
      // Declination barely changes as you move; refreshing every few minutes is plenty.
      if (declinationFromLastFix || Date.now() - declinationAt > 5 * 60_000) setDeclinationFrom(pos);
      updateGps();
    },
    locationError,
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 30_000 }
  );
}

$('[data-locate]').addEventListener('click', startLocation);
$('[data-gps-start]').addEventListener('click', startLiveGps);

// Already allowed: no prompt will appear, so carry on as before. Otherwise wait for the tap.
async function initLocation() {
  let state = 'prompt';
  try {
    state = (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {}
  // After a crash while locating, wait for a tap even if location is allowed.
  if (state === 'granted' && stage !== 'locating') startLocation();
  else {
    if (state === 'denied') locationState = 'denied';
    $('[data-locate]').hidden = false;
    refreshMode();
  }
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
    if (stage === 'locating' && !fix && !manual) text = 'Your browser closed while finding your location. Some Android browsers do that: set your location by hand instead, or use Chrome or Firefox.';
    else if (d) text = `Declination ${d}${manual && !fix ? ' (location set by hand)' : declinationFromLastFix ? ' (last known location)' : ''}`;
    else if (locationState === 'denied') text = 'Location is blocked for this site. Allow it in the browser’s site settings, or set your location by hand.';
    else if (locationState === 'asking') text = 'Finding your location for true north…';
    else text = 'Showing magnetic north until location is known.';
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
  else if (!fix && locationState !== 'asking' && locationState !== 'ok') set('status', 'Off', '');
  else if (!watching && fix) set('status', gpsSafeMode ? 'Live GPS off' : 'Starting…', gpsSafeMode ? 'amber' : '');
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

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  // Listen to everything the browser offers; whichever carries the compass wins.
  window.addEventListener('deviceorientationabsolute', onAbsolute);
  window.addEventListener('deviceorientation', onOrientation);
  startOrientationSensor();
  initLocation();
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

const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canAsk = () => 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission === 'function';
// A mouse or trackpad as the main pointer means a computer (even with a touchscreen).
const isComputer = () => matchMedia('(pointer: fine)').matches;

/** On a computer: offer the phone. */
function showComputer() {
  $('[data-qr]').innerHTML = qrSvg(location.href.split('#')[0], { label: 'Link to open Headra on your phone' });
  $('[data-qr-wrap]').hidden = false;
  $('[data-nosensor]').hidden = false;
}

/** On a phone or tablet that sends no compass data: say why, as precisely as we can. */
async function showProblem() {
  let blocked = /NotAllowed|Security/.test(sensorError);
  try {
    const states = await Promise.all(['accelerometer', 'gyroscope', 'magnetometer'].map((name) =>
      navigator.permissions.query({ name }).then((r) => r.state).catch(() => 'unknown')));
    if (states.includes('denied')) blocked = true;
  } catch {}
  $('[data-nosensor-title]').textContent = 'Headra can’t read the compass';
  $('[data-nosensor-text]').textContent = blocked
    ? 'Motion sensors are blocked for this site. In Chrome: tap the icon left of the address › Permissions (or Site settings) › Motion sensors › Allow. Then reload this page.'
    : iOS
      ? 'Allow motion access: Settings › Safari › Advanced › Website Data, remove apps.narl3y.bid, then reload this page and tap Start › Allow.'
      : 'Your browser isn’t sharing compass data with this page. Check that motion sensors are allowed for this site (Chrome: Settings › Site settings › Motion sensors), and reload. If it still fails, try Chrome.';
  $('[data-qr-wrap]').hidden = true;
  $('[data-details]').textContent = `Details: ${navigator.userAgent.match(/(SamsungBrowser|Firefox|EdgA|OPR|Chrome|Safari)\/[\d.]+/)?.[0] || 'browser'} · orientation events ${orientationEvents} · sensor ${sensorError || (window.AbsoluteOrientationSensor ? 'no readings' : 'not offered')}${blocked ? ' · blocked' : ''}`;
  $('[data-details]').hidden = false;
  $('[data-retry]').hidden = false;
  $('[data-nosensor]').hidden = false;
}
$('[data-retry]').addEventListener('click', () => location.reload());

// Safari on iPhone and iPad (and a few others) only share the compass after a tap.
function askWithTap() {
  $('[data-start]').hidden = false;
  $('[data-go]').addEventListener('click', async () => {
    try {
      await DeviceOrientationEvent.requestPermission();
    } catch {}
    $('[data-start]').hidden = true;
    listen();
    startOrientationSensor();
    if (!(await gotReading(2500))) showProblem();
  }, { once: true });
}

async function start() {
  if (iOS && canAsk()) return askWithTap(); // iPhone and iPad send nothing before a tap
  listen(); // Android and everything else: just listen
  if (await gotReading(1500)) return;
  if (isComputer()) return showComputer();
  if (canAsk()) return askWithTap();
  if (!(await gotReading(2500))) showProblem();
}
start();
if (gpsSafeMode) $('[data-gps-start]').hidden = false;
refreshMode();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
