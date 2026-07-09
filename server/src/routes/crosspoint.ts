import { Router } from 'express';
import { db, STORAGE_PATH } from '../db';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const router = Router();

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// TipTap (and browsers generally) emit void HTML elements without a self-closing slash:
//   <br>  <img src="...">  <hr>
// Expat (used by the crosspoint-reader) is a strict XML parser and rejects these as
// malformed XML.  Convert them to XHTML self-closing form before embedding in the EPUB.
function fixVoidElementsForXhtml(html: string): string {
  return html.replace(
    /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)(\s[^>]*)?\s*>/gi,
    (_, tag, attrs) => `<${tag}${attrs ?? ''}/>`,
  );
}

function wrapInXhtml(body: string, title: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head>
  <meta http-equiv="Content-Type" content="application/xhtml+xml; charset=utf-8"/>
  <title>${escapeXml(title)}</title>
</head>
<body>
${body}
</body>
</html>`;
}

async function htmlToEpub(doc: { id: string; name: string; storage_path: string }, includeImages = true): Promise<Buffer> {
  const htmlContent = fs.readFileSync(doc.storage_path, 'utf8');

  // Collect local image references: /api/documents/<uuid>/content
  const imgRegex = /\/api\/documents\/([0-9a-f-]{36})\/content/g;
  const imageMap = new Map<string, { data: Buffer; mimeType: string; filename: string }>();
  if (includeImages) {
    let m: RegExpExecArray | null;
    while ((m = imgRegex.exec(htmlContent)) !== null) {
      const imgId = m[1];
      if (imageMap.has(imgId)) continue;
      const imgDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(imgId) as any;
      if (imgDoc && fs.existsSync(imgDoc.storage_path)) {
        const ext = (imgDoc.mime_type as string).split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'bin';
        imageMap.set(imgId, {
          data: fs.readFileSync(imgDoc.storage_path),
          mimeType: imgDoc.mime_type,
          filename: `images/${imgId}.${ext}`,
        });
      }
    }
  }

  // Rewrite image src to EPUB-relative paths
  let processedHtml = htmlContent;
  for (const [imgId, info] of imageMap.entries()) {
    processedHtml = processedHtml.split(`/api/documents/${imgId}/content`).join(info.filename);
  }

  const xhtml = wrapInXhtml(fixVoidElementsForXhtml(processedHtml), doc.name);

  // Build manifest
  const manifestItems = ['<item id="content" href="content.xhtml" media-type="application/xhtml+xml"/>'];
  for (const [imgId, info] of imageMap.entries()) {
    manifestItems.push(`<item id="img-${imgId}" href="${info.filename}" media-type="${info.mimeType}"/>`);
  }

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${escapeXml(doc.name)}</dc:title>
    <dc:language>en</dc:language>
    <dc:identifier id="BookId">${doc.id}</dc:identifier>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    <itemref idref="content"/>
  </spine>
</package>`;

  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);
  zip.file('OEBPS/content.opf', opf);
  zip.file('OEBPS/content.xhtml', xhtml);
  for (const [, info] of imageMap.entries()) {
    zip.file(`OEBPS/${info.filename}`, info.data);
  }

  return zip.generateAsync({ type: 'nodebuffer' });
}

// POST /api/crosspoint/upload/:documentId
// Fetches the document from local storage and uploads it to the CrossPoint device.
// HTML documents are converted to EPUB before uploading.
router.post('/upload/:documentId', async (req, res) => {
  const requestStart = Date.now();
  const docId = req.params.documentId;

  const setting = db.prepare("SELECT value FROM settings WHERE key = 'crosspoint_ip'").get() as { value: string } | undefined;
  if (!setting?.value) {
    console.error(`[crosspoint] Upload failed for doc ${docId}: CrossPoint IP not configured`);
    return res.status(400).json({ error: 'CrossPoint device IP not configured' });
  }

  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    console.error(`[crosspoint] Upload failed: document ${docId} not found`);
    return res.status(404).json({ error: 'Document not found' });
  }
  if (!fs.existsSync(doc.storage_path)) {
    console.error(`[crosspoint] Upload failed for "${doc.name}" (${docId}): file missing at ${doc.storage_path}`);
    return res.status(404).json({ error: 'File missing from storage' });
  }

  console.log(`[crosspoint] Starting upload for "${doc.name}" (${docId})`);

  const ip = setting.value.trim();
  const destPath = '/';

  let fileBuffer: Buffer;
  let uploadMimeType: string;
  let uploadName: string;

  if (doc.mime_type === 'text/html' || (doc.name as string).endsWith('.html')) {
    // Convert HTML → EPUB
    const includeImages = req.query.noImages !== '1';
    const convStart = Date.now();
    fileBuffer = await htmlToEpub(doc, includeImages);
    console.log(`[crosspoint] EPUB conversion for "${doc.name}" took ${Date.now() - convStart}ms (${fileBuffer.length} bytes, images=${includeImages})`);
    uploadMimeType = 'application/epub+zip';
    uploadName = (doc.name as string).replace(/\.html?$/i, '') + '.epub';
  } else {
    fileBuffer = fs.readFileSync(doc.storage_path);
    uploadMimeType = doc.mime_type;
    uploadName = doc.name;
  }

  const blob = new Blob([new Uint8Array(fileBuffer)], { type: uploadMimeType });
  const formData = new FormData();
  formData.append('file', blob, uploadName);

  try {
    const fetchStart = Date.now();
    const response = await fetch(`http://${ip}/upload?path=${encodeURIComponent(destPath)}`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`[crosspoint] Device returned error for "${uploadName}": HTTP ${response.status} — ${text}`);
      return res.status(502).json({ error: `CrossPoint error: ${text}` });
    }

    console.log(`[crosspoint] Uploaded "${uploadName}" to ${ip} in ${Date.now() - fetchStart}ms (total ${Date.now() - requestStart}ms)`);
    res.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to connect to CrossPoint device';
    console.error(`[crosspoint] Upload failed for "${uploadName}" to ${ip}: ${message} (after ${Date.now() - requestStart}ms)`);
    res.status(502).json({ error: message });
  }
});

export default router;
