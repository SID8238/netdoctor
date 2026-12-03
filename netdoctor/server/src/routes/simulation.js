const express = require('express');
const router = express.Router();
const simulationController = require('../controllers/simulationController');
const { validate, packetSchema, failureSchema } = require('../validators/networkValidator');

router.post('/:id/packets', validate(packetSchema), simulationController.sendPacket);
router.post('/:id/simulate', simulationController.simulateTraffic);
router.post('/:id/failures', validate(failureSchema), simulationController.applyFailure);
router.post('/:id/what-if', validate(failureSchema), simulationController.whatIf);
router.post('/:id/recovery', simulationController.applyRecovery);

module.exports = router;
