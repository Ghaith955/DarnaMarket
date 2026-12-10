import { NextFunction, Request, Response } from 'express';
import { forbidden } from '../utils/apiError';

export const requireRole = (...roles: string[]) => (req: Request, _res: Response, next: NextFunction) =>
  req.user && roles.includes(req.user.role) ? next() : next(forbidden());
