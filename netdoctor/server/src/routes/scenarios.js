const express = require('express');
const router = express.Router();
const scenarioController = require('../controllers/scenarioController');

router.get('/:id/scenarios', scenarioController.getScenarios);
router.post('/:id/scenarios', scenarioController.createScenario);
router.get('/:id/scenarios/:scenarioId', scenarioController.getScenario);
router.delete('/:id/scenarios/:scenarioId', scenarioController.deleteScenario);

module.exports = router;
