import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { UserModel } from '../models/User';
import { SessionModel } from '../models/Session';
import { generateAccessToken, generateRefreshToken } from '../utils/token';
import jwt from 'jsonwebtoken';

const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_token_key_67890';

export const signup = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400).json({ error: 'Name, email and password are required' });
    return;
  }

  const userExists = await UserModel.findOne({ email });
  if (userExists) {
    res.status(400).json({ error: 'User already exists with this email' });
    return;
  }

  const user = new UserModel({ name, email, password });
  await user.save();

  const accessToken = generateAccessToken({ id: user.id, email: (user as any).email, name: (user as any).name });
  const refreshToken = generateRefreshToken({ id: user.id });

  // Store refresh token session in database
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

  const session = new SessionModel({
    user: user.id,
    token: refreshToken,
    expiresAt,
  });
  await session.save();

  res.status(201).json({
    user,
    accessToken,
    refreshToken,
  });
};

export const login = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const user = await UserModel.findOne({ email });
  if (!user || !(await (user as any).comparePassword(password))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const accessToken = generateAccessToken({ id: user.id, email: (user as any).email, name: (user as any).name });
  const refreshToken = generateRefreshToken({ id: user.id });

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const session = new SessionModel({
    user: user.id,
    token: refreshToken,
    expiresAt,
  });
  await session.save();

  res.status(200).json({
    user,
    accessToken,
    refreshToken,
  });
};

export const refresh = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    res.status(400).json({ error: 'Refresh token is required' });
    return;
  }

  // Find active session
  const activeSession = await SessionModel.findOne({ token: refreshToken });
  if (!activeSession) {
    res.status(401).json({ error: 'Session expired or invalid refresh token' });
    return;
  }

  try {
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { id: string };
    const user = await UserModel.findById(decoded.id);

    if (!user) {
      res.status(401).json({ error: 'User no longer exists' });
      return;
    }

    // Rotate Tokens (Delete old session and create a new one)
    await SessionModel.deleteOne({ _id: activeSession._id });

    const newAccessToken = generateAccessToken({ id: user.id, email: (user as any).email, name: (user as any).name });
    const newRefreshToken = generateRefreshToken({ id: user.id });

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const session = new SessionModel({
      user: user.id,
      token: newRefreshToken,
      expiresAt,
    });
    await session.save();

    res.status(200).json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    // Clean up invalid session
    await SessionModel.deleteOne({ _id: activeSession._id });
    res.status(401).json({ error: 'Session invalid or expired' });
  }
};

export const logout = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    await SessionModel.deleteOne({ token: refreshToken });
  }

  res.status(200).json({ message: 'Logged out successfully' });
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const user = await UserModel.findById(req.user.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.status(200).json(user);
};
