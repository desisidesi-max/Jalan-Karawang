import express from 'express';
import { createApiRouter } from '../src/server/createApiRouter';

const app = express();
app.use(express.json({ limit: '3mb' }));
app.use('/api', createApiRouter());

export default app;
