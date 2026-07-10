import { Router } from 'express';
import { updateProfile } from '../controllers/users';
import { protect } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.put('/profile', protect as any, upload.single('avatar'), asyncHandler(updateProfile));

export default router;
