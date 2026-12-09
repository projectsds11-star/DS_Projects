import express from 'express';
import {
  getLeaveRequests,
  applyLeave,
  reviewLeave,
  cancelLeave,
} from '../controllers/leaves.js';

const router = express.Router();

router.get('/', getLeaveRequests);
router.post('/apply', applyLeave);
router.post('/review', reviewLeave);
router.post('/cancel', cancelLeave);

export default router;
