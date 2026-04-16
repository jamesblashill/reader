import { Router } from 'express';
import express from 'express';
import multer from 'multer';
import { db, STORAGE_PATH } from '../db';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024 } });

function docToCamel(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    folderId: row.folder_id ?? null,
    mimeType: row.mime_type,
    size: row.size,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// POST /api/documents — create text/markdown document from JSON body
router.post('/', express.json(), (req, res) => {
  const { name, mimeType, folderId, content } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });

  const id = uuidv4();
  const storagePath = path.join(STORAGE_PATH, id);
  const textContent = content ?? '';
  fs.writeFileSync(storagePath, textContent, 'utf8');
  const size = Buffer.byteLength(textContent, 'utf8');

  db.prepare('INSERT INTO documents (id, name, folder_id, mime_type, size, storage_path) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, name.trim(), folderId || null, mimeType || 'text/plain', size, storagePath);

  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as any;
  res.status(201).json(docToCamel(doc));
});

// POST /api/documents/upload-image — store a base64 data-URL image as a document
router.post('/upload-image', express.json({ limit: '50mb' }), (req, res) => {
  const { data } = req.body as { data?: string };
  if (!data) return res.status(400).json({ error: 'No image data provided' });

  const match = data.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return res.status(400).json({ error: 'Invalid data URL' });

  const mimeType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  const id = uuidv4();
  const storagePath = path.join(STORAGE_PATH, id);
  fs.writeFileSync(storagePath, buffer);

  const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'bin';
  const imageName = `image-${id.slice(0, 8)}.${ext}`;

  db.prepare('INSERT INTO documents (id, name, folder_id, mime_type, size, storage_path) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, imageName, null, mimeType, buffer.length, storagePath);

  res.status(201).json({ id, url: `/api/documents/${id}/content` });
});

// POST /api/documents/fetch-image — fetch an external image URL and store it locally
router.post('/fetch-image', express.json(), async (req, res) => {
  const { url } = req.body as { url?: string };
  if (!url) return res.status(400).json({ error: 'No URL provided' });

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const mimeType = (response.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    const buffer = Buffer.from(await response.arrayBuffer());
    const id = uuidv4();
    const storagePath = path.join(STORAGE_PATH, id);
    fs.writeFileSync(storagePath, buffer);

    const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'bin';
    const imageName = `image-${id.slice(0, 8)}.${ext}`;

    db.prepare('INSERT INTO documents (id, name, folder_id, mime_type, size, storage_path) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, imageName, null, mimeType, buffer.length, storagePath);

    res.status(201).json({ id, url: `/api/documents/${id}/content` });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch image' });
  }
});

// POST /api/documents/upload — upload a file via multipart form data
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });

  const name = ((req.body.name as string) || req.file.originalname).trim();
  const folderId = (req.body.folderId as string) || null;
  const mimeType = req.file.mimetype || 'application/octet-stream';

  const id = uuidv4();
  const storagePath = path.join(STORAGE_PATH, id);
  fs.writeFileSync(storagePath, req.file.buffer);

  db.prepare('INSERT INTO documents (id, name, folder_id, mime_type, size, storage_path) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, name, folderId, mimeType, req.file.size, storagePath);

  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as any;
  res.status(201).json(docToCamel(doc));
});

// GET /api/documents/:id/content — stream file content inline
router.get('/:id/content', (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as any;
  if (!doc) return res.status(404).json({ error: 'Not found' });
  if (!fs.existsSync(doc.storage_path)) return res.status(404).json({ error: 'File missing from storage' });

  res.setHeader('Content-Type', doc.mime_type);
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(doc.name)}`);
  fs.createReadStream(doc.storage_path).pipe(res);
});

// PUT /api/documents/:id — rename or move
router.put('/:id', express.json(), (req, res) => {
  const { name, folderId } = req.body;
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as any;
  if (!doc) return res.status(404).json({ error: 'Not found' });

  const newName = name?.trim() || doc.name;
  const newFolderId = 'folderId' in req.body ? (folderId || null) : doc.folder_id;

  db.prepare('UPDATE documents SET name = ?, folder_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(newName, newFolderId, req.params.id);

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as any;
  res.json(docToCamel(updated));
});

// PUT /api/documents/:id/content — update text content
router.put('/:id/content', express.text({ type: '*/*', limit: '50mb' }), (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as any;
  if (!doc) return res.status(404).json({ error: 'Not found' });

  const content = req.body as string;
  fs.writeFileSync(doc.storage_path, content, 'utf8');
  const size = Buffer.byteLength(content, 'utf8');

  db.prepare('UPDATE documents SET size = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(size, req.params.id);

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as any;
  res.json(docToCamel(updated));
});

// DELETE /api/documents/:id
router.delete('/:id', (req, res) => {
  const doc = db.prepare('SELECT storage_path FROM documents WHERE id = ?').get(req.params.id) as any;
  if (!doc) return res.status(404).json({ error: 'Not found' });

  db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
  try { fs.unlinkSync(doc.storage_path); } catch { /* ignore */ }

  res.json({ success: true });
});

export default router;
