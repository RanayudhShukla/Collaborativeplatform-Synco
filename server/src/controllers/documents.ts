import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { DocumentModel } from '../models/Document';
import { WorkspaceModel } from '../models/Workspace';
import { ActivityModel } from '../models/Activity';
import { generatePositionBetween } from '../../../shared/src/crdt';
import { CRDTChar } from '../../../shared/src/types';
import crypto from 'crypto';

// Helper to convert plain text into a valid CRDT state
const textToCRDT = (text: string, siteId: string): CRDTChar[] => {
  const crdt: CRDTChar[] = [];
  let lastPos: number[] = [0];
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextPos = generatePositionBetween(lastPos, [1000000], siteId);
    crdt.push({
      char,
      position: nextPos,
    });
    lastPos = nextPos.pos;
  }
  return crdt;
};

// Check if user is a member of the workspace
const checkWorkspaceMember = async (workspaceId: string, userId: string): Promise<boolean> => {
  const workspace = await WorkspaceModel.findById(workspaceId);
  if (!workspace) return false;
  return workspace.members.some((m) => m.user.toString() === userId);
};

export const createDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { title, workspaceId, content } = req.body;

  if (!title || !workspaceId) {
    res.status(400).json({ error: 'Title and Workspace ID are required' });
    return;
  }

  const isMember = await checkWorkspaceMember(workspaceId, req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied: not a member of this workspace' });
    return;
  }

  const initialContent = content || '';
  const crdtState = textToCRDT(initialContent, req.user.id);

  const document = new DocumentModel({
    title,
    content: initialContent,
    crdtState,
    workspace: workspaceId,
  });

  await document.save();

  // Log activity
  const activity = new ActivityModel({
    action: 'CREATED_DOCUMENT',
    user: req.user.id,
    workspace: workspaceId,
    document: { id: document.id, title },
  });
  await activity.save();

  res.status(201).json(document);
};

export const getWorkspaceDocuments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { workspaceId } = req.params;

  const isMember = await checkWorkspaceMember(workspaceId, req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied: not a member of this workspace' });
    return;
  }

  const documents = await DocumentModel.find({ workspace: workspaceId })
    .select('-crdtState') // Exclude heavy CRDT state for listing
    .sort({ updatedAt: -1 });

  res.status(200).json(documents);
};

export const getDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const isMember = await checkWorkspaceMember(document.workspace!.toString(), req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied: not a member of this workspace' });
    return;
  }

  res.status(200).json(document);
};

export const deleteDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const isMember = await checkWorkspaceMember(document.workspace!.toString(), req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  // Remove from pinned documents if pinned
  await WorkspaceModel.findByIdAndUpdate(document.workspace!, {
    $pull: { pinnedDocs: document._id },
  });

  await DocumentModel.deleteOne({ _id: document._id });

  // Log activity
  const activity = new ActivityModel({
    action: 'DELETED_DOCUMENT',
    user: req.user.id,
    workspace: document.workspace,
    metadata: { docTitle: document.title },
  });
  await activity.save();

  res.status(200).json({ message: 'Document deleted successfully' });
};

export const pinDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const workspace = await WorkspaceModel.findById(document.workspace);
  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const isMember = workspace.members.some((m) => m.user.toString() === req.user?.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const isPinned = workspace.pinnedDocs.some((d) => d.toString() === document.id);

  if (isPinned) {
    // Unpin
    workspace.pinnedDocs = workspace.pinnedDocs.filter((d) => d.toString() !== document.id);
  } else {
    // Pin
    workspace.pinnedDocs.push(document.id as any);
  }

  await workspace.save();
  res.status(200).json({ pinned: !isPinned, pinnedDocs: workspace.pinnedDocs });
};

export const saveVersion = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const isMember = await checkWorkspaceMember(document.workspace!.toString(), req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const { content } = req.body;
  const versionId = crypto.randomBytes(6).toString('hex');

  const newVersion = {
    versionId,
    content: content || document.content,
    author: req.user.id as any,
    timestamp: new Date(),
  };

  document.versions.push(newVersion);
  await document.save();

  res.status(201).json(newVersion);
};

export const getVersions = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id)
    .populate('versions.author')
    .select('versions');

  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  res.status(200).json(document.versions);
};

export const restoreVersion = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const document = await DocumentModel.findById(req.params.id);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const isMember = await checkWorkspaceMember(document.workspace!.toString(), req.user.id);
  if (!isMember) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const { versionId } = req.params;
  const version = document.versions.find((v) => v.versionId === versionId);

  if (!version) {
    res.status(404).json({ error: 'Version not found' });
    return;
  }

  // Restore content and regenerate CRDT state for that content
  document.content = version.content;
  document.crdtState = textToCRDT(version.content, req.user.id) as any;

  await document.save();

  // Log activity
  const activity = new ActivityModel({
    action: 'EDITED_DOCUMENT',
    user: req.user.id,
    workspace: document.workspace!,
    document: { id: document.id, title: document.title },
    metadata: { note: 'Restored from version' },
  });
  await activity.save();

  res.status(200).json(document);
};
