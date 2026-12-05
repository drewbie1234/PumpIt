# Pump It

![Pump It](store/play-feature-1024x500.png)

Free UK fuel prices on a map, plus a fill log. Find the cheapest petrol or diesel nearby, or along a drive, then record what you actually paid.

No account. No ads. Cars and fills stay on the phone.

Pump It was built with [Grok](https://grok.com).

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/map.png" width="250" alt="Map with live prices"><br><sub>Map with live prices</sub></td>
    <td align="center"><img src="docs/screenshots/station.png" width="250" alt="Station details"><br><sub>Station details</sub></td>
    <td align="center"><img src="docs/screenshots/log.png" width="250" alt="Log a fill"><br><sub>Log a fill</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/history.png" width="250" alt="Fill history"><br><sub>Fill history</sub></td>
    <td align="center"><img src="docs/screenshots/stats.png" width="250" alt="Stats"><br><sub>Stats</sub></td>
    <td align="center"><img src="docs/screenshots/settings.png" width="250" alt="Settings"><br><sub>Settings</sub></td>
  </tr>
</table>

**Package:** `uk.pumpit.app`  
**Version:** 1.0.1  
**Licence:** [MIT](./LICENSE)  
**Privacy:** [PRIVACY.md](./PRIVACY.md)

## What it does

- **Nearby:** live prices around you, or around a searched place or postcode
- **On the way:** a start and destination, pumps close to the route, and extra minutes if you leave it
- Sort by cheapest or quickest, with colour bands so cheap pumps stand out
- Open Google Maps for turn-by-turn, including a stop via the station
- **Cars:** tank size, UK mpg, pence per mile, optional number plate
- **Fill log:** litres, pounds paid, mileage, and simple graphs

Prices come from public UK sources when they are available. They are not a guarantee of the price on the pump.

## Data sources

The app does not run its own server for your cars or fills. It only calls these public services:

| Service | Used for | API key |
|---|---|---|
| [FuelCosts](https://fuelcosts.co.uk) (`fuelcosts.co.uk/api/stations` and county averages) | Live UK petrol and diesel prices | None |
| [Photon](https://photon.komoot.io) (Komoot / OpenStreetMap) | Address, street, town and postcode search | None |
| [Nominatim](https://nominatim.openstreetmap.org) | Fallback place search | None |
| [OSRM](https://project-osrm.org) | Drive times and the route line | None |
| Esri / OpenStreetMap | Map tiles | None |

Location is optional. If you allow it, GPS centres the map. Coordinates are sent only to the services above, and are not stored by Pump It.

## Android (Expo)

The Play Store app lives in [`native/`](./native/).

```bash
cd native
npm install
npx expo start
```

A store build is an Android App Bundle, via [EAS](https://docs.expo.dev/build/setup/):

```bash
cd native
npx eas-cli login
npx eas-cli build --platform android --profile production
```

A sideload APK uses the preview profile:

```bash
cd native
npx eas-cli build --platform android --profile preview
```

## Web

The same idea runs in the browser (useful on iPhone). Location only works in the browser itself, not inside another app’s built-in web view.

```bash
npm install
npm run dev
```

Open the local URL the dev server prints (port 8080), then allow location or search a place.

```bash
npm run typecheck
npm test
```

## Environment variables

Copy [`.env.example`](./.env.example) to `.env` if you need local overrides. For day-to-day use you can leave it alone: fuel prices, search, routes and tiles need no keys, and sign-in is off (`VITE_AUTH_ENABLED=false`).

The web project includes optional Grok / Better Auth scaffolding. Only set `GROK_AUTH_*`, `GROK_PREVIEW_*`, `BETTER_AUTH_URL` or `DATABASE_URL` if you are running that federated sign-in or a Postgres-backed deploy.

## Licence

MIT. Copyright © 2026 Drew Killingley.
