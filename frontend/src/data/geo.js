/**
 * Reference coordinates used ONLY to draw the route map.
 * These are representative port locations for each origin/destination
 * that already exists in the real backend (ORIGIN_SPECS / PORT_SPECS in
 * ml_model.py). Adding lat/lon here is purely a frontend visualization
 * concern — it does not change any rate, risk, or model output.
 */

export const ORIGIN_PORTS = {
  Australia: { port: 'Newcastle', lat: -32.93, lon: 151.78 },
  US: { port: 'New Orleans', lat: 29.95, lon: -90.07 },
  Brazil: { port: 'Tubarão (Vitória)', lat: -20.32, lon: -40.29 },
  Mozambique: { port: 'Nacala', lat: -14.55, lon: 40.67 },
  Indonesia: { port: 'Balikpapan', lat: -0.5, lon: 117.15 },
  Russia: { port: 'Vostochny', lat: 42.75, lon: 133.08 },
};

export const DESTINATION_PORTS = {
  Paradip: { lat: 20.317, lon: 86.679 },
  Visakhapatnam: { lat: 17.686, lon: 83.218 },
  Gangavaram: { lat: 17.616, lon: 83.226 },
  Gopalpur: { lat: 19.267, lon: 84.899 },
  Dhamra: { lat: 20.813, lon: 86.951 },
  // Outer anchorage off the Hooghly estuary, West Bengal — previously
  // missing here entirely, which (combined with it being missing from
  // the backend's PORT_SPECS) is why this 7th port could never show up
  // anywhere in the app, including Port Intelligence.
  'Sagar-Sandheads': { lat: 21.65, lon: 88.05 },
  Haldia: { lat: 22.033, lon: 88.098 },
};

// Typical laden service speed used only to turn a distance into an
// illustrative transit-time estimate on the map (clearly labelled as
// an estimate in the UI, not a live ETA feed).

// Sea-only corridor waypoints used by the map. Waypoints keep the animated
// vessel path over ocean corridors instead of drawing a generic curve that
// can visually cross a landmass. These are planning/visualisation corridors,
// not live AIS navigation instructions.
export const SEA_ROUTE_OPTIONS = {
  Australia: [
    {
      name: 'Australia · Southern Ocean & Cape Leeuwin Corridor',
      type: 'primary',
      description: 'Major Capesize coal fairway via Bass Strait, Great Australian Bight and Cape Leeuwin into Southern Indian Ocean.',
      waypoints: [
        [-32.93,151.78], [-34.5,152.5], [-38.0,150.5], [-39.5,146.5], [-40.0,140.0],
        [-38.5,130.0], [-36.5,122.0], [-35.5,114.0], [-30.0,105.0], [-20.0,96.0],
        [-8.0,90.0], [0.0,88.0], [6.0,86.0], [13.5,86.5],
      ],
    },
    {
      name: 'Australia · Torres Strait & Timor Sea Corridor',
      type: 'alternative',
      description: 'Northern coastal fairway through Coral Sea, Torres Strait, Arafura Sea and Timor Sea.',
      waypoints: [
        [-32.93,151.78], [-27.0,154.5], [-20.0,151.0], [-14.0,146.5], [-10.5,142.5],
        [-9.5,135.0], [-10.5,126.0], [-11.5,118.0], [-8.0,105.0], [-3.0,97.0],
        [5.5,94.5], [13.5,86.5],
      ],
    },
    {
      name: 'Australia · Lombok Strait Deepwater Passage',
      type: 'deepwater',
      description: 'Deepwater Capesize route via West Australia offshore into Lombok Strait and eastern Bay of Bengal.',
      waypoints: [
        [-32.93,151.78], [-35.0,152.0], [-38.5,148.0], [-39.0,135.0], [-34.0,115.0],
        [-22.0,110.0], [-11.0,116.0], [-8.6,115.7], [-2.0,102.0], [5.5,92.0],
        [13.5,86.5],
      ],
    },
  ],

  US: [
    {
      name: 'US Gulf · Atlantic · Cape of Good Hope Route',
      type: 'primary',
      description: 'Deep-draft ocean corridor via Florida Straits, South Atlantic, Cape of Good Hope and Indian Ocean.',
      waypoints: [
        [29.95,-90.07], [27.5,-88.0], [24.5,-83.5], [24.0,-80.5], [25.5,-77.0],
        [22.0,-68.0], [14.0,-50.0], [4.0,-35.0], [-6.0,-25.0], [-18.0,-14.0],
        [-28.0,0.0], [-36.0,18.5], [-35.5,26.0], [-30.0,42.0], [-15.0,60.0],
        [-2.0,72.0], [5.5,80.5], [13.5,86.5],
      ],
    },
    {
      name: 'US East Coast / Gulf · Suez Canal & Red Sea Corridor',
      type: 'alternative',
      description: 'Suez transit corridor via Transatlantic, Strait of Gibraltar, Mediterranean, Red Sea and Arabian Sea.',
      waypoints: [
        [29.95,-90.07], [24.5,-83.5], [25.5,-77.0], [32.0,-55.0], [35.5,-30.0],
        [36.0,-12.0], [35.95,-5.6], [37.0,5.0], [36.5,15.0], [33.5,26.0],
        [31.5,32.3], [29.9,32.55], [26.0,35.5], [20.0,39.0], [14.5,42.5],
        [12.6,43.4], [12.5,50.0], [11.0,65.0], [5.5,80.5], [13.5,86.5],
      ],
    },
    {
      name: 'US Gulf · Mid-Atlantic & South Indian Ocean Route',
      type: 'deepwater',
      description: 'Southern Atlantic Roaring Forties route for large Capesize bulkers avoiding shallow coastal zones.',
      waypoints: [
        [29.95,-90.07], [26.0,-85.0], [24.0,-81.0], [22.0,-70.0], [10.0,-45.0],
        [-4.0,-28.0], [-20.0,-15.0], [-34.0,5.0], [-38.0,22.0], [-34.0,48.0],
        [-18.0,68.0], [2.0,79.0], [9.0,84.0], [13.5,86.5],
      ],
    },
  ],

  Brazil: [
    {
      name: 'Brazil Tubarão · South Atlantic & Cape Route',
      type: 'primary',
      description: 'Standard ore carrier corridor from Tubarão across South Atlantic and Cape of Good Hope into Indian Ocean.',
      waypoints: [
        [-20.32,-40.29], [-24.0,-43.0], [-30.0,-40.0], [-35.0,-28.0], [-38.0,-10.0],
        [-35.0,8.0], [-28.0,25.0], [-18.0,42.0], [-7.0,58.0], [5.0,74.0],
        [8.0,82.0], [13.5,86.5],
      ],
    },
    {
      name: 'Brazil Tubarão · Cape Agulhas & East Madagascar Corridor',
      type: 'alternative',
      description: 'Open ocean route passing south of Cape Agulhas and east of Madagascar into central Bay of Bengal.',
      waypoints: [
        [-20.32,-40.29], [-25.0,-45.0], [-32.0,-38.0], [-38.0,-22.0], [-40.0,-5.0],
        [-36.0,18.0], [-32.0,35.0], [-25.0,52.0], [-10.0,68.0], [2.0,80.0],
        [10.0,85.0], [13.5,86.5],
      ],
    },
    {
      name: 'Brazil Tubarão · Equatorial Atlantic & Suez Passage',
      type: 'alternative',
      description: 'Northbound Atlantic route through Gibraltar, Mediterranean and Suez Canal into Indian Ocean.',
      waypoints: [
        [-20.32,-40.29], [-10.0,-34.0], [0.0,-28.0], [15.0,-24.0], [28.0,-18.0],
        [35.95,-5.6], [37.0,5.0], [33.5,26.0], [31.5,32.3], [26.0,35.5],
        [12.6,43.4], [12.0,55.0], [7.0,76.0], [13.5,86.5],
      ],
    },
  ],

  Mozambique: [
    {
      name: 'Mozambique Channel · Northbound Corridor',
      type: 'primary',
      description: 'Direct northbound passage through Mozambique Channel into Western Indian Ocean and around Sri Lanka.',
      waypoints: [
        [-14.55,40.67], [-13.0,42.0], [-10.0,43.5], [-5.0,47.0], [0.0,55.0],
        [4.5,68.0], [5.5,80.5], [9.0,83.5], [13.5,86.5],
      ],
    },
    {
      name: 'Mozambique · East Madagascar Open Ocean Corridor',
      type: 'alternative',
      description: 'Open-sea route passing south and east of Madagascar to avoid inshore channel traffic and weather.',
      waypoints: [
        [-14.55,40.67], [-19.0,39.5], [-26.0,42.0], [-27.0,49.0], [-18.0,60.0],
        [-6.0,72.0], [4.0,78.0], [5.5,80.5], [13.5,86.5],
      ],
    },
    {
      name: 'Mozambique Nacala · Coastal East Africa & Arabian Sea Fairway',
      type: 'alternative',
      description: 'Coastal passage along Tanzania and Horn of Africa crossing Arabian Sea south of subcontinent.',
      waypoints: [
        [-14.55,40.67], [-10.0,41.0], [-4.0,40.5], [2.0,47.0], [8.0,53.0],
        [11.0,60.0], [9.0,72.0], [6.0,79.0], [10.0,84.0], [13.5,86.5],
      ],
    },
  ],

  Indonesia: [
    {
      name: 'Indonesia · Makassar Strait & Sunda Strait Corridor',
      type: 'primary',
      description: 'Deep bulk route via Makassar Strait, Java Sea, Sunda Strait and open Indian Ocean.',
      waypoints: [
        [-0.5,117.15], [-3.5,117.8], [-5.0,116.5], [-5.5,111.0], [-5.8,106.5],
        [-6.0,105.7], [-5.0,103.0], [-1.0,98.0], [5.5,94.5], [10.0,88.0],
        [13.5,86.5],
      ],
    },
    {
      name: 'Indonesia · Lombok Strait Deepwater Corridor',
      type: 'alternative',
      description: 'Capesize deep-draft fairway through Lombok Strait, avoiding shallow Java Sea banks.',
      waypoints: [
        [-0.5,117.15], [-4.5,117.5], [-7.5,116.2], [-8.6,115.7], [-10.5,112.0],
        [-8.0,100.0], [-1.0,93.0], [6.0,88.0], [13.5,86.5],
      ],
    },
    {
      name: 'Indonesia · Malacca Strait & Andaman Sea Direct',
      type: 'sheltered',
      description: 'Traditional sheltered passage through Singapore and Malacca Straits into the Andaman Sea.',
      waypoints: [
        [-0.5,117.15], [0.5,108.5], [1.5,105.0], [1.25,103.8], [2.5,101.5],
        [4.5,98.8], [6.5,96.0], [10.0,91.0], [13.5,86.5],
      ],
    },
  ],

  Russia: [
    {
      name: 'Russia Vostochny · Pacific & Malacca Strait Corridor',
      type: 'primary',
      description: 'Major Russian coal export corridor from Vostochny Port through Sea of Japan, South China Sea and Malacca Strait.',
      waypoints: [
        [42.75,133.08], [40.0,133.0], [36.5,131.0], [34.0,129.5], [30.0,125.0],
        [25.5,122.0], [20.0,118.0], [14.0,112.0], [8.0,106.0], [2.0,104.0],
        [1.25,103.8], [3.0,100.5], [5.5,95.5], [10.0,90.0], [13.5,86.5],
      ],
    },
    {
      name: 'Russia Vostochny · Tsushima Strait & Sunda Deepwater Route',
      type: 'alternative',
      description: 'Alternative deep-keel route passing east of Philippines and through Sunda Strait into Bay of Bengal.',
      waypoints: [
        [42.75,133.08], [37.0,134.0], [33.0,130.0], [26.0,127.0], [18.0,125.0],
        [8.0,122.0], [0.0,119.0], [-5.0,112.0], [-6.0,105.7], [-2.0,96.0],
        [6.0,88.0], [13.5,86.5],
      ],
    },
    {
      name: 'Russia Vostochny · North Pacific & South China Sea',
      type: 'alternative',
      description: 'North Pacific fairway through Korea Strait and open South China Sea basin.',
      waypoints: [
        [42.75,133.08], [36.0,136.0], [30.0,132.0], [22.0,124.0], [16.0,116.0],
        [10.0,110.0], [5.0,106.0], [2.0,103.0], [1.25,103.8], [5.0,97.0],
        [10.0,90.0], [13.5,86.5],
      ],
    },
  ],
};

// Offshore approach points prevent the final segment from being drawn across
// an Indian land polygon. They represent a safe visual hand-off from the
// open-sea corridor to the selected discharge port, not berth navigation.
export const DESTINATION_APPROACHES = {
  Paradip: [20.30, 86.95],
  Visakhapatnam: [17.68, 83.50],
  Gangavaram: [17.62, 83.50],
  Gopalpur: [19.27, 85.10],
  Dhamra: [20.81, 87.20],
  'Sagar-Sandheads': [21.65, 88.25],
  Haldia: [22.03, 88.25],
};

export function seaRouteForDestination(originKey, destinationKey, routeIndex = 0) {
  const options = SEA_ROUTE_OPTIONS[originKey] || [];
  const route = options[routeIndex] || options[0];
  if (!route) return null;
  const approach = DESTINATION_APPROACHES[destinationKey] || [19.5, 87.8];
  const base = route.waypoints.slice();
  // Replace the generic Bay-of-Bengal endpoint with a destination-specific
  // offshore approach, so the final line enters the port from the sea side.
  base.push(approach);
  if (DESTINATION_PORTS[destinationKey]) base.push([DESTINATION_PORTS[destinationKey].lat, DESTINATION_PORTS[destinationKey].lon]);
  return { ...route, waypoints: base };
}


export const TYPICAL_SPEED_KN = 12.5;

// Chennai is used purely as the hero/landing visualization's illustrative
// India-side anchor point (it is not one of the seven priced East Coast
// discharge ports in PortConstraintEngine.PORT_SPECS). The real,
// data-backed origin/destination picker lives on the Global View page
// and uses ORIGIN_PORTS / DESTINATION_PORTS above.
export const HERO_ROUTE = {
  origin: { name: 'Newcastle', country: 'Australia', lat: -32.93, lon: 151.78 },
  destination: { name: 'Chennai', country: 'India', lat: 13.08, lon: 80.27 },
};

// Featured corridor for the Global View map (GlobalMap.jsx). Rotterdam is
// not one of the five priced origins in the backend's ROUTE_META, so this
// is an illustrative flagship route — same convention as HERO_ROUTE above
// — but its distance/speed/ETA are still computed for real from these
// coordinates via utils/geo.js, not hardcoded numbers.
export const ROTTERDAM_PORT = { name: 'Rotterdam', country: 'Netherlands', lat: 51.95, lon: 4.14 };
export const CHENNAI_PORT = { name: 'Chennai', country: 'India', lat: 13.08, lon: 80.27 };
