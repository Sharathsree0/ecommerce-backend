import express from 'express';
import { 
    submitInquiry, 
    getInquiries, 
    updateInquiryStatus, 
    deleteInquiry 
} from '../controllers/inquiry.controller.js';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Public: Submit wholesale quote inquiry
router.post('/', submitInquiry);

// Admin Only: Manage inquiries
router.get('/', verifyToken, requireAdmin, getInquiries);
router.patch('/:id/status', verifyToken, requireAdmin, updateInquiryStatus);
router.delete('/:id', verifyToken, requireAdmin, deleteInquiry);

export default router;