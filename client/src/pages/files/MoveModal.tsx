import { useState, useEffect } from 'react';
import {
  Modal, Stack, Button, Group, Text, UnstyledButton, Loader, Center,
} from '@mantine/core';
import { IconFolder, IconFolderOpen, IconChevronRight, IconArrowLeft } from '@tabler/icons-react';
import { Folder } from '../../types/Folder';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';
import styles from './MoveModal.module.css';

interface MoveModalProps {
  opened: boolean;
  onClose: () => void;
  itemName: string;
  itemType: 'file' | 'folder';
  currentFolderId: string | null;
  excludeFolderId?: string;
  onMove: (destinationFolderId: string | null) => Promise<void>;
}

export function MoveModal({ opened, onClose, itemName, itemType, currentFolderId, excludeFolderId, onMove }: MoveModalProps) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(false);
  const [moving, setMoving] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [navigationStack, setNavigationStack] = useState<Folder[]>([]);
  const [currentViewFolders, setCurrentViewFolders] = useState<Folder[]>([]);

  const getExcludedIds = (allFolders: Folder[], excludeId: string): Set<string> => {
    const excluded = new Set<string>();
    const addChildren = (id: string) => {
      excluded.add(id);
      allFolders.filter(f => f.parentId === id).forEach(f => addChildren(f.id));
    };
    addChildren(excludeId);
    return excluded;
  };

  useEffect(() => {
    if (opened) fetchFolders();
  }, [opened]);

  const fetchFolders = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/folders');
      if (!response.ok) throw new Error('Failed to fetch folders');
      const allFolders: Folder[] = await response.json();
      setFolders(allFolders);

      if (currentFolderId) {
        const pathToFolder: Folder[] = [];
        let current = allFolders.find(f => f.id === currentFolderId);
        while (current) {
          pathToFolder.unshift(current);
          current = current.parentId ? allFolders.find(f => f.id === current!.parentId) : undefined;
        }
        if (pathToFolder.length > 0) {
          setNavigationStack(pathToFolder);
          setCurrentViewFolders(allFolders.filter(f => f.parentId === currentFolderId));
          setSelectedFolderId(currentFolderId);
          return;
        }
      }

      setCurrentViewFolders(allFolders.filter(f => !f.parentId));
      setNavigationStack([]);
      setSelectedFolderId(null);
    } catch {
      notifications.show({ title: 'Error', message: 'Failed to load folders', color: 'red' });
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folder: Folder) => {
    setNavigationStack([...navigationStack, folder]);
    setCurrentViewFolders(folders.filter(f => f.parentId === folder.id));
    setSelectedFolderId(folder.id);
  };

  const handleBack = () => {
    if (!navigationStack.length) return;
    const newStack = navigationStack.slice(0, -1);
    setNavigationStack(newStack);
    if (newStack.length === 0) {
      setCurrentViewFolders(folders.filter(f => !f.parentId));
      setSelectedFolderId(null);
    } else {
      const parent = newStack[newStack.length - 1];
      setCurrentViewFolders(folders.filter(f => f.parentId === parent.id));
      setSelectedFolderId(parent.id);
    }
  };

  const handleMove = async () => {
    if (selectedFolderId === currentFolderId) {
      notifications.show({ title: 'Error', message: 'Item is already in this location', color: 'red' });
      return;
    }
    setMoving(true);
    try {
      await onMove(selectedFolderId);
      onClose();
    } catch {
      // handled by parent
    } finally {
      setMoving(false);
    }
  };

  const excludedIds = excludeFolderId ? getExcludedIds(folders, excludeFolderId) : new Set<string>();
  const filteredFolders = currentViewFolders.filter(f => !excludedIds.has(f.id));
  const currentPath = navigationStack.length === 0 ? 'Root' : navigationStack.map(f => f.name).join(' / ');

  return (
    <Modal opened={opened} onClose={onClose} title={`Move "${itemName}"`} size="md">
      <Stack gap="md">
        <Text size="sm" c="dimmed">Select destination for this {itemType}:</Text>

        {loading ? (
          <Center h={200}><Loader /></Center>
        ) : (
          <>
            <Group gap="xs">
              {navigationStack.length > 0 && (
                <UnstyledButton onClick={handleBack} className={styles.backButton}>
                  <IconArrowLeft size={16} />
                </UnstyledButton>
              )}
              <Text size="sm" fw={500}>{currentPath}</Text>
            </Group>

            <Stack gap={4} className={styles.folderList}>
              {navigationStack.length > 0 && (
                <UnstyledButton
                  onClick={() => { setNavigationStack([]); setCurrentViewFolders(folders.filter(f => !f.parentId)); setSelectedFolderId(null); }}
                  className={`${styles.folderItem} ${selectedFolderId === null ? styles.selected : ''}`}
                >
                  <Group gap="xs"><IconFolderOpen size={20} /><Text>Root</Text></Group>
                </UnstyledButton>
              )}

              {filteredFolders.length === 0 ? (
                <Text c="dimmed" size="sm" ta="center" py="md">
                  {navigationStack.length === 0 ? 'No folders available' : 'No subfolders'}
                </Text>
              ) : filteredFolders.map((folder) => {
                const hasChildren = folders.some(f => f.parentId === folder.id && !excludedIds.has(f.id));
                return (
                  <UnstyledButton
                    key={folder.id}
                    onClick={() => handleFolderClick(folder)}
                    className={`${styles.folderItem} ${selectedFolderId === folder.id ? styles.selected : ''}`}
                  >
                    <Group gap="xs" justify="space-between" wrap="nowrap">
                      <Group gap="xs" wrap="nowrap">
                        <IconFolder size={20} />
                        <Text truncate>{folder.name}</Text>
                      </Group>
                      {hasChildren && <IconChevronRight size={16} />}
                    </Group>
                  </UnstyledButton>
                );
              })}
            </Stack>
          </>
        )}

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button onClick={handleMove} loading={moving} disabled={selectedFolderId === currentFolderId}>
            Move here
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
