import { Request, Router } from 'express';
import { handleNotification } from '../services/payment.service';

const r = Router();

/** Notification (webhook) de la passerelle. Le corps brut est conservé pour vérifier la signature HMAC. */
r.post('/notify', async (req, res) => {
  const raw = (req as Request & { rawBody?: Buffer }).rawBody?.toString('utf8') ?? '';
  const out = await handleNotification(raw, req.header('X-Darna-Signature'));
  res.status(out.status).json(out.body);
});

export default r;
