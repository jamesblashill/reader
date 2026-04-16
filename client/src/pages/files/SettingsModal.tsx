import { useState, useEffect } from 'react';
import { Modal, Stack, TextInput, Button, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

interface SettingsModalProps {
  opened: boolean;
  onClose: () => void;
}

export function SettingsModal({ opened, onClose }: SettingsModalProps) {
  const [ip, setIp] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!opened) return;
    fetch('/api/settings')
      .then(r => r.json())
      .then((settings: Record<string, string>) => {
        setIp(settings.crosspoint_ip ?? '');
      })
      .catch(() => {});
  }, [opened]);

  const handleSave = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crosspoint_ip: ip.trim() }),
      });
      if (!response.ok) throw new Error('Failed to save settings');
      notifications.show({ title: 'Saved', message: 'Settings saved', color: 'green' });
      onClose();
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to save settings',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Settings">
      <Stack>
        <div>
          <Text fw={500} size="sm" mb="xs">CrossPoint Reader</Text>
          <TextInput
            label="Device IP address"
            placeholder="192.168.1.100"
            description="IP address of your CrossPoint ebook reader on the local network"
            value={ip}
            onChange={e => setIp(e.currentTarget.value)}
            onKeyDown={e => e.key === 'Enter' && handleSave()}
            data-autofocus
          />
        </div>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleSave} loading={loading}>Save</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
