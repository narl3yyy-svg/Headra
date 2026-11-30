<div align="center">

<img src="assets/icon.svg" alt="Headra icon: a red and white compass needle" width="112" height="112">

# Headra

**A simple, honest compass for Android.**

True north by default, magnetic north with one tap, and a live GPS status panel.

![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B-3ddc84?logo=android&logoColor=white)
![Size](https://img.shields.io/badge/size-19%20KB-1f2937)
![Offline](https://img.shields.io/badge/works-offline-1f2937)
![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)

[**Download**](https://narl3y.bid/app/headra) · [Use it in your browser](https://apps.narl3y.bid/headra/) · [Features](#features) · [Tips](#tips) · [Build](#build-from-source)

</div>

---

Headra is a compass that tells the truth: it points to **true north**, corrected for the magnetic
declination where you are, and shows exactly what your GPS is doing. No ads, no tracking and no
internet access: the whole app is about **19 KB**.

## Features

| | |
|---|---|
| 🧭 **True north** | Corrected for the magnetic declination at your location, with the Earth's magnetic model built into Android. |
| 🧲 **Magnetic north** | Tap the heading at the top to switch; tap again to switch back. |
| 🛰️ **Live GPS status** | Fix type, satellites used and in view, accuracy and average signal strength. |
| 🌍 **Every satellite system** | GPS, Galileo, GLONASS, BeiDou, QZSS and NavIC, each with used / seen counts. |
| 📍 **Position** | Latitude, longitude, altitude, speed and the age of the last fix. |
| 📱 **Flat or upright** | Flat, it follows the top of the phone. Upright, it follows the back camera. |
| ✈️ **Works offline** | Remembers your last declination; no network needed. |
| 🔒 **Private** | Location is only used on the phone, for true north and the GPS panel. No ads, no analytics, no network access. |

## Download

**[Get Headra from narl3y.bid](https://narl3y.bid/app/headra)**: the APK, its SHA-256 checksum, and a step-by-step guide.
Requires **Android 7.0** or newer.

1. Download **Compass.apk** on your phone.
2. Open it and allow **Install unknown apps** when Android asks.
3. Allow **precise location** for true north and the GPS panel.

### No Android? Use Headra Web

The compass also runs in any phone or tablet browser, iPhone included: **[apps.narl3y.bid/headra](https://apps.narl3y.bid/headra/)**.
True north comes from the World Magnetic Model built into the page. Browsers don't share satellite
details, so its GPS panel shows position and accuracy only. Its source is on the
[`headraweb`](../../tree/headraweb) branch.

## Tips

* **Low accuracy** warning: wave the phone in a figure 8 to calibrate the compass.
* Keep away from magnets, metal and other electronics (including magnetic phone cases).
* GPS works best outdoors with a clear view of the sky.

## Build from source

The full Android project is in **Headra-source.zip**. It needs JDK 17 or newer and the Android SDK
(platform 34):

```sh
unzip Headra-source.zip
cd Headra
./gradlew assembleRelease
```

The APK is written to `app/build/outputs/apk/release/`.

## License

[GPL-3.0](LICENSE)
