import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PORT, ROOT, APP_ENV, DB_FILE } from './config.js';
import './db.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import taskRoutes, { deadlineRouter } from './routes/tasks.js';
import processRoutes from './routes/processes.js';
import { users, projects, suppliers } from './routes/people.js';
import { diary, planned } from './routes/diary.js';
import insights from './routes/insights.js';
import reports from './routes/reports.js';
import { meta, settings, goals, notifications, attachments, appointments, search, auditRouter, admin } from './routes/misc.js';
import { startScheduler } from './services/automation.js';

const app = express();
app.set('trust proxy', 'loopback');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true, environment: APP_ENV }));
app.use('/api/auth', authRoutes);
app.use('/api', requireAuth);
app.use('/api/meta', meta);
app.use('/api/tasks', taskRoutes);
app.use('/api/deadline-requests', deadlineRouter);
app.use('/api/p', processRoutes);
app.use('/api/users', users);
app.use('/api/projects', projects);
app.use('/api/suppliers', suppliers);
app.use('/api/diary', diary);
app.use('/api/planned', planned);
app.use('/api/insights', insights);
app.use('/api/reports', reports);
app.use('/api/settings', settings);
app.use('/api/goals', goals);
app.use('/api/notifications', notifications);
app.use('/api/attachments', attachments);
app.use('/api/appointments', appointments);
app.use('/api/search', search);
app.use('/api/audit', auditRouter);
app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

// Interface compilada (npm run build)
const dist = path.join(ROOT, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Tratamento de erros
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Arquivo excede o tamanho máximo permitido' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Erro interno do servidor' : err.message });
});

app.listen(PORT, () => {
  console.log(`Central de Compras [${APP_ENV}] em http://localhost:${PORT}  (banco: ${DB_FILE})`);
  startScheduler();
});
