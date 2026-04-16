import { useState } from 'react';
import { Group, Table, Text, ActionIcon, Menu } from '@mantine/core';
import { IconFolder, IconDotsVertical, IconFolderSymlink, IconTrash, IconPencil } from '@tabler/icons-react';
import { Folder } from '../../types/Folder';
import { MoveModal } from './MoveModal';
import { RenameModal } from './RenameModal';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';

interface FolderTableRowProps {
  folder: Folder;
  onNavigate: (folder: Folder) => void;
  onDeleted: () => void;
  onMoved: () => void;
  formatDate: (dateString: string) => string;
}

export function FolderTableRow({ folder, onNavigate, onDeleted, onMoved, formatDate }: FolderTableRowProps) {
  const [moveModalOpened, setMoveModalOpened] = useState(false);
  const [renameModalOpened, setRenameModalOpened] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete folder "${folder.name}" and all its contents?`)) return;
    try {
      const response = await apiFetch(`/api/folders/${folder.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete folder');
      }
      notifications.show({ title: 'Deleted', message: `"${folder.name}" deleted`, color: 'green' });
      onDeleted();
    } catch (error) {
      notifications.show({ title: 'Error', message: error instanceof Error ? error.message : 'Failed to delete', color: 'red' });
    }
  };

  const handleRename = async (newName: string) => {
    const response = await apiFetch(`/api/folders/${folder.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to rename');
    }
    notifications.show({ title: 'Renamed', message: `Folder renamed to "${newName}"`, color: 'green' });
    onMoved();
  };

  const handleMove = async (destinationFolderId: string | null) => {
    const response = await apiFetch(`/api/folders/${folder.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentId: destinationFolderId }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to move');
    }
    notifications.show({ title: 'Moved', message: 'Folder moved', color: 'green' });
    onMoved();
  };

  return (
    <>
      <Table.Tr style={{ cursor: 'pointer' }} onClick={() => onNavigate(folder)}>
        <Table.Td>
          <Group gap="xs">
            <IconFolder size={20} color="var(--mantine-color-yellow-6)" />
            <Text>{folder.name}</Text>
          </Group>
        </Table.Td>
        <Table.Td><Text c="dimmed" size="sm">—</Text></Table.Td>
        <Table.Td><Text size="sm">{formatDate(folder.updatedAt)}</Text></Table.Td>
        <Table.Td align="right" onClick={(e) => e.stopPropagation()}>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray">
                <IconDotsVertical size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => setRenameModalOpened(true)}>
                Rename
              </Menu.Item>
              <Menu.Item leftSection={<IconFolderSymlink size={16} />} onClick={() => setMoveModalOpened(true)}>
                Move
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
        itemName={folder.name}
        itemType="folder"
        currentFolderId={folder.parentId}
        excludeFolderId={folder.id}
        onMove={handleMove}
      />
      <RenameModal
        opened={renameModalOpened}
        onClose={() => setRenameModalOpened(false)}
        currentName={folder.name}
        itemType="folder"
        onRename={handleRename}
      />
    </>
  );
}
