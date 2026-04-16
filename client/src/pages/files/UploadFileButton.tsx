import { useState } from 'react';
import { ActionIcon, Modal, Stack, Button, Group, FileInput, Tooltip } from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import { useFileUpload } from './useFileUpload';

interface UploadFileButtonProps {
  currentFolderId?: string;
  onUploadComplete: () => void;
}

export function UploadFileButton({ currentFolderId, onUploadComplete }: UploadFileButtonProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const { uploading, uploadFiles } = useFileUpload({ currentFolderId, onUploadComplete });

  const handleUpload = async () => {
    if (!selectedFiles.length) return;
    setModalOpen(false);
    await uploadFiles(selectedFiles);
    setSelectedFiles([]);
  };

  const handleClose = () => {
    setModalOpen(false);
    setSelectedFiles([]);
  };

  return (
    <>
      <Tooltip label="Upload files">
        <ActionIcon size="lg" variant="default" onClick={() => setModalOpen(true)} aria-label="Upload files">
          <IconUpload size={18} />
        </ActionIcon>
      </Tooltip>

      <Modal opened={modalOpen} onClose={handleClose} title="Upload Files">
        <Stack>
          <FileInput
            label="Select files"
            placeholder="Choose one or more files"
            value={selectedFiles}
            onChange={setSelectedFiles}
            multiple
            description={selectedFiles.length > 0 ? `${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''} selected` : undefined}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={handleClose}>Cancel</Button>
            <Button onClick={handleUpload} loading={uploading} disabled={!selectedFiles.length}>
              Upload{selectedFiles.length > 0 ? ` ${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''}` : ''}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
