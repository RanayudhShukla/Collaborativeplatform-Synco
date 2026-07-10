import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { WorkspaceModel } from '../models/Workspace';
import { ActivityModel } from '../models/Activity';
import crypto from 'crypto';

export const createWorkspace = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { name, description, icon } = req.body;

  if (!name) {
    res.status(400).json({ error: 'Workspace name is required' });
    return;
  }

  // Generate unique 8-character invite code
  const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();

  const workspace = new WorkspaceModel({
    name,
    description,
    icon: icon || '💼',
    inviteCode,
    owner: req.user.id,
    members: [{ user: req.user.id, role: 'admin' }],
  });

  await workspace.save();

  // Log activity
  const activity = new ActivityModel({
    action: 'CREATED_WORKSPACE',
    user: req.user.id,
    workspace: workspace.id,
    metadata: { workspaceName: name },
  });
  await activity.save();

  res.status(201).json(workspace);
};

export const listWorkspaces = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const workspaces = await WorkspaceModel.find({
    'members.user': req.user.id,
  }).populate('members.user');

  res.status(200).json(workspaces);
};

export const getWorkspace = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const workspace = await WorkspaceModel.findById(req.params.id)
    .populate('members.user')
    .populate('pinnedDocs');

  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  // Check membership
  const isMember = workspace.members.some((m: any) => (m.user.id || m.user.toString()) === req.user?.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied: not a workspace member' });
    return;
  }

  res.status(200).json(workspace);
};

export const joinWorkspace = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { inviteCode } = req.body;

  if (!inviteCode) {
    res.status(400).json({ error: 'Invite code is required' });
    return;
  }

  const workspace = await WorkspaceModel.findOne({ inviteCode: inviteCode.toUpperCase() });
  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found with this invite code' });
    return;
  }

  // Check if already a member
  const memberIndex = workspace.members.findIndex((m: any) => m.user.toString() === req.user?.id);
  if (memberIndex !== -1) {
    res.status(400).json({ error: 'You are already a member of this workspace' });
    return;
  }

  // Add as editor
  workspace.members.push({ user: req.user.id as any, role: 'editor' });
  await workspace.save();

  // Log activity
  const activity = new ActivityModel({
    action: 'USER_JOINED',
    user: req.user.id,
    workspace: workspace.id,
    metadata: { workspaceName: workspace.name },
  });
  await activity.save();

  res.status(200).json(workspace);
};

export const deleteWorkspace = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const workspace = await WorkspaceModel.findById(req.params.id);
  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  if (workspace.owner!.toString() !== req.user.id) {
    res.status(403).json({ error: 'Only the workspace owner can delete it' });
    return;
  }

  await WorkspaceModel.deleteOne({ _id: workspace._id });

  // Log activity (historical / orphan log)
  const activity = new ActivityModel({
    action: 'DELETED_WORKSPACE',
    user: req.user.id,
    workspace: workspace._id,
    metadata: { workspaceName: workspace.name },
  });
  await activity.save();

  res.status(200).json({ message: 'Workspace deleted successfully' });
};
