// Vercel serverless function for the Smart Bus Tracker API
// This file adapts the Express backend to Vercel's API format

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const os = require('os');
const busRoutesData = require('../backend/data/routes.js');

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// In-memory storage for bus locations
const busLocations = new Map();
const busRoutes = new Map();

// Helper function to calculate distance between two coordinates
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Initialize bus routes and locations
busRoutesData.forEach(route => {
  busRoutes.set(route.busId, route);
  busLocations.set(route.busId, {
    busId: route.busId,
    lat: route.stops[0].lat,
    lon: route.stops[0].lon,
    speed: 0,
    updated: new Date().toISOString(),
    status: 'Stopped',
    currentStopIndex: 0
  });
});

// Helper function to get detailed bus information
function getBusDetails(busId) {
  const location = busLocations.get(busId);
  const route = busRoutes.get(busId);

  if (!location || !route) {
    return null;
  }

  const currentStop = route.stops[location.currentStopIndex];
  const nextStop = route.stops[location.currentStopIndex + 1];

  let eta = 'Unknown';
  if (nextStop && location.speed > 0) {
    const distance = calculateDistance(
      location.lat, location.lon,
      nextStop.lat, nextStop.lon
    );
    eta = Math.ceil((distance / location.speed) * 60); // minutes
  } else if (location.speed === 0) {
    eta = 'Stopped';
  }

  return {
    ...location,
    driver: route.driver,
    route: route.route,
    currentStop: currentStop?.name,
    nextStop: nextStop?.name,
    eta: eta,
    totalStops: route.stops.length,
    stops: route.stops
  };
}

// API routes
app.get('/api/locations', (req, res) => {
  const locations = Array.from(busLocations.values());
  res.json(locations);
});

app.get('/api/buses', (req, res) => {
  const buses = [];
  for (const busId of busLocations.keys()) {
    const busDetails = getBusDetails(busId);
    if (busDetails) {
      const { stops, ...busSummary } = busDetails;
      buses.push(busSummary);
    }
  }
  res.json(buses);
});

app.get('/api/locations/:busId', (req, res) => {
  const { busId } = req.params;
  const busDetails = getBusDetails(busId.toUpperCase());
  if (!busDetails) {
    return res.status(404).json({ error: 'Bus not found' });
  }
  res.json(busDetails);
});

app.post('/api/locations', (req, res) => {
  const { device_id, lat, lon, speed } = req.body;
  if (!device_id || lat === undefined || lon === undefined) {
    return res.status(400).json({ error: 'Missing required fields: device_id, lat, lon' });
  }
  const busId = device_id.toUpperCase();
  const route = busRoutes.get(busId);
  let currentStopIndex = 0;
  let status = speed > 0 ? 'Moving' : 'Stopped';
  if (route) {
    let minDistance = Infinity;
    route.stops.forEach((stop, index) => {
      const distance = calculateDistance(lat, lon, stop.lat, stop.lon);
      if (distance < minDistance) {
        minDistance = distance;
        currentStopIndex = index;
      }
    });
    if (minDistance < 0.1) {
      status = 'At Stop';
    }
  }
  const locationData = {
    busId,
    lat: parseFloat(lat),
    lon: parseFloat(lon),
    speed: speed ? parseFloat(speed) : 0,
    updated: new Date().toISOString(),
    status,
    currentStopIndex
  };
  busLocations.set(busId, locationData);
  res.json({ 
    success: true, 
    message: 'Location updated successfully',
    data: locationData
  });
});

app.get('/api/routes/:busId', (req, res) => {
  const { busId } = req.params;
  const route = busRoutes.get(busId.toUpperCase());
  if (!route) {
    return res.status(404).json({ error: 'Route not found' });
  }
  res.json(route);
});

app.get('/api/routes', (req, res) => {
  const routes = Array.from(busRoutes.values());
  res.json(routes);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Smart Bus Tracker Backend is running',
    timestamp: new Date().toISOString()
  });
});

const handler = (req, res) => {
  app(req, res);
};

module.exports = handler;
