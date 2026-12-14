import express from 'express';
import { getCommunityPosts, createCommunityPost, deletePost } from '../controllers/community.controller.js';
import { uploadMedia, processMedia } from '../middlewares/uploadMedia.js';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Public: View all promotional videos and product showcases
router.get('/', getCommunityPosts);

// Admin Only: Upload a showcase video (with optional product_id linkage)
router.post('/', verifyToken, requireAdmin, uploadMedia.single('media'), processMedia, createCommunityPost);

// Admin Only: Delete showcase post and its video file
router.delete('/:postId', verifyToken, requireAdmin, deletePost);

export default router;