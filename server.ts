import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = __dirname;
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const FIREBASE_CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
const OWNER_ADMIN_EMAIL = 'muokltd@gmail.com';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

interface VerifiedFirebaseUser {
  localId: string;
  email: string;
  emailVerified: boolean;
}

async function verifyAdminToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  const cfg = loadFirebaseConfig();
  if (!cfg.apiKey || !cfg.projectId) return null;

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );

  if (!lookupRes.ok) return null;
  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const user = lookupData.users?.[0];
  if (!user?.localId || !user.email || user.emailVerified !== true) {
    return null;
  }

  if (user.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
    return {
      localId: user.localId,
      email: user.email,
      emailVerified: true,
    };
  }

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const adminDocRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(user.localId)}`,
    {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
  );

  if (!adminDocRes.ok) return null;
  return {
    localId: user.localId,
    email: user.email,
    emailVerified: true,
  };
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/upload', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Invalid authorization token.' });
        return;
      }

      const adminUser = await verifyAdminToken(idToken);
      if (!adminUser) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown };
      if (typeof body?.dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image payload.' });
        return;
      }

      const match = body.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
        return;
      }

      const mimeType = match[1];
      const base64Payload = match[2];
      const ext = MIME_TO_EXT[mimeType];
      if (!ext) {
        res.status(400).json({ error: 'Unsupported image format.' });
        return;
      }

      const buffer = Buffer.from(base64Payload, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Image file size must be between 1 byte and 2MB.' });
        return;
      }

      const safeFilename = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/uploads/${safeFilename}` });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Failed to store uploaded image.' });
    }
  });

  app.get('/api/uploads', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      const adminUser = await verifyAdminToken(idToken);
      if (!adminUser) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }

      const files = fs
        .readdirSync(UPLOADS_DIR)
        .filter((f) => /^[a-f0-9-]+\.(?:jpg|jpeg|png|webp)$/i.test(f))
        .map((f) => {
          const stats = fs.statSync(path.resolve(UPLOADS_DIR, f));
          return {
            filename: f,
            url: `/uploads/${f}`,
            sizeBytes: stats.size,
            createdAtMs: stats.mtimeMs,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      res.json({ files });
    } catch (error) {
      console.error('List uploads error:', error);
      res.status(500).json({ error: 'Failed to list uploaded images.' });
    }
  });

  app.delete('/api/uploads/:filename', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      const adminUser = await verifyAdminToken(idToken);
      if (!adminUser) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }

      const rawName = path.basename(req.params.filename || '');
      if (!/^[a-f0-9-]+\.(?:jpg|jpeg|png|webp)$/i.test(rawName)) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }

      const filePath = path.resolve(UPLOADS_DIR, rawName);
      if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }

      fs.unlinkSync(filePath);
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete upload error:', error);
      res.status(500).json({ error: 'Failed to delete uploaded image.' });
    }
  });

  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!/^[a-f0-9-]+\.(?:jpg|jpeg|png|webp)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, rawName);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR);
  if (isProd) {
    app.use(express.static(DIST_DIR));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Paw Kennel server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
