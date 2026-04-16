import { useState } from 'react';
import { Table, Group, Text, ActionIcon, Menu } from '@mantine/core';
import {
  IconFile, IconFileText, IconMarkdown, IconFileTypePdf, IconPhoto,
  IconDotsVertical, IconFolderSymlink, IconTrash, IconPencil, IconEye, IconDeviceTablet,
} from '@tabler/icons-react';
import { Document } from '../../types/Document';
import { MoveModal } from './MoveModal';
import { RenameModal } from './RenameModal';
import { SendToReaderModal } from './SendToReaderModal';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';

interface FileTableRowProps {
  document: Document;
  onOpen: (doc: Document) => void;
  onDeleted: () => void;
  onMoved: () => void;
  formatFileSize: (bytes: number) => string;
  formatDate: (dateString: string) => string;
}

function FileIcon({ mimeType, name }: { mimeType: string; name: string }) {
  if (mimeType === 'application/pdf') return <IconFileTypePdf size={20} color="var(--mantine-color-red-6)" />;
  if (mimeType.startsWith('image/')) return <IconPhoto size={20} color="var(--mantine-color-blue-6)" />;
  if (mimeType === 'text/markdown' || name.endsWith('.md')) return <IconMarkdown size={20} color="var(--mantine-color-blue-5)" />;
  if (mimeType.startsWith('text/')) return <IconFileText size={20} color="var(--mantine-color-gray-6)" />;
  return <IconFile size={20} color="var(--mantine-color-gray-5)" />;
}

export function FileTableRow({ document, onOpen, onDeleted, onMoved, formatFileSize, formatDate }: FileTableRowProps) {
  const [moveModalOpened, setMoveModalOpened] = useState(false);
  const [renameModalOpened, setRenameModalOpened] = useState(false);
  const [sendToReaderOpened, setSendToReaderOpened] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete "${document.name}"?`)) return;
    try {
      const response = await apiFetch(`/api/documents/${document.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete');
      }
      notifications.show({ title: 'Deleted', message: `"${document.name}" deleted`, color: 'green' });
      onDeleted();
    } catch (error) {
      notifications.show({ title: 'Error', message: error instanceof Error ? error.message : 'Failed to delete', color: 'red' });
    }
  };

  const handleRename = async (newName: string) => {
    const response = await apiFetch(`/api/documents/${document.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to rename');
    }
    notifications.show({ title: 'Renamed', message: `File renamed to "${newName}"`, color: 'green' });
    onMoved();
  };

  const handleMove = async (destinationFolderId: string | null) => {
    const response = await apiFetch(`/api/documents/${document.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId: destinationFolderId }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to move');
    }
    notifications.show({ title: 'Moved', message: 'File moved', color: 'green' });
    onMoved();
  };

  return (
    <>
      <Table.Tr style={{ cursor: 'pointer' }} onClick={() => onOpen(document)}>
        <Table.Td>
          <Group gap="xs">
            <FileIcon mimeType={document.mimeType} name={document.name} />
            <Text>{document.name}</Text>
          </Group>
        </Table.Td>
        <Table.Td><Text size="sm">{formatFileSize(document.size)}</Text></Table.Td>
        <Table.Td><Text size="sm">{formatDate(document.updatedAt)}</Text></Table.Td>
        <Table.Td align="right" onClick={(e) => e.stopPropagation()}>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray">
                <IconDotsVertical size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconEye size={16} />} onClick={() => onOpen(document)}>
                Open
              </Menu.Item>
              <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => setRenameModalOpened(true)}>
                Rename
              </Menu.Item>
              <Menu.Item leftSection={<IconFolderSymlink size={16} />} onClick={() => setMoveModalOpened(true)}>
                Move
              </Menu.Item>
              <Menu.Item leftSection={<IconDeviceTablet size={16} />} onClick={() => setSendToReaderOpened(true)}>
                Send to Reader
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item leftSection={<IconTrash size={16} />} color="red" onClick={handleDelete}>
                Delete
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Table.Td>
      </Table.Tr>

      <MoveModal
        opened={moveModalOpened}
        onClose={() => setMoveModalOpened(false)}
        itemName={document.name}
        itemType="file"
        currentFolderId={document.folderId}
        onMove={handleMove}
      />
      <RenameModal
        opened={renameModalOpened}
        onClose={() => setRenameModalOpened(false)}
        currentName={document.name}
        itemType="file"
        onRename={handleRename}
      />
      <SendToReaderModal
        document={sendToReaderOpened ? document : null}
        onClose={() => setSendToReaderOpened(false)}
      />
    </>
  );
}
