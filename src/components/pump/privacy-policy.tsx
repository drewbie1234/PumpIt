export function PrivacyPolicy() {
  return (
    <article className="space-y-4 text-sm leading-relaxed text-fg">
      <p className="text-xs text-muted">Last updated 16 September 2026</p>
      <p>
        Pump It is a UK fuel finder and fill log. It is made by an independent developer. There is no
        Pump It account and <strong>no Pump It server storing your data</strong>.
      </p>

      <h3 className="font-display text-lg">What stays on your phone</h3>
      <p>
        Cars, fill-ups, mileage, tank size, theme, and your usual fuel are saved only on this device
        (app storage). Uninstalling the app deletes them. We cannot see or recover them.
      </p>

      <h3 className="font-display text-lg">Location</h3>
      <p>
        If you allow it, Pump It uses your GPS once to centre the map on nearby stations. You can
        refuse and search a UK postcode instead. Location is not stored by us. Coordinates are sent
        only to the services below so they can return prices, a map, and drive times.
      </p>

      <h3 className="font-display text-lg">Third parties we call</h3>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          <strong>FuelCosts.co.uk</strong> — live UK petrol and diesel prices for stations near the
          map centre.
        </li>
        <li>
          <strong>Photon (Komoot / OpenStreetMap)</strong> — address, street, town and postcode search.
          <br />
          <strong>OpenStreetMap Nominatim</strong> — fallback if Photon has no match.
        </li>
        <li>
          <strong>OSRM (openstreetmap.de / project-osrm)</strong> — estimated driving time.
        </li>
        <li>
          <strong>Esri / OpenStreetMap</strong> — map tiles.
        </li>
      </ul>
      <p>
        Those services receive the search location (and for drive times, station coordinates). Their
        own privacy policies apply. Pump It does not sell data, show ads, or use analytics SDKs.
      </p>

      <h3 className="font-display text-lg">Children</h3>
      <p>Pump It is not aimed at children under 13.</p>

      <h3 className="font-display text-lg">Your choices</h3>
      <p>
        Switch off location in system settings. Clear fills in the app or uninstall. Opening a
        station in Google Maps is your choice and is covered by Google’s policy.
      </p>

      <h3 className="font-display text-lg">Contact</h3>
      <p>
        Pump It, United Kingdom. For privacy questions use the Play Store listing or{" "}
        <a className="text-primary underline" href="https://github.com/drewbie1234/PumpIt/issues">
          github.com/drewbie1234/PumpIt
        </a>
        .
      </p>
    </article>
  );
}
