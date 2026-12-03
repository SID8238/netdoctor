const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');

router.get('/:id/health', analyticsController.getHealth);
router.get('/:id/diagnostics', analyticsController.getDiagnostics);
router.get('/:id/anomalies', analyticsController.getAnomalies);
router.get('/:id/risk', analyticsController.getRiskScores);
router.get('/:id/service-impact', analyticsController.getServiceImpact);
router.get('/:id/recovery', analyticsController.getRecoveryRecommendations);
router.post('/:id/qos', analyticsController.simulateQoS);

module.exports = router;
