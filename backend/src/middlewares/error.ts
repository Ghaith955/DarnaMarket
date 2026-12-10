import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/apiError';

/** Erreurs sobres : jamais de pile ni de détail technique côté client. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.code, message: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'VALIDATION', message: 'Données invalides', details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })) });
  }
  if ((err as { code?: number })?.code === 11000) {
    return res.status(409).json({ error: 'DUPLICATE', message: 'Cette valeur existe déjà' });
  }
  if ((err as { type?: string })?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'TOO_LARGE', message: 'Requête trop volumineuse' });
  }
  console.error('[erreur]', err);
  res.status(500).json({ error: 'SERVER_ERROR', message: 'Erreur interne' });
}

export const notFoundHandler = (_req: Request, res: Response) => res.status(404).json({ error: 'NOT_FOUND', message: 'Route introuvable' });
