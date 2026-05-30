export interface ReverseGeocodeResult {
  name: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  addressLine?: string;
}

const coordPart = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(2)}°${value >= 0 ? positive : negative}`;

export const formatCoordinates = (latitude: number, longitude: number, precision = 2) => {
  const lat = `${Math.abs(latitude).toFixed(precision)}°${latitude >= 0 ? 'N' : 'S'}`;
  const lon = `${Math.abs(longitude).toFixed(precision)}°${longitude >= 0 ? 'E' : 'W'}`;
  return `${lat}, ${lon}`;
};

export const formatCoordinateLocation = (latitude: number, longitude: number, locationName?: string) => {
  const coordinates = `${coordPart(latitude, 'N', 'S')}, ${coordPart(longitude, 'E', 'W')}`;
  return locationName ? `${coordinates} (${locationName})` : coordinates;
};

const pickPlaceName = (address: Record<string, string | undefined>) =>
  address.city ||
  address.town ||
  address.village ||
  address.municipality ||
  address.county ||
  address.suburb ||
  address.neighbourhood;

export const reverseGeocodeLocation = async (
  latitude: number,
  longitude: number
): Promise<ReverseGeocodeResult | null> => {
  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      format: 'json',
      addressdetails: '1',
      zoom: '18',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`);
    if (!response.ok) return null;

    const data = await response.json();
    const address = (data.address || {}) as Record<string, string | undefined>;
    const place = pickPlaceName(address);
    const state = address.state || address.province || address.region;
    const postcode = address.postcode;
    const country = address.country;
    const nameParts = [place, state, postcode, country].filter(Boolean);

    return {
      name: nameParts.length > 0 ? nameParts.join(', ') : data.display_name || '',
      city: place,
      state,
      postcode,
      country,
      addressLine: [address.road, address.neighbourhood, address.suburb].filter(Boolean).join(', '),
    };
  } catch {
    return null;
  }
};
