import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { useEffect, useState } from 'react';
import {
  ActionIcon, Group, Tooltip, Box, Loader, Text, Divider, TypographyStylesProvider,
} from '@mantine/core';
import {
  IconBold, IconItalic, IconUnderline, IconStrikethrough,
  IconH1, IconH2, IconH3,
  IconList, IconListNumbers, IconBlockquote, IconMinus,
} from '@tabler/icons-react';

interface HtmlEditorProps {
  initialContent: string;
  onChange?: (html: string) => void;
  editable?: boolean;
  minHeight?: number;
}

async function processImages(html: string): Promise<string> {
  const div = document.createElement('div');
  div.innerHTML = html;
  const images = Array.from(div.querySelectorAll('img'));
  await Promise.all(images.map(async (img) => {
    const src = img.getAttribute('src') || '';
    if (src.startsWith('data:image')) {
      try {
        const res = await fetch('/api/documents/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: src }),
        });
        if (res.ok) img.setAttribute('src', (await res.json()).url);
      } catch { /* leave as-is */ }
    } else if (src.startsWith('http://') || src.startsWith('https://')) {
      try {
        const res = await fetch('/api/documents/fetch-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: src }),
        });
        if (res.ok) img.setAttribute('src', (await res.json()).url);
      } catch { /* leave as-is */ }
    }
  }));
  return div.innerHTML;
}

export function HtmlEditor({ initialContent, onChange, editable = true, minHeight = 300 }: HtmlEditorProps) {
  const [processingImages, setProcessingImages] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Image.configure({ inline: true }),
    ],
    content: initialContent,
    editable,
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML());
    },
  });

  // Sync initialContent when it changes from outside (e.g. loading a saved doc)
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== initialContent) {
      editor.commands.setContent(initialContent);
    }
  }, [initialContent, editor]);

  // Intercept paste events containing images and upload them before inserting
  useEffect(() => {
    const el = editor?.view?.dom as HTMLElement | undefined;
    if (!el) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const html = e.clipboardData?.getData('text/html');
      if (!html || !html.includes('<img')) return;

      e.preventDefault();
      e.stopPropagation();
      setProcessingImages(true);
      try {
        const processed = await processImages(html);
        editor?.commands.insertContent(processed);
        onChange?.(editor?.getHTML() ?? '');
      } finally {
        setProcessingImages(false);
      }
    };

    el.addEventListener('paste', handlePaste as unknown as EventListener);
    return () => el.removeEventListener('paste', handlePaste as unknown as EventListener);
  }, [editor, onChange]);

  const btn = (label: string, icon: React.ReactNode, action: () => void, active?: boolean) => (
    <Tooltip label={label} withArrow>
      <ActionIcon
        size="sm"
        variant={active ? 'filled' : 'subtle'}
        onClick={action}
        aria-label={label}
      >
        {icon}
      </ActionIcon>
    </Tooltip>
  );

  return (
    <Box style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {editable && editor && (
        <Group gap={2} p="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)', flexWrap: 'wrap' }}>
          {btn('Bold', <IconBold size={14} />, () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}
          {btn('Italic', <IconItalic size={14} />, () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}
          {btn('Underline', <IconUnderline size={14} />, () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'))}
          {btn('Strikethrough', <IconStrikethrough size={14} />, () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike'))}
          <Divider orientation="vertical" />
          {btn('Heading 1', <IconH1 size={14} />, () => editor.chain().focus().toggleHeading({ level: 1 }).run(), editor.isActive('heading', { level: 1 }))}
          {btn('Heading 2', <IconH2 size={14} />, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 }))}
          {btn('Heading 3', <IconH3 size={14} />, () => editor.chain().focus().toggleHeading({ level: 3 }).run(), editor.isActive('heading', { level: 3 }))}
          <Divider orientation="vertical" />
          {btn('Bullet list', <IconList size={14} />, () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'))}
          {btn('Numbered list', <IconListNumbers size={14} />, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'))}
          {btn('Blockquote', <IconBlockquote size={14} />, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'))}
          {btn('Horizontal rule', <IconMinus size={14} />, () => editor.chain().focus().setHorizontalRule().run())}
          {processingImages && (
            <>
              <Divider orientation="vertical" />
              <Group gap={4}>
                <Loader size={12} />
                <Text size="xs" c="dimmed">Uploading images…</Text>
              </Group>
            </>
          )}
        </Group>
      )}
      <TypographyStylesProvider style={{ flex: 1, overflow: 'auto' }}>
        <Box
          style={{
            minHeight,
            padding: '12px 16px',
            cursor: editable ? 'text' : 'default',
          }}
        >
          <EditorContent editor={editor} style={{ height: '100%' }} />
        </Box>
      </TypographyStylesProvider>
    </Box>
  );
}
