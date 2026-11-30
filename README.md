<div align="center">

<img src="web/icon.svg" alt="Headra icon: a red and white compass needle" width="112" height="112">

# Headra Web

**A simple, honest compass in your phone's browser.**

The web version of [Headra](https://narl3y.bid/app/headra). Any phone, iPhone included. Nothing to install.

![Phones and tablets](https://img.shields.io/badge/runs%20on-any%20phone%20browser-e53935)
![No dependencies](https://img.shields.io/badge/dependencies-none-1f2937)
![WMM2025](https://img.shields.io/badge/true%20north-WMM2025-1f2937)
![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)

[**Open Headra Web**](https://apps.narl3y.bid/headra/) · [Features](#features) · [How to use](#how-to-use) · [True north](#true-north) · [Run it yourself](#run-it-yourself)

</div>

---

Headra Web is the [Headra](https://narl3y.bid/app/headra) Android compass, rebuilt for the browser
with the same card, smoothing and colours. It reads your phone's compass and, for true north, its
location, inside the page: **nothing is sent anywhere**, and once added to your home screen it
opens offline, like an app.

## Features

| | |
|---|---|
| 🧭 **True north** | Corrected for the magnetic declination where you are, computed in the page. |
| 🧲 **Magnetic north** | Tap the heading at the top to switch; tap again to switch back. |
| 📱 **Flat or upright** | Flat, it follows the top of the phone. Upright, where the back camera points. |
| 📍 **GPS panel** | Fix status, accuracy, latitude, longitude, altitude, speed and the age of the last fix. |
| ✍️ **Location by hand** | Paste coordinates once for true north without GPS. |
| ✈️ **Works offline** | The magnetic model is built in, and the last declination is remembered. |
| 🔆 **Screen stays on** | While you use it. |
| 📲 **Installable** | Add to Home Screen to use it like an app. |
| 💻 **On a computer** | Shows a QR code to open it on your phone. |

Browsers don't share satellite details, so the GPS panel shows position and accuracy but not
satellites or signal strength. The [Android app](https://narl3y.bid/app/headra) shows those too.

## How to use

1. Open **[apps.narl3y.bid/headra](https://apps.narl3y.bid/headra/)** on your phone.
2. Tap **Start** if asked (iPhone) and allow motion access. The compass starts on magnetic north.
3. Tap **Use my location for true north** and allow location. It is used only for true north and the GPS panel.
4. Tap the heading to switch between true and magnetic north.

**No GPS, or a browser that closes when asked for location?** Tap **Set location by hand** and
paste coordinates (for example `36.17, -115.14`, or a maps link). True north then works without
the browser's location at all; the place is saved on the phone. Some Android browsers, such as
some Chromium builds, crash when a page asks for location: use this, or Chrome or Firefox.

> **Tip:** if the heading wanders, wave the phone in a figure 8, away from magnets and metal.

## True north

True north comes from the **World Magnetic Model 2025** (NOAA / British Geological Survey, public
domain), evaluated in the browser from your GPS position. It is checked against NOAA's 100
published test points and agrees to within 0.005°:

```bash
node tests/wmm.test.mjs
```

The model is valid until 2030; a new release of Headra Web will bring the next one.

## Run it yourself

`web/` is a static site: plain HTML, CSS and JavaScript, with no dependencies and no build step.
Compass and location only work on secure pages, so serve it over HTTPS (any static host works), or
locally for testing:

```bash
python3 -m http.server -d web 8000
```

```
web/
├── index.html
├── css/app.css
├── js/app.js      the compass: sensors, smoothing, GPS panel, drawing
├── js/wmm.js      World Magnetic Model 2025, for true north
├── js/qr.js       QR code for opening it on a phone
├── sw.js          offline support
└── manifest.webmanifest
tests/
└── wmm.test.mjs   checks wmm.js against NOAA's test values
```

## License

[GPL-3.0](LICENSE), like [Headra](https://narl3y.bid/app/headra). The World Magnetic Model
coefficients are public domain.
