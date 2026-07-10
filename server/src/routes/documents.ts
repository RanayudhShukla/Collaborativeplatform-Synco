import { Router } from 'express';
import {
  createDocument,
  getWorkspaceDocuments,
  getDocument,
  deleteDocument,
  pinDocument,
  saveVersion,
  getVersions,
  restoreVersion,
} from '../controllers/documents';
import { protect } from '../middleware/auth';
import { asyncHandler } from '../middleware/error';

const router = Router();

router.use(protect as any);

router.post('/', asyncHandler(createDocument));
router.get('/workspace/:workspaceId', asyncHandler(getWorkspaceDocuments));
router.get('/:id', asyncHandler(getDocument));
router.delete('/:id', asyncHandler(deleteDocument));
router.put('/:id/pin', asyncHandler(pinDocument));
router.post('/:id/versions', asyncHandler(saveVersion));
router.get('/:id/versions', asyncHandler(getVersions));
router.post('/:id/versions/:versionId/restore', asyncHandler(restoreVersion));

export default router;
