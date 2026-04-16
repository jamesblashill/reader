import { useState, useEffect, useCallback } from 'react';
import {
  Drawer, Stack, Group, Button, Text, Loader, Center, Textarea,
  ActionIcon, Tooltip, Badge, ScrollArea,
} from '@mantine/core';
import { IconEdit, IconEye, IconDeviceFloppy, IconX, IconDownload, IconDeviceTablet } from '@tabler/icons-react';
import { Document } from '../../types/Document';
import { notifications } from '@mantine/notifications';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { SendToReaderModal } from './SendToReaderModal';
import { HtmlEditor } from './HtmlEditor';

interface FileViewerDrawerProps {
  document: Document | null;
  onClose: () => void;
  onUpdated: () => void;
}

function isTextLike(doc: Document): boolean {
  return doc.mimeType.startsWith('text/') || doc.name.endsWith('.txt') || doc.name.endsWith('.md');
}

function isMarkdown(doc: Document): boolean {
  return doc.mimeType === 'text/markdown' || doc.mimeType === 'text/x-markdown' || doc.name.endsWith('.md');
}

function isHtml(doc: Document): boolean {
  return doc.mimeType === 'text/html' || doc.name.endsWith('.html');
}

function isPdf(doc: Document): boolean {
  return doc.mimeType === 'application/pdf';
}

function isImage(doc: Document): boolean {
  return doc.mimeType.startsWith('image/');
}

export function FileViewerDrawer({ document, onClose, onUpdated }: FileViewerDrawerProps) {
  const [content, setContent] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [previewMode, setPreviewMode] = useState(true);
  const [sendToReaderDoc, setSendToReaderDoc] = useState<Document | null>(null);

  const fetchContent = useCallback(async (doc: Document) => {
    setLoading(true);
    setEditMode(false);
    try {
      const response = await fetch(`/api/documents/${doc.id}/content`);
      if (!response.ok) throw new Error('Failed to load content');
      const text = await response.text();
      setContent(text);
      setEditedContent(text);
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to load file',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (document && isTextLike(document)) {
      fetchContent(document);
    }
  }, [document, fetchContent]);

  const handleSave = async () => {
    if (!document) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/documents/${document.id}/content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain' },
        body: editedContent,
      });
      if (!response.ok) throw new Error('Failed to save');
      setContent(editedContent);
      setEditMode(false);
      notifications.show({ title: 'Saved', message: 'Changes saved', color: 'green' });
      onUpdated();
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to save',
        color: 'red',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setEditedContent(content);
    setEditMode(false);
  };

  const handleDownload = () => {
    if (!document) return;
    const a = window.document.createElement('a');
    a.href = `/api/documents/${document.id}/content`;
    a.download = document.name;
    a.click();
  };

  if (!document) return null;

  const showHtml = isHtml(document);
  const showMarkdown = !showHtml && isMarkdown(document);
  const showText = !showHtml && isTextLike(document) && !showMarkdown;
  const showPdf = isPdf(document);
  const showImage = isImage(document);

  return (
    <Drawer
      opened={!!document}
      onClose={onClose}
      position="right"
      size="xl"
      title={
        <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} truncate style={{ flex: 1 }}>{document.name}</Text>
          <Badge variant="light" size="sm" style={{ flexShrink: 0 }}>
            {document.mimeType}
          </Badge>
        </Group>
      }
      styles={{ header: { paddingRight: 'var(--mantine-spacing-md)' } }}
    >
      <Stack gap="sm" h="calc(100vh - 80px)">
        {/* Toolbar */}
        <Group gap="xs" justify="space-between">
          <Group gap="xs">
            {/* HTML: save/discard when in edit mode; always-on edit button when viewing */}
            {showHtml && !editMode && (
              <Button
                size="xs"
                variant="default"
                leftSection={<IconEdit size={14} />}
                onClick={() => setEditMode(true)}
              >
                Edit
              </Button>
            )}
            {showHtml && editMode && (
              <>
                <Button
                  size="xs"
                  leftSection={<IconDeviceFloppy size={14} />}
                  onClick={handleSave}
                  loading={saving}
                >
                  Save
                </Button>
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconX size={14} />}
                  onClick={handleDiscard}
                  disabled={saving}
                >
                  Discard
                </Button>
              </>
            )}
            {/* Plain text edit */}
            {showText && !editMode && (
              <Button
                size="xs"
                variant="default"
                leftSection={<IconEdit size={14} />}
                onClick={() => setEditMode(true)}
              >
                Edit
              </Button>
            )}
            {showText && editMode && (
              <>
                <Button
                  size="xs"
                  leftSection={<IconDeviceFloppy size={14} />}
                  onClick={handleSave}
                  loading={saving}
                >
                  Save
                </Button>
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconX size={14} />}
                  onClick={handleDiscard}
                  disabled={saving}
                >
                  Discard
                </Button>
              </>
            )}
            {showMarkdown && !editMode && (
              <Button
                size="xs"
                variant="default"
                leftSection={<IconEdit size={14} />}
                onClick={() => setEditMode(true)}
              >
                Edit
              </Button>
            )}
            {showMarkdown && editMode && (
              <>
                <Button
                  size="xs"
                  leftSection={<IconDeviceFloppy size={14} />}
                  onClick={handleSave}
                  loading={saving}
                >
                  Save
                </Button>
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconX size={14} />}
                  onClick={handleDiscard}
                  disabled={saving}
                >
                  Discard
                </Button>
              </>
            )}
            {showMarkdown && !editMode && (
              <Button
                size="xs"
                variant={previewMode ? 'filled' : 'default'}
                leftSection={<IconEye size={14} />}
                onClick={() => setPreviewMode(!previewMode)}
              >
                {previewMode ? 'Preview' : 'Raw'}
              </Button>
            )}
          </Group>
          <Group gap="xs">
            <Tooltip label="Send to Reader">
              <ActionIcon variant="subtle" onClick={() => setSendToReaderDoc(document)}>
                <IconDeviceTablet size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Download">
              <ActionIcon variant="subtle" onClick={handleDownload}>
                <IconDownload size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>

        {/* Content area */}
        {loading ? (
          <Center style={{ flex: 1 }}>
            <Loader />
          </Center>
        ) : showHtml ? (
          <div style={{ flex: 1, overflow: 'hidden', border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-sm)' }}>
            <HtmlEditor
              initialContent={editedContent}
              onChange={setEditedContent}
              editable={editMode}
              minHeight={0}
            />
          </div>
        ) : editMode && (showText || showMarkdown) ? (
          <Textarea
            value={editedContent}
            onChange={(e) => setEditedContent(e.currentTarget.value)}
            style={{ flex: 1 }}
            styles={{
              wrapper: { height: '100%' },
              input: { height: '100%', fontFamily: 'monospace', fontSize: '14px', resize: 'none' },
            }}
            autosize={false}
          />
        ) : showMarkdown && previewMode ? (
          <ScrollArea style={{ flex: 1 }} type="auto">
            <div style={{ lineHeight: 1.7, fontSize: '15px' }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            </div>
          </ScrollArea>
        ) : showMarkdown && !previewMode ? (
          <ScrollArea style={{ flex: 1 }} type="auto">
            <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '13px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {content}
            </pre>
          </ScrollArea>
        ) : showText ? (
          <ScrollArea style={{ flex: 1 }} type="auto">
            <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '13px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {content}
            </pre>
          </ScrollArea>
        ) : showPdf ? (
          <iframe
            src={`/api/documents/${document.id}/content`}
            style={{ flex: 1, border: 'none', width: '100%', minHeight: 0 }}
            title={document.name}
          />
        ) : showImage ? (
          <ScrollArea style={{ flex: 1 }} type="auto">
            <img
              src={`/api/documents/${document.id}/content`}
              alt={document.name}
              style={{ maxWidth: '100%', height: 'auto' }}
            />
          </ScrollArea>
        ) : (
          <Center style={{ flex: 1 }}>
            <Stack align="center" gap="xs">
              <Text c="dimmed">Preview not available for this file type.</Text>
              <Button variant="default" leftSection={<IconDownload size={16} />} onClick={handleDownload}>
                Download file
              </Button>
            </Stack>
          </Center>
        )}
      </Stack>
      <SendToReaderModal document={sendToReaderDoc} onClose={() => setSendToReaderDoc(null)} />
    </Drawer>
  );
}
