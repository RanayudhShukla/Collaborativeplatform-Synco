import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { MessageModel } from '../models/Message';
import { WorkspaceModel } from '../models/Workspace';

const checkWorkspaceMember = async (workspaceId: string, userId: string): Promise<boolean> => {
  const workspace = await WorkspaceModel.findById(workspaceId);
  if (!workspace) return false;
  return workspace.members.some((m) => m.user.toString() === userId);
};

export const getWorkspaceMessages = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { workspaceId } = req.params;
  const { limit = '30', before } = req.query;

  const isMember = await checkWorkspaceMember(workspaceId, req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const query: any = { workspace: workspaceId };
  if (before) {
    query.createdAt = { $lt: new Date(before as string) };
  }

  // Fetch messages sorted by latest first
  const messages = await MessageModel.find(query)
    .populate('sender')
    .sort({ createdAt: -1 })
    .limit(parseInt(limit as string, 10));

  // Reverse so they are in chronological order for the client
  res.status(200).json(messages.reverse());
};

export const uploadAttachment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  res.status(200).json({
    fileUrl: `/uploads/${req.file.filename}`,
    fileName: req.file.originalname,
    fileType: req.file.mimetype,
  });
};
