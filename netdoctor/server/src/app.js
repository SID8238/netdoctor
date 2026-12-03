const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const networkRoutes = require('./routes/networks');
const simulationRoutes = require('./routes/simulation');
const analyticsRoutes = require('./routes/analytics');
const scenarioRoutes = require('./routes/scenarios');
const incidentRoutes = require('./routes/incidents');

const app = express();

// Security
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Rate limiting (generous for interactive digital twin & simulations)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 2000 : 50000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Routes
app.use('/api/networks', networkRoutes);
app.use('/api/networks', simulationRoutes);
app.use('/api/networks', analyticsRoutes);
app.use('/api/networks', scenarioRoutes);
app.use('/api/networks', incidentRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
