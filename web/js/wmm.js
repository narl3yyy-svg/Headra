// World Magnetic Model 2025 (WMM2025): magnetic declination anywhere on Earth, so the
// compass can point to true north. Coefficients from NOAA's WMM2025 release (public domain,
// https://www.ncei.noaa.gov/products/world-magnetic-model), valid 2025.0 to 2030.0.
// Checked against NOAA's published test values (tests/wmm.test.mjs).

const EPOCH = 2025.0;
// n m g h dg/dt dh/dt  (nT, nT/year)
const COF = `
1 0 -29351.8 0.0 12.0 0.0
1 1 -1410.8 4545.4 9.7 -21.5
2 0 -2556.6 0.0 -11.6 0.0
2 1 2951.1 -3133.6 -5.2 -27.7
2 2 1649.3 -815.1 -8.0 -12.1
3 0 1361.0 0.0 -1.3 0.0
3 1 -2404.1 -56.6 -4.2 4.0
3 2 1243.8 237.5 0.4 -0.3
3 3 453.6 -549.5 -15.6 -4.1
4 0 895.0 0.0 -1.6 0.0
4 1 799.5 278.6 -2.4 -1.1
4 2 55.7 -133.9 -6.0 4.1
4 3 -281.1 212.0 5.6 1.6
4 4 12.1 -375.6 -7.0 -4.4
5 0 -233.2 0.0 0.6 0.0
5 1 368.9 45.4 1.4 -0.5
5 2 187.2 220.2 0.0 2.2
5 3 -138.7 -122.9 0.6 0.4
5 4 -142.0 43.0 2.2 1.7
5 5 20.9 106.1 0.9 1.9
6 0 64.4 0.0 -0.2 0.0
6 1 63.8 -18.4 -0.4 0.3
6 2 76.9 16.8 0.9 -1.6
6 3 -115.7 48.8 1.2 -0.4
6 4 -40.9 -59.8 -0.9 0.9
6 5 14.9 10.9 0.3 0.7
6 6 -60.7 72.7 0.9 0.9
7 0 79.5 0.0 -0.0 0.0
7 1 -77.0 -48.9 -0.1 0.6
7 2 -8.8 -14.4 -0.1 0.5
7 3 59.3 -1.0 0.5 -0.8
7 4 15.8 23.4 -0.1 0.0
7 5 2.5 -7.4 -0.8 -1.0
7 6 -11.1 -25.1 -0.8 0.6
7 7 14.2 -2.3 0.8 -0.2
8 0 23.2 0.0 -0.1 0.0
8 1 10.8 7.1 0.2 -0.2
8 2 -17.5 -12.6 0.0 0.5
8 3 2.0 11.4 0.5 -0.4
8 4 -21.7 -9.7 -0.1 0.4
8 5 16.9 12.7 0.3 -0.5
8 6 15.0 0.7 0.2 -0.6
8 7 -16.8 -5.2 -0.0 0.3
8 8 0.9 3.9 0.2 0.2
9 0 4.6 0.0 -0.0 0.0
9 1 7.8 -24.8 -0.1 -0.3
9 2 3.0 12.2 0.1 0.3
9 3 -0.2 8.3 0.3 -0.3
9 4 -2.5 -3.3 -0.3 0.3
9 5 -13.1 -5.2 0.0 0.2
9 6 2.4 7.2 0.3 -0.1
9 7 8.6 -0.6 -0.1 -0.2
9 8 -8.7 0.8 0.1 0.4
9 9 -12.9 10.0 -0.1 0.1
10 0 -1.3 0.0 0.1 0.0
10 1 -6.4 3.3 0.0 0.0
10 2 0.2 0.0 0.1 -0.0
10 3 2.0 2.4 0.1 -0.2
10 4 -1.0 5.3 -0.0 0.1
10 5 -0.6 -9.1 -0.3 -0.1
10 6 -0.9 0.4 0.0 0.1
10 7 1.5 -4.2 -0.1 0.0
10 8 0.9 -3.8 -0.1 -0.1
10 9 -2.7 0.9 -0.0 0.2
10 10 -3.9 -9.1 -0.0 -0.0
11 0 2.9 0.0 0.0 0.0
11 1 -1.5 0.0 -0.0 -0.0
11 2 -2.5 2.9 0.0 0.1
11 3 2.4 -0.6 0.0 -0.0
11 4 -0.6 0.2 0.0 0.1
11 5 -0.1 0.5 -0.1 -0.0
11 6 -0.6 -0.3 0.0 -0.0
11 7 -0.1 -1.2 -0.0 0.1
11 8 1.1 -1.7 -0.1 -0.0
11 9 -1.0 -2.9 -0.1 0.0
11 10 -0.2 -1.8 -0.1 0.0
11 11 2.6 -2.3 -0.1 0.0
12 0 -2.0 0.0 0.0 0.0
12 1 -0.2 -1.3 0.0 -0.0
12 2 0.3 0.7 -0.0 0.0
12 3 1.2 1.0 -0.0 -0.1
12 4 -1.3 -1.4 -0.0 0.1
12 5 0.6 -0.0 -0.0 -0.0
12 6 0.6 0.6 0.1 -0.0
12 7 0.5 -0.1 -0.0 -0.0
12 8 -0.1 0.8 0.0 0.0
12 9 -0.4 0.1 0.0 -0.0
12 10 -0.2 -1.0 -0.1 -0.0
12 11 -1.3 0.1 -0.0 0.0
12 12 -0.7 0.2 -0.1 -0.1
`;

const N = 12;
const grid = () => Array.from({ length: N + 1 }, () => new Array(N + 1).fill(0));
const G = grid(), H = grid(), GD = grid(), HD = grid();
for (const line of COF.trim().split('\n')) {
  const [n, m, g, h, gd, hd] = line.trim().split(/\s+/).map(Number);
  G[n][m] = g;
  H[n][m] = h;
  GD[n][m] = gd;
  HD[n][m] = hd;
}

// Schmidt semi-normalisation factors.
const SN = grid();
for (let n = 0; n <= N; n++) {
  SN[n][0] = n === 0 ? 1 : (SN[n - 1][0] * (2 * n - 1)) / n;
  for (let m = 1; m <= n; m++) SN[n][m] = SN[n][m - 1] * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
}

const RAD = Math.PI / 180;
const WGS84_A = 6378.137;
const WGS84_F = 1 / 298.257223563;
const RE = 6371.2;

/** Decimal year for a Date (for example 2026.5). */
export function decimalYear(date = new Date()) {
  const y = date.getUTCFullYear();
  const start = Date.UTC(y, 0, 1);
  return y + (date.getTime() - start) / (Date.UTC(y + 1, 0, 1) - start);
}

/** The magnetic field at a place: declination and inclination in degrees (east and down positive). */
export function magneticField(latDeg, lonDeg, altKm = 0, year = decimalYear()) {
  const dt = year - EPOCH;
  const lat = latDeg * RAD;
  const lon = lonDeg * RAD;
  // Geodetic (GPS) to geocentric spherical coordinates.
  const e2 = WGS84_F * (2 - WGS84_F);
  const sinLat = Math.sin(lat);
  const rc = WGS84_A / Math.sqrt(1 - e2 * sinLat * sinLat);
  const p = (rc + altKm) * Math.cos(lat);
  const z = (rc * (1 - e2) + altKm) * sinLat;
  const r = Math.hypot(p, z);
  const latc = Math.asin(z / r);
  const ct = Math.sin(latc); // cos(colatitude)
  const st = Math.max(Math.cos(latc), 1e-10); // sin(colatitude), kept off zero at the poles

  // Associated Legendre functions (Gauss normalised) and their derivatives in colatitude.
  const P = grid(), dP = grid();
  P[0][0] = 1;
  for (let n = 1; n <= N; n++) {
    for (let m = 0; m <= n; m++) {
      if (n === m) {
        P[n][m] = st * P[n - 1][m - 1];
        dP[n][m] = st * dP[n - 1][m - 1] + ct * P[n - 1][m - 1];
      } else if (n === 1) {
        P[n][m] = ct * P[n - 1][m];
        dP[n][m] = ct * dP[n - 1][m] - st * P[n - 1][m];
      } else {
        const k = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
        const p2 = m > n - 2 ? 0 : P[n - 2][m];
        const dp2 = m > n - 2 ? 0 : dP[n - 2][m];
        P[n][m] = ct * P[n - 1][m] - k * p2;
        dP[n][m] = ct * dP[n - 1][m] - st * P[n - 1][m] - k * dp2;
      }
    }
  }

  let X = 0, Y = 0, Z = 0;
  const ar = RE / r;
  for (let n = 1; n <= N; n++) {
    const arn = Math.pow(ar, n + 2);
    for (let m = 0; m <= n; m++) {
      const g = (G[n][m] + dt * GD[n][m]) * SN[n][m];
      const h = (H[n][m] + dt * HD[n][m]) * SN[n][m];
      const cm = Math.cos(m * lon);
      const sm = Math.sin(m * lon);
      X += arn * (g * cm + h * sm) * dP[n][m];
      Y += (arn * m * (g * sm - h * cm) * P[n][m]) / st;
      Z -= arn * (n + 1) * (g * cm + h * sm) * P[n][m];
    }
  }
  // Back from geocentric to geodetic axes.
  const psi = latc - lat;
  const Xg = X * Math.cos(psi) - Z * Math.sin(psi);
  const Zg = X * Math.sin(psi) + Z * Math.cos(psi);
  return {
    declination: Math.atan2(Y, Xg) / RAD,
    inclination: Math.atan2(Zg, Math.hypot(Xg, Y)) / RAD,
  };
}
