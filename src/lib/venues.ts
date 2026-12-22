export interface Venue {
  name: string;
  address: string;
  suburb: string;
  mapsUrl: string;
}

export interface ChargingVenue {
  suburb: string;
  /** How "charged" the teaser battery looks, 0-100 */
  charge: number;
}

export const liveVenues: Venue[] = [
  {
    name: "Newtown Hotel",
    address: "174 King St, Newtown NSW 2042",
    suburb: "Newtown",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Newtown+Hotel+174+King+St+Newtown+NSW",
  },
  {
    name: "Botany View Hotel",
    address: "597 King St, Newtown NSW 2042",
    suburb: "Newtown",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Botany+View+Hotel+597+King+St+Newtown+NSW",
  },
  {
    name: "Forest Lodge Hotel",
    address: "117 Arundel St, Forest Lodge NSW 2037",
    suburb: "Forest Lodge",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Forest+Lodge+Hotel+117+Arundel+St+Forest+Lodge+NSW",
  },
  {
    name: "Young Henrys",
    address: "435 King St, Newtown NSW 2042",
    suburb: "Newtown",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Young+Henrys+435+King+St+Newtown+NSW",
  },
  {
    name: "Sneaky Possum",
    address: "86 Abercrombie St, Chippendale NSW 2008",
    suburb: "Chippendale",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Sneaky+Possum+86+Abercrombie+St+Chippendale+NSW",
  },
];

export const innerWestVenues: Venue[] = [
  ...liveVenues,
  {
    name: "Mary's Newtown",
    address: "6 Mary St, Newtown NSW 2042",
    suburb: "Newtown",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Mary%27s+Newtown+6+Mary+St%2C+Newtown+NSW+2042",
  },
  {
    name: "Pickled Monkey",
    address: "127 Victoria Rd, Marrickville NSW 2204",
    suburb: "Marrickville",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Pickled+Monkey+127+Victoria+Rd%2C+Marrickville+NSW+2204",
  },
];

export const chargingVenue: ChargingVenue = { suburb: "Marrickville", charge: 85 };

export const parramattaVenues: Venue[] = [
  {
    name: "Cuban Corner",
    address: "302 Church St, Parramatta NSW 2150",
    suburb: "Parramatta",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Cuban+Corner+302+Church+St%2C+Parramatta+NSW+2150",
  },
  {
    name: "Barbe-Q Restaurant",
    address: "306 Church St, Parramatta NSW 2150",
    suburb: "Parramatta",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Barbe-Q+Restaurant+306+Church+St%2C+Parramatta+NSW+2150",
  },
];
