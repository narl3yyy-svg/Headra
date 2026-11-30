<div align="center">

<img src="web/icon.svg" alt="Headra icon: a red and white compass needle" width="96" height="96">

# Headra Web

**A simple, honest compass in your phone's browser.**

The web version of [Headra](https://narl3y.bid/app/headra). Nothing to install, nothing uploaded.

**[Open Headra Web →](https://apps.narl3y.bid/headra/)**

</div>

---

## What it does

* **True north** by default, corrected for the magnetic declination where you are.
* **Magnetic north** with one tap on the heading; tap again to switch back.
* **Flat or upright:** flat, it follows the top of the phone; upright, where the back camera points.
* **GPS panel:** fix status, accuracy, latitude, longitude, altitude, speed and the age of the last fix.
* **Works offline:** it remembers the last declination, and the magnetic model is built in.
* **Keeps the screen on** while you use it.

True north comes from the **World Magnetic Model 2025** (NOAA, public domain), computed in the page
and checked against NOAA's published test values (to 0.005°).

## Private by design

Headra reads your phone's compass and, for true north, its location, inside the page. Nothing is
sent anywhere, there are no ads and no trackers, and it works offline once loaded. Add it to your
home screen to use it like an app.

## Good to know

* It needs a phone or tablet with a compass. On a computer it shows a QR code to open it on your phone.
* iPhone asks for motion access the first time: tap **Start**, then **Allow**. Allow location for true north.
* Browsers don't share satellite details, so the GPS panel shows position and accuracy but not
  satellites or signal strength. The [Android app](https://narl3y.bid/app/headra) shows those too.
* If the heading wanders, wave the phone in a figure 8 and keep away from magnets and metal.

## Run it yourself

`web/` is a static site with no dependencies and no build step. Serve it over HTTPS (compass and
location need a secure page), for example with any static host, or locally:

```bash
python3 -m http.server -d web 8000
```

`tests/wmm.test.mjs` checks the magnetic model against NOAA's test values:

```bash
node tests/wmm.test.mjs
```

## License

[GPL-3.0](LICENSE), like [Headra](https://narl3y.bid/app/headra). The World Magnetic Model
coefficients are public domain (NOAA / British Geological Survey).
