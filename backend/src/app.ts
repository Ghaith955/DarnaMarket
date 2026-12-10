import express, { Request } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/error';
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import productRoutes from './routes/product.routes';
import orderRoutes from './routes/order.routes';
import paymentRoutes from './routes/payment.routes';
import invoiceRoutes from './routes/invoice.routes';
import adminRoutes from './routes/admin.routes';
import vendorRoutes from './routes/vendor.routes';
import { gatewayRouter } from './gateway/gateway';

export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
// FRONTEND_URL peut contenir un chemin (/boutique) : CORS ne compare que l'origine.
app.use(cors({ origin: new URL(env.frontendUrl).origin, allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'] }));
// Le corps brut est gardé pour vérifier la signature des notifications de paiement.
app.use(express.json({ limit: '5mb', verify: (req, _res, buf) => { (req as Request & { rawBody?: Buffer }).rawBody = buf; } }));
// Journal HTTP sans corps de requête (aucune carte, aucun mot de passe).
app.use(morgan(env.isProd ? 'combined' : 'dev'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/gateway', gatewayRouter);

app.use(notFoundHandler);
app.use(errorHandler);
