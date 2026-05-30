export interface WeatherCondition {
  label: string;
  icon: string;
}

const NIGHT_ICON_BY_CODE: Record<number, string> = {
  0: '🌙',
  1: '🌙',
  2: '🌙',
};

const WEATHER_CONDITIONS: Record<number, WeatherCondition> = {
  0: { label: 'Clear Sky', icon: '☀️' },
  1: { label: 'Mainly Clear', icon: '🌤️' },
  2: { label: 'Partly Cloudy', icon: '⛅' },
  3: { label: 'Overcast', icon: '☁️' },
  45: { label: 'Foggy', icon: '🌫️' },
  48: { label: 'Rime Fog', icon: '🌫️' },
  51: { label: 'Light Drizzle', icon: '🌦️' },
  53: { label: 'Moderate Drizzle', icon: '🌦️' },
  55: { label: 'Dense Drizzle', icon: '🌧️' },
  56: { label: 'Light Freezing Drizzle', icon: '🌧️' },
  57: { label: 'Dense Freezing Drizzle', icon: '🌧️' },
  61: { label: 'Slight Rain', icon: '🌧️' },
  63: { label: 'Moderate Rain', icon: '🌧️' },
  65: { label: 'Heavy Rain', icon: '🌧️' },
  66: { label: 'Light Freezing Rain', icon: '🌨️' },
  67: { label: 'Heavy Freezing Rain', icon: '🌨️' },
  71: { label: 'Slight Snow Fall', icon: '🌨️' },
  73: { label: 'Moderate Snow Fall', icon: '❄️' },
  75: { label: 'Heavy Snow Fall', icon: '❄️' },
  77: { label: 'Snow Grains', icon: '🌨️' },
  80: { label: 'Slight Rain Showers', icon: '🌦️' },
  81: { label: 'Moderate Rain Showers', icon: '🌧️' },
  82: { label: 'Violent Rain Showers', icon: '⛈️' },
  85: { label: 'Slight Snow Showers', icon: '🌨️' },
  86: { label: 'Heavy Snow Showers', icon: '❄️' },
  95: { label: 'Thunderstorm', icon: '⛈️' },
  96: { label: 'Thunderstorm With Hail', icon: '⛈️' },
  99: { label: 'Thunderstorm With Heavy Hail', icon: '⛈️' },
};

export const getWeatherCondition = (
  code: number | null | undefined,
  isDay: boolean | number | null | undefined = true
): WeatherCondition => {
  if (code == null || Number.isNaN(code)) {
    return { label: 'Unknown', icon: '🌡️' };
  }

  const isDaytime = isDay !== false && isDay !== 0;
  if (!isDaytime) {
    const nightIcon = NIGHT_ICON_BY_CODE[code];
    if (nightIcon) {
      const condition = WEATHER_CONDITIONS[code];
      return condition ? { ...condition, icon: nightIcon } : { label: 'Unknown', icon: nightIcon };
    }
  }

  return WEATHER_CONDITIONS[code] ?? { label: 'Unknown', icon: '🌡️' };
};

export const getWeatherBackgroundGradient = (code: number | null | undefined) => {
  if (code === 0 || code === 1) return 'from-sky-400 via-sky-500 to-blue-600';
  if (code === 2 || code === 3) return 'from-slate-400 via-slate-500 to-slate-600';
  if (code === 45 || code === 48) return 'from-gray-400 via-gray-500 to-gray-600';
  if (code != null && code >= 51 && code <= 67) return 'from-blue-500 via-blue-600 to-indigo-700';
  if (code != null && code >= 71 && code <= 77) return 'from-sky-200 via-sky-300 to-blue-400';
  if (code != null && code >= 80 && code <= 82) return 'from-blue-500 via-blue-600 to-blue-800';
  if (code != null && code >= 95) return 'from-gray-700 via-gray-800 to-gray-900';

  return 'from-sky-400 via-sky-500 to-blue-600';
};