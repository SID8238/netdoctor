const express = require('express');
const router = express.Router();
const networkController = require('../controllers/networkController');
const { validate, createNetworkSchema, updateNetworkSchema } = require('../validators/networkValidator');

router.get('/', networkController.getAllNetworks);
router.post('/', validate(createNetworkSchema), networkController.createNetwork);
router.post('/reset-demo', networkController.resetDemo);
router.get('/:id', networkController.getNetwork);
router.put('/:id', validate(updateNetworkSchema), networkController.updateNetwork);
router.delete('/:id', networkController.deleteNetwork);

module.exports = router;
