import { Router } from 'express';
import {
  createWorkspace,
  listWorkspaces,
  getWorkspace,
  joinWorkspace,
  deleteWorkspace,
} from '../controllers/workspaces';
import { protect } from '../middleware/auth';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.use(protect as any);

router.post('/', asyncHandler(createWorkspace));
router.get('/', asyncHandler(listWorkspaces));
router.post('/join', asyncHandler(joinWorkspace));
router.get('/:id', asyncHandler(getWorkspace));
router.delete('/:id', asyncHandler(deleteWorkspace));

export default router;
