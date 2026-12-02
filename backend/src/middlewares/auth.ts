import { NextFunction, Request, Response } from 'express';
import { User } from '../models/user.model';
import { verifyToken } from '../utils/jwt';
import { ApiError } from '../utils/apiError';

export interface AuthUser { id: string; role: string; name: string; email: string }
declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser }
}

/** Vérifie le JWT puis relit l'utilisateur : un compte bloqué perd l'accès immédiatement. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'UNAUTHENTICATED', 'Connexion requise'));
  try {
    const { sub } = verifyToken(token);
    const u = await User.findById(sub);
    if (!u || u.isBlocked) return next(new ApiError(401, 'UNAUTHENTICATED', 'Session invalide'));
    req.user = { id: u.id, role: u.role, name: u.name, email: u.email };
    next();
  } catch {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Session invalide'));
  }
}
