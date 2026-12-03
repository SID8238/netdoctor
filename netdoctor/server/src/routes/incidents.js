const express = require('express');
const router = express.Router();
const incidentController = require('../controllers/incidentController');

router.get('/:id/incidents', incidentController.getIncidents);
router.get('/:id/incidents/:incidentId', incidentController.getIncident);
router.get('/:id/metrics', incidentController.getMetrics);
router.get('/:id/reports', incidentController.generateReport);

module.exports = router;
