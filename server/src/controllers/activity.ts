import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { ActivityModel } from '../models/Activity';
import { WorkspaceModel } from '../models/Workspace';

const checkWorkspaceMember = async (workspaceId: string, userId: string): Promise<boolean> => {
  const workspace = await WorkspaceModel.findById(workspaceId);
  if (!workspace) return false;
  return workspace.members.some((m) => m.user.toString() === userId);
};

export const getWorkspaceActivities = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { workspaceId } = req.params;

  const isMember = await checkWorkspaceMember(workspaceId, req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const activities = await ActivityModel.find({ workspace: workspaceId })
    .populate('user')
    .sort({ createdAt: -1 })
    .limit(100);

  res.status(200).json(activities);
};
