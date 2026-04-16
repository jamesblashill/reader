import { useEffect, useRef, useState } from 'react';
import { Overlay, Center, Box, Stack, Text } from '@mantine/core';
import { IconCloudUpload } from '@tabler/icons-react';
import styles from './FileListPage.module.css';

interface FileDragUploaderProps {
  onFilesDropped: (files: File[]) => void;
  currentFolderName?: string;
}

export function FileDragUploader({ onFilesDropped, currentFolderName }: FileDragUploaderProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragCounterRef = useRef(0);

  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current++;
      if (e.dataTransfer?.items && e.dataTransfer.items.length > 0) setIsDraggingOver(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current--;
      if (dragCounterRef.current === 0) setIsDraggingOver(false);
    };
    const onDragOver = (e: DragEvent) => { e.preventDefault(); };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingOver(false);
      dragCounterRef.current = 0;
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length > 0) onFilesDropped(files);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [onFilesDropped]);

  if (!isDraggingOver) return null;

  return (
    <Overlay color="#000" backgroundOpacity={0.5} blur={2} zIndex={1000} className={styles.dropOverlay}>
      <Center style={{ height: '100%' }}>
        <Box className={styles.dropZone}>
          <Stack align="center" gap="md">
            <IconCloudUpload size={64} stroke={1.5} color="var(--mantine-color-blue-6)" />
            <div>
              <Text size="xl" fw={600} c="blue">Drop files to upload</Text>
              <Text size="sm" c="dimmed" mt="xs">
                {currentFolderName ? `Upload to "${currentFolderName}"` : 'Upload to root'}
              </Text>
            </div>
          </Stack>
        </Box>
      </Center>
    </Overlay>
  );
}
