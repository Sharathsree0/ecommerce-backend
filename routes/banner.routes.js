import express from 'express';
import {
  getBanners,
  createBanner,
  updateBanner,
  deleteBanner
} from '../controllers/banner.controller.js';
import {
  uploadSingleImage,
  compressImage
} from '../middlewares/uploadImage.js';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Public route to fetch banners for the storefront slider
router.get('/', getBanners);

// Admin-only management routes with Sharp image compression
router.post(
  '/',
  verifyToken,  
  requireAdmin,
  uploadSingleImage,
  compressImage,
  createBanner
);

router.put(
  '/:id',
  verifyToken,
  requireAdmin,
  uploadSingleImage,
  compressImage,
  updateBanner
);

router.delete('/:id', verifyToken, requireAdmin, deleteBanner);

export default router;