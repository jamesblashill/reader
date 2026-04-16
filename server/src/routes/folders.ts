import { Router } from 'express';
import { db, STORAGE_PATH } from '../db';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';

const router = Router();

function folderToCamel(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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

function collectStoragePaths(folderId: string): string[] {
  const paths: string[] = [];
  const docs = db.prepare('SELECT storage_path FROM documents WHERE folder_id = ?').all(folderId) as any[];
  paths.push(...docs.map((d: any) => d.storage_path));
  const subs = db.prepare('SELECT id FROM folders WHERE parent_id = ?').all(folderId) as any[];
  for (const sub of subs as any[]) {
    paths.push(...collectStoragePaths(sub.id));
  }
  return paths;
}

// GET /api/folders/root/contents
router.get('/root/contents', (_req, res) => {
  const folders = (db.prepare('SELECT * FROM folders WHERE parent_id IS NULL ORDER BY name').all() as any[]).map(folderToCamel);
  const documents = (db.prepare('SELECT * FROM documents WHERE folder_id IS NULL ORDER BY name').all() as any[]).map(docToCamel);
  res.json({ folders, documents });
});

// GET /api/folders — flat list for move modal
router.get('/', (_req, res) => {
  const folders = (db.prepare('SELECT * FROM folders ORDER BY name').all() as any[]).map(folderToCamel);
  res.json(folders);
});

// GET /api/folders/:id — folder with children + documents
router.get('/:id', (req, res) => {
  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(req.params.id) as any;
  if (!folder) return res.status(404).json({ error: 'Not found' });

  const children = (db.prepare('SELECT * FROM folders WHERE parent_id = ? ORDER BY name').all(req.params.id) as any[]).map(folderToCamel);
  const documents = (db.prepare('SELECT * FROM documents WHERE folder_id = ? ORDER BY name').all(req.params.id) as any[]).map(docToCamel);

  res.json({ ...folderToCamel(folder), children, documents });
});

// POST /api/folders
router.post('/', (req, res) => {
  const { name, parentId } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });

  const id = uuidv4();
  db.prepare('INSERT INTO folders (id, name, parent_id) VALUES (?, ?, ?)').run(id, name.trim(), parentId || null);
  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(id) as any;
  res.status(201).json(folderToCamel(folder));
});

// PUT /api/folders/:id — rename or move
router.put('/:id', (req, res) => {
  const { name, parentId } = req.body;
  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(req.params.id) as any;
  if (!folder) return res.status(404).json({ error: 'Not found' });

  const newName = name?.trim() || folder.name;
  const newParentId = 'parentId' in req.body ? (parentId || null) : folder.parent_id;

  db.prepare('UPDATE folders SET name = ?, parent_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(newName, newParentId, req.params.id);

  const updated = db.prepare('SELECT * FROM folders WHERE id = ?').get(req.params.id) as any;
  res.json(folderToCamel(updated));
});

// DELETE /api/folders/:id — cascade deletes children + docs, cleans up storage files
router.delete('/:id', (req, res) => {
  const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(req.params.id) as any;
  if (!folder) return res.status(404).json({ error: 'Not found' });

  const storagePaths = collectStoragePaths(req.params.id);
  db.prepare('DELETE FROM folders WHERE id = ?').run(req.params.id);

  for (const p of storagePaths) {
    try { fs.unlinkSync(p); } catch { /* ignore */ }
  }

  res.json({ success: true });
});

export default router;
