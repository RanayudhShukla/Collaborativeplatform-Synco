import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { UserModel } from '../models/User';

export const getSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const user = await UserModel.findById(req.user.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.status(200).json(user.settings);
};

export const updateSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const { theme, notifications } = req.body;

  const user = (await UserModel.findById(req.user.id)) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  if (theme !== undefined) user.settings.theme = theme;
  if (notifications !== undefined) user.settings.notifications = notifications;

  await user.save();

  res.status(200).json(user.settings);
};
