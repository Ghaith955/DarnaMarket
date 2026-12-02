import { NextFunction, Request, Response } from 'express';

/** Limitation simple en mémoire (suffisant pour une seule instance) : N essais par fenêtre et par IP. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return next(); }
    if (++h.n > max) {
      res.setHeader('Retry-After', Math.ceil((h.reset - now) / 1000));
      return res.status(429).json({ error: 'TOO_MANY_ATTEMPTS', message: 'Trop de tentatives, réessayez plus tard' });
    }
    next();
  };
}
