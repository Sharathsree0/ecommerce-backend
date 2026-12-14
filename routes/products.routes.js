import express from 'express';
import {    getProducts,    getProductByid,    createProduct,    updateProducts,    deleteProduct} from '../controllers/product.controller.js'; // Check your Linux filename casing!
import {     uploadProductImages,     compressMultipleImages } from '../middlewares/uploadImage.js';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Public Catalog
router.get('/', getProducts);
router.get('/:id', getProductByid);

// Admin Product Management (Accepts up to 10 images)
router.post(
    '/',
    verifyToken,
    requireAdmin,
    uploadProductImages,
    compressMultipleImages,
    createProduct
);

router.put(
    '/:id',
    verifyToken,
    requireAdmin,
    uploadProductImages,
    compressMultipleImages,
    updateProducts
);

router.delete('/:id', verifyToken, requireAdmin, deleteProduct);

export default router;