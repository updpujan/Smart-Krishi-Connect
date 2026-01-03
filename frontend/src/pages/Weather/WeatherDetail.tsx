import React, { useState } from 'react';
import { Link } from 'react-router-dom';

// Mock weather data with past data
const getMockWeatherData = () => {
  const conditions = ['Sunny', 'Cloudy', 'Partly Cloudy', 'Rainy', 'Windy'];
  const generatePastData = () => {
    const pastData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
      pastData.push({
        date: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        temperature: Math.floor(Math.random() * 15) + 20,
        humidity: Math.floor(Math.random() * 30) + 50,
        condition: randomCondition,
        windSpeed: Math.floor(Math.random() * 10) + 5,
        rainfall: Math.floor(Math.random() * 20), // mm
      });
    }
    return pastData;
  };

  const current = {
    temperature: 28,
    humidity: 65,
    condition: 'Partly Cloudy',
    location: 'Kathmandu, Nepal',
    windSpeed: 12,
    feelsLike: 30,
    pressure: 1013, // hPa
    uvIndex: 6,
    visibility: 10, // km
    sunrise: '6:15 AM',
    sunset: '6:45 PM',
  };

  return {
    current,
    pastData: generatePastData(),
    hourly: Array.from({ length: 24 }, (_, i) => ({
      time: `${i}:00`,
      temperature: Math.floor(Math.random() * 10) + 20,
      condition: conditions[Math.floor(Math.random() * conditions.length)],
      humidity: Math.floor(Math.random() * 30) + 50,
    })),
  };
};

const WeatherDetail: React.FC = () => {
  const [weather] = useState(getMockWeatherData());

  const getWeatherIcon = (condition: string) => {
    switch (condition.toLowerCase()) {
      case 'sunny':
        return '☀️';
      case 'cloudy':
        return '☁️';
      case 'partly cloudy':
        return '⛅';
      case 'rainy':
        return '🌧️';
      case 'windy':
        return '💨';
      default:
        return '🌤️';
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)] bg-gray-50">
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white py-6 px-4">
        <div className="max-w-7xl mx-auto">
          <Link to="/" className="text-white hover:underline mb-4 inline-block">
            ← Back to Home
          </Link>
          <h1 className="text-3xl font-bold">Weather Details</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-8">
        {/* Current Weather Card */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <div className="flex flex-col md:flex-row justify-between items-start gap-8">
            <div className="flex items-center gap-6">
              <div className="text-8xl">{getWeatherIcon(weather.current.condition)}</div>
              <div>
                <h2 className="text-3xl font-bold mb-2">{weather.current.location}</h2>
                <p className="text-2xl mb-1">{weather.current.condition}</p>
                <p className="text-lg opacity-70">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-7xl font-bold mb-2">{weather.current.temperature}°C</div>
              <p className="text-lg opacity-70">Feels like {weather.current.feelsLike}°C</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-8 pt-8 border-t border-gray-200">
            <div>
              <p className="text-gray-600 text-sm mb-1">Humidity</p>
              <p className="text-2xl font-semibold">{weather.current.humidity}%</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">Wind Speed</p>
              <p className="text-2xl font-semibold">{weather.current.windSpeed} km/h</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">Pressure</p>
              <p className="text-2xl font-semibold">{weather.current.pressure} hPa</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">UV Index</p>
              <p className="text-2xl font-semibold">{weather.current.uvIndex}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">Visibility</p>
              <p className="text-2xl font-semibold">{weather.current.visibility} km</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">Sunrise</p>
              <p className="text-2xl font-semibold">{weather.current.sunrise}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm mb-1">Sunset</p>
              <p className="text-2xl font-semibold">{weather.current.sunset}</p>
            </div>
          </div>
        </div>

        {/* Hourly Forecast */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <h3 className="text-2xl font-bold text-[#2d5016] mb-6">24-Hour Forecast</h3>
          <div className="overflow-x-auto">
            <div className="flex gap-4 min-w-max">
              {weather.hourly.map((hour, index) => (
                <div key={index} className="text-center min-w-[100px] p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-2">{hour.time}</p>
                  <div className="text-3xl mb-2">{getWeatherIcon(hour.condition)}</div>
                  <p className="text-xl font-semibold mb-1">{hour.temperature}°C</p>
                  <p className="text-xs text-gray-600">{hour.humidity}%</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Past 7 Days */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h3 className="text-2xl font-bold text-[#2d5016] mb-6">Past 7 Days</h3>
          <div className="space-y-4">
            {weather.pastData.map((day, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="text-4xl">{getWeatherIcon(day.condition)}</div>
                  <div>
                    <p className="font-semibold text-lg">{day.date}</p>
                    <p className="text-gray-600">{day.condition}</p>
                  </div>
                </div>
                <div className="flex items-center gap-8">
                  <div className="text-center">
                    <p className="text-sm text-gray-600">Temperature</p>
                    <p className="text-xl font-semibold">{day.temperature}°C</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-gray-600">Humidity</p>
                    <p className="text-xl font-semibold">{day.humidity}%</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-gray-600">Wind</p>
                    <p className="text-xl font-semibold">{day.windSpeed} km/h</p>
                  </div>
                  {day.rainfall > 0 && (
                    <div className="text-center">
                      <p className="text-sm text-gray-600">Rainfall</p>
                      <p className="text-xl font-semibold">{day.rainfall} mm</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeatherDetail;

