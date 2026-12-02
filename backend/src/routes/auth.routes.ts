import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { Role, User, UserDoc } from '../models/user.model';
import { requireAuth } from '../middlewares/auth';
import { rateLimit } from '../middlewares/rateLimit';
import { signToken } from '../utils/jwt';
import { ApiError, conflict } from '../utils/apiError';
import { sendMail } from '../services/mail.service';

const r = Router();
const password = z.string().min(8, 'Au moins 8 caractères').max(100).regex(/[A-Za-z]/).regex(/\d/);
const session = (u: UserDoc) => ({ token: signToken({ sub: u.id, role: u.role }), user: u });

r.post('/register', rateLimit(10, 15 * 60_000), async (req, res) => {
  const d = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    password,
    phone: z.string().trim().max(30).optional(),
    role: z.enum([Role.CLIENT, Role.FOURNISSEUR]).default(Role.CLIENT),
  }).parse(req.body);
  if (await User.exists({ email: d.email })) throw conflict('EMAIL_EXISTS', 'Un compte existe déjà avec cet e-mail');
  const u = (await User.create({ ...d, isApproved: d.role === Role.CLIENT })) as UserDoc;
  if (!u.isApproved) return res.status(201).json({ pending: true });
  res.status(201).json(session(u));
});

r.post('/login', rateLimit(20, 15 * 60_000), async (req, res) => {
  const { email, password: pw } = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(req.body);
  const u = (await User.findOne({ email }).select('+password')) as UserDoc | null;
  // Même réponse que l'e-mail existe ou non.
  if (!u || !(await u.checkPassword(pw))) throw new ApiError(401, 'INVALID', 'E-mail ou mot de passe incorrect');
  if (u.isBlocked) throw new ApiError(403, 'BLOCKED', 'Compte bloqué');
  if (u.role === Role.FOURNISSEUR && !u.isApproved) throw new ApiError(403, 'PENDING', 'Compte en attente de validation');
  res.json(session(u));
});

r.get('/me', requireAuth, async (req, res) => res.json(await User.findById(req.user!.id)));

r.patch('/me', requireAuth, async (req, res) => {
  const d = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(200).optional(),
    city: z.string().trim().max(80).optional(),
    currentPassword: z.string().optional(),
    newPassword: password.optional(),
  }).parse(req.body);
  const u = (await User.findById(req.user!.id).select('+password')) as UserDoc;
  const { currentPassword, newPassword, ...rest } = d;
  if (newPassword) {
    if (!currentPassword || !(await u.checkPassword(currentPassword))) throw new ApiError(400, 'BAD_PASSWORD', 'Mot de passe actuel incorrect');
    u.password = newPassword;
  }
  Object.assign(u, rest);
  await u.save();
  res.json(u);
});

/**
 * Mot de passe oublié : réponse identique dans tous les cas (on ne révèle pas si l'e-mail existe).
 * Le lien est « envoyé » dans backend/outbox (e-mail simulé). Jeton à usage unique, haché en base, valable 30 min.
 */
r.post('/forgot', rateLimit(5, 15 * 60_000), async (req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email() }).parse(req.body);
  const u = await User.findOne({ email });
  if (u && !u.isBlocked) {
    const token = crypto.randomBytes(32).toString('base64url');
    u.set({ resetTokenHash: crypto.createHash('sha256').update(token).digest('hex'), resetTokenExpires: new Date(Date.now() + 30 * 60_000) });
    await u.save();
    await sendMail(u.email, 'Réinitialisation du mot de passe', `Pour choisir un nouveau mot de passe (lien valable 30 minutes) :\n${env.frontendUrl}/auth/reset?token=${token}`);
  }
  res.json({ ok: true });
});

r.post('/reset', rateLimit(10, 15 * 60_000), async (req, res) => {
  const { token, password: pw } = z.object({ token: z.string().min(10), password }).parse(req.body);
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const u = await User.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } });
  if (!u) throw new ApiError(400, 'BAD_TOKEN', 'Lien invalide ou expiré');
  u.password = pw;
  u.set({ resetTokenHash: undefined, resetTokenExpires: undefined });
  await u.save();
  res.json({ ok: true });
});

export default r;
