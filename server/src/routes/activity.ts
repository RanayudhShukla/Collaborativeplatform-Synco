import { Router } from 'express';
import { getWorkspaceActivities } from '../controllers/activity';
import { protect } from '../middleware/auth';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.use(protect as any);

router.get('/workspace/:workspaceId', asyncHandler(getWorkspaceActivities));

export default router;
