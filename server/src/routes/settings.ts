import { Router } from 'express';
import express from 'express';
import { db } from '../db';

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const settings: Record<string, string> = {};
  rows.forEach(row => { settings[row.key] = row.value; });
  res.json(settings);
});

router.post('/', express.json(), (req, res) => {
  const updates = req.body as Record<string, string>;
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const updateMany = db.transaction((entries: [string, string][]) => {
    entries.forEach(([key, value]) => stmt.run(key, value));
  });
  updateMany(Object.entries(updates));
  res.json({ success: true });
});

export default router;
