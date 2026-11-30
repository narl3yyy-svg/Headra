// Checks web/js/wmm.js against NOAA's WMM2025 test values (declination and inclination).
//   node tests/wmm.test.mjs
import { readFileSync } from 'node:fs';
import { magneticField } from '../web/js/wmm.js';

const here = new URL('.', import.meta.url);
const lines = readFileSync(new URL('WMM2025_TestValues.txt', here), 'utf8').split('\n');
let worst = 0;
let count = 0;
for (const l of lines) {
  if (!l.trim() || l.startsWith('#')) continue;
  const [year, altKm, lat, lon, decl, incl] = l.trim().split(/\s+/).map(Number);
  const r = magneticField(lat, lon, altKm, year);
  worst = Math.max(worst, Math.abs(r.declination - decl), Math.abs(r.inclination - incl));
  count++;
}
const ok = worst < 0.01;
console.log(`${ok ? 'ok' : 'FAIL'}: ${count} NOAA test points, largest difference ${worst.toFixed(4)}°`);
process.exit(ok ? 0 : 1);
