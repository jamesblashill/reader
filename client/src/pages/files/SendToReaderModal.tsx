import { useState, useEffect } from 'react';
import { Modal, Stack, TextInput, Button, Group, Text, Switch, Progress } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Document } from '../../types/Document';

interface SendToReaderModalProps {
  document: Document | null;
  onClose: () => void;
}

export function SendToReaderModal({ document, onClose }: SendToReaderModalProps) {
  const [ip, setIp] = useState('');
  const [includeImages, setIncludeImages] = useState(true);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!document) return;
    setDone(false);
    setLoading(false);
    fetch('/api/settings')
      .then(r => r.json())
      .then((settings: Record<string, string>) => {
        if (settings.crosspoint_ip) setIp(settings.crosspoint_ip);
      })
      .catch(() => {});
  }, [document]);

  const handleSend = async () => {
    if (!document || !ip.trim()) return;
    setLoading(true);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crosspoint_ip: ip.trim() }),
      });

      const url = `/api/crosspoint/upload/${document.id}${includeImages ? '' : '?noImages=1'}`;
      const response = await fetch(url, { method: 'POST' });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Upload failed');
      }

      setDone(true);
      setTimeout(() => {
        notifications.show({ title: 'Sent', message: `"${document.name}" sent to reader`, color: 'green' });
        onClose();
      }, 600);
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to send to reader',
        color: 'red',
      });
      setLoading(false);
    }
  };

  const isHtml = document?.mime_type === 'text/html' || document?.name?.endsWith('.html');

  return (
    <Modal opened={!!document} onClose={onClose} title="Send to Reader" closeOnClickOutside={!loading}>
      <Stack>
        <Text size="sm" c="dimmed">
          Enter the IP address of your CrossPoint ebook reader on the local network.
        </Text>
        <TextInput
          label="Device IP address"
          placeholder="192.168.1.100"
          value={ip}
          onChange={e => setIp(e.currentTarget.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          disabled={loading}
          data-autofocus
        />
        {isHtml && (
          <Switch
            label="Include images"
            checked={includeImages}
            onChange={e => setIncludeImages(e.currentTarget.checked)}
            disabled={loading}
          />
        )}
        {loading && (
          <Progress
            value={done ? 100 : 100}
            animated={!done}
            color={done ? 'green' : 'blue'}
          />
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleSend} loading={loading} disabled={!ip.trim()}>
            Send
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
