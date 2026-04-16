import { useState } from 'react';
import { ActionIcon, Modal, Stack, TextInput, Button, Group, Tooltip } from '@mantine/core';
import { IconFolderPlus } from '@tabler/icons-react';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';

interface CreateFolderButtonProps {
  currentFolderId?: string | null;
  onFolderCreated: () => void;
}

export function CreateFolderButton({ currentFolderId, onFolderCreated }: CreateFolderButtonProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!folderName.trim()) return;
    setLoading(true);
    try {
      const response = await apiFetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: folderName.trim(), parentId: currentFolderId || null }),
      });
      if (!response.ok) throw new Error('Failed to create folder');
      notifications.show({ title: 'Success', message: 'Folder created', color: 'green' });
      setModalOpen(false);
      setFolderName('');
      onFolderCreated();
    } catch (error) {
      notifications.show({ title: 'Error', message: error instanceof Error ? error.message : 'Failed to create folder', color: 'red' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Tooltip label="New folder">
        <ActionIcon size="lg" variant="default" onClick={() => setModalOpen(true)} aria-label="New folder">
          <IconFolderPlus size={18} />
        </ActionIcon>
      </Tooltip>

      <Modal opened={modalOpen} onClose={() => { setModalOpen(false); setFolderName(''); }} title="New Folder">
        <Stack>
          <TextInput
            label="Folder name"
            placeholder="Enter folder name"
            value={folderName}
            onChange={(e) => setFolderName(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
            data-autofocus
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} loading={loading} disabled={!folderName.trim()}>Create</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
