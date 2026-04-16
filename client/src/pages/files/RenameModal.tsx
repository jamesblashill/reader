import { useState, useEffect } from 'react';
import { Modal, TextInput, Group, Button } from '@mantine/core';

interface RenameModalProps {
  opened: boolean;
  onClose: () => void;
  currentName: string;
  itemType: 'file' | 'folder';
  onRename: (newName: string) => Promise<void>;
}

export function RenameModal({ opened, onClose, currentName, itemType, onRename }: RenameModalProps) {
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (opened) setName(currentName);
  }, [opened, currentName]);

  const handleSubmit = async () => {
    if (!name.trim() || name === currentName) return;
    setSaving(true);
    try {
      await onRename(name.trim());
      onClose();
    } catch {
      // error handled by parent
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={`Rename ${itemType}`} size="sm">
      <TextInput
        label="Name"
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
        autoFocus
      />
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} loading={saving} disabled={!name.trim() || name === currentName}>
          Rename
        </Button>
      </Group>
    </Modal>
  );
}
