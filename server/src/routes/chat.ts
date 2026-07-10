import { Router } from 'express';
import { getWorkspaceMessages, uploadAttachment } from '../controllers/chat';
import { protect } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.use(protect as any);

router.get('/workspace/:workspaceId', asyncHandler(getWorkspaceMessages));
router.post('/workspace/:workspaceId/upload', upload.single('file'), asyncHandler(uploadAttachment));

export default router;
