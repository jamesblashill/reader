import { useState } from 'react';
import { ActionIcon, Modal, Stack, TextInput, Button, Group, Select, Textarea, Tooltip } from '@mantine/core';
import { IconFilePlus } from '@tabler/icons-react';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';
import { HtmlEditor } from './HtmlEditor';

interface CreateDocumentButtonProps {
  currentFolderId?: string | null;
  onDocumentCreated: () => void;
}

const DOC_TYPES = [
  { value: 'text/plain', label: 'Plain text (.txt)' },
  { value: 'text/markdown', label: 'Markdown (.md)' },
  { value: 'text/html', label: 'HTML document (.html)' },
];

const DEFAULT_EXTENSIONS: Record<string, string> = {
  'text/plain': '.txt',
  'text/markdown': '.md',
  'text/html': '.html',
};

export function CreateDocumentButton({ currentFolderId, onDocumentCreated }: CreateDocumentButtonProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [mimeType, setMimeType] = useState('text/markdown');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return;

    let finalName = name.trim();
    const ext = DEFAULT_EXTENSIONS[mimeType];
    if (ext && !finalName.includes('.')) finalName += ext;

    setLoading(true);
    try {
      const response = await apiFetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: finalName, mimeType, folderId: currentFolderId || null, content }),
      });
      if (!response.ok) throw new Error('Failed to create document');
      notifications.show({ title: 'Success', message: `"${finalName}" created`, color: 'green' });
      setModalOpen(false);
      resetForm();
      onDocumentCreated();
    } catch (error) {
      notifications.show({ title: 'Error', message: error instanceof Error ? error.message : 'Failed to create document', color: 'red' });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setMimeType('text/markdown');
    setContent('');
  };

  const isHtml = mimeType === 'text/html';

  return (
    <>
      <Tooltip label="New document">
        <ActionIcon size="lg" variant="default" onClick={() => setModalOpen(true)} aria-label="New document">
          <IconFilePlus size={18} />
        </ActionIcon>
      </Tooltip>

      <Modal
        opened={modalOpen}
        onClose={() => { setModalOpen(false); resetForm(); }}
        title="New Document"
        size={isHtml ? 'xl' : 'lg'}
      >
        <Stack>
          <Group grow align="flex-end">
            <TextInput
              label="Document name"
              placeholder="e.g. My Notes"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              data-autofocus
            />
            <Select
              label="Type"
              data={DOC_TYPES}
              value={mimeType}
              onChange={(v) => { setMimeType(v || 'text/markdown'); setContent(''); }}
              allowDeselect={false}
            />
          </Group>

          {isHtml ? (
            <div style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-sm)', overflow: 'hidden' }}>
              <HtmlEditor
                initialContent={content}
                onChange={setContent}
                minHeight={320}
              />
            </div>
          ) : (
            <Textarea
              label="Initial content (optional)"
              placeholder={mimeType === 'text/markdown' ? '# My Document\n\nStart writing here...' : 'Start writing here...'}
              value={content}
              onChange={(e) => setContent(e.currentTarget.value)}
              autosize
              minRows={6}
              maxRows={16}
              styles={{ input: { fontFamily: 'monospace' } }}
            />
          )}

          <Group justify="flex-end">
            <Button variant="default" onClick={() => { setModalOpen(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleCreate} loading={loading} disabled={!name.trim()}>Create</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
