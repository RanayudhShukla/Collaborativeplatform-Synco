import { Router } from 'express';
import { signup, login, refresh, logout, getMe } from '../controllers/auth';
import { protect } from '../middleware/auth';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.post('/signup', asyncHandler(signup));
router.post('/login', asyncHandler(login));
router.post('/refresh', asyncHandler(refresh));
router.post('/logout', asyncHandler(logout));
router.get('/me', protect as any, asyncHandler(getMe));

export default router;
