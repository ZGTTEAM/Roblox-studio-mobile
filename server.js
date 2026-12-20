import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const bridgeToken = process.env.BRIDGE_TOKEN || '';
const pendingCommands = [];
let latestStudioState = { connected: false, updatedAt: null, selection: [], placeName: null };

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: false }));
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function requireBridgeToken(req, res, next) {
  const supplied = req.get('x-zgt-bridge-token') || '';
  if (!bridgeToken || !crypto.timingSafeEqual(
    Buffer.from(supplied.padEnd(bridgeToken.length, '\\0').slice(0, bridgeToken.length)),
    Buffer.from(bridgeToken)
  ) || supplied.length !== bridgeToken.length) {
    return res.status(401).json({ error: 'Bridge authentication failed.' });
  }
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ZGT Studio Companion', version: '0.1.0' });
});

app.get('/api/studio/state', (_req, res) => {
  res.json(latestStudioState);
});

// The bridge only accepts named, validated operations. It never evaluates Luau or shell code.
app.post('/api/studio/commands', (req, res) => {
  const { action, objectId, name, position } = req.body ?? {};
  const allowed = new Set(['get-selection', 'select-object', 'duplicate-object', 'delete-object', 'move-object']);
  if (!allowed.has(action)) return res.status(400).json({ error: 'Unsupported action.' });
  if (action !== 'get-selection' && (typeof objectId !== 'string' || objectId.length > 120)) {
    return res.status(400).json({ error: 'A valid objectId is required.' });
  }
  if (action === 'move-object') {
    if (!position || !['x', 'y', 'z'].every(k => Number.isFinite(position[k]) && Math.abs(position[k]) <= 100000)) {
      return res.status(400).json({ error: 'Position must contain finite x, y and z values.' });
    }
  }
  const command = { id: crypto.randomUUID(), action, objectId, name, position, createdAt: Date.now() };
  pendingCommands.push(command);
  if (pendingCommands.length > 100) pendingCommands.shift();
  res.status(202).json({ queued: true, commandId: command.id });
});

app.get('/api/plugin/poll', requireBridgeToken, (_req, res) => {
  res.json({ commands: pendingCommands.splice(0, 20) });
});

app.post('/api/plugin/state', requireBridgeToken, (req, res) => {
  const body = req.body ?? {};
  latestStudioState = {
    connected: true,
    updatedAt: new Date().toISOString(),
    placeName: typeof body.placeName === 'string' ? body.placeName.slice(0, 120) : null,
    selection: Array.isArray(body.selection) ? body.selection.slice(0, 100).map(item => ({
      id: String(item.id ?? '').slice(0, 120),
      name: String(item.name ?? '').slice(0, 120),
      className: String(item.className ?? '').slice(0, 80)
    })) : []
  };
  res.json({ ok: true });
});

app.listen(PORT, HOST, () => {
  console.log(`ZGT Studio Companion running at http://${HOST}:${PORT}`);
  if (!bridgeToken) console.warn('Studio bridge is disabled until BRIDGE_TOKEN is configured.');
});