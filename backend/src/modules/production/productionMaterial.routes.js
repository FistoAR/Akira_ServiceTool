const express = require('express');
const router = express.Router();
const productionMaterialController = require('./productionMaterial.controller');
const upload = require('../../middlewares/upload.middleware');

// Production Stage Mappings (Legacy / Production Master)
router.get('/stage-mappings', productionMaterialController.getStageMappings);
router.post('/stage-mappings', productionMaterialController.saveStageMapping);
router.delete('/stage-mappings/:id', productionMaterialController.deleteStageMapping);
router.get('/my-stage', productionMaterialController.getMyStageMapping);

// Production Zone Mappings (Production Master)
router.get('/zone-mappings', productionMaterialController.getZoneMappings);
router.post('/zone-mappings', productionMaterialController.saveZoneMapping);
router.delete('/zone-mappings/:id', productionMaterialController.deleteZoneMapping);
router.get('/my-zone', productionMaterialController.getMyZoneMapping);

router.get('/', productionMaterialController.getAllInwards);
router.get('/:id', productionMaterialController.getInwardById);
router.post('/', upload.any(), productionMaterialController.createInward);
router.put('/:id', upload.any(), productionMaterialController.updateInward);
router.delete('/:id', productionMaterialController.deleteInward);

router.patch('/:id/claim-product', productionMaterialController.claimProduct);
router.patch('/:id/product/:productId/report', productionMaterialController.updateProductReport);
router.patch('/:id/product/:productId/final-status', productionMaterialController.updateFinalStatus);
router.patch('/:id/product/:productId/verification-validation', productionMaterialController.updateVerificationValidation);

module.exports = router;

