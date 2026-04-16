import { useState } from 'react';
import { notifications } from '@mantine/notifications';

interface UseFileUploadOptions {
  currentFolderId?: string;
  onUploadComplete?: () => void;
}

export function useFileUpload({ currentFolderId, onUploadComplete }: UseFileUploadOptions) {
  const [uploading, setUploading] = useState(false);

  const uploadFiles = async (files: File[]) => {
    setUploading(true);
    let successCount = 0;
    let errorCount = 0;

    await Promise.all(
      files.map(async (file) => {
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('name', file.name);
          if (currentFolderId) formData.append('folderId', currentFolderId);

          const response = await fetch('/api/documents/upload', { method: 'POST', body: formData });
          if (!response.ok) throw new Error('Upload failed');
          successCount++;
        } catch {
          errorCount++;
        }
      })
    );

    setUploading(false);

    if (successCount > 0) {
      notifications.show({
        title: 'Uploaded',
        message: `${successCount} file${successCount > 1 ? 's' : ''} uploaded successfully`,
        color: 'green',
      });
    }
    if (errorCount > 0) {
      notifications.show({
        title: 'Upload failed',
        message: `${errorCount} file${errorCount > 1 ? 's' : ''} failed to upload`,
        color: 'red',
      });
    }

    onUploadComplete?.();
  };

  return { uploading, uploadFiles };
}
