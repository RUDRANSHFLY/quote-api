import { Hono } from 'hono';
import { createApp } from './app.js';

const api = createApp();
const app = new Hono();

app.all('*', (c) => api.fetch(c.req.raw));

export default app;
