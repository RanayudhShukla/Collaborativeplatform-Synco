import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { UserModel } from '../models/User';

export const updateProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const user = (await UserModel.findById(req.user.id)) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const { name, email, password, settings } = req.body;

  if (name) user.name = name;
  if (email) {
    // Check if email is already taken by another user
    if (email !== user.email) {
      const emailTaken = await UserModel.findOne({ email });
      if (emailTaken) {
        res.status(400).json({ error: 'Email already taken by another user' });
        return;
      }
      user.email = email;
    }
  }

  if (password) {
    user.password = password; // Pre-save hook hashes it automatically
  }

  if (settings) {
    user.settings = {
      ...user.settings,
      ...settings,
    };
  }

  // Handle uploaded avatar if present
  if (req.file) {
    user.avatar = `/uploads/${req.file.filename}`;
  }

  await user.save();

  res.status(200).json(user);
};
