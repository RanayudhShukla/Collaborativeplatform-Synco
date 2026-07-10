import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settings';
import { protect } from '../middleware/auth';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.use(protect as any);

router.get('/', asyncHandler(getSettings));
router.put('/', asyncHandler(updateSettings));

export default router;
