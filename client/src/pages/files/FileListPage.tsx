import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Group, Stack, Center, Loader, Table, ActionIcon, Text, Breadcrumbs, Anchor, Tooltip,
} from '@mantine/core';
import { IconFolder, IconArrowLeft, IconSettings } from '@tabler/icons-react';
import { Folder } from '../../types/Folder';
import { Document } from '../../types/Document';
import { FolderTableRow } from './FolderTableRow';
import { FileTableRow } from './FileTableRow';
import { FileDragUploader } from './FileDragUploader';
import { CreateFolderButton } from './CreateFolderButton';
import { UploadFileButton } from './UploadFileButton';
import { CreateDocumentButton } from './CreateDocumentButton';
import { FileViewerDrawer } from './FileViewerDrawer';
import { SettingsModal } from './SettingsModal';
import { useFolderContents } from './useFolderContents';
import { useFileUpload } from './useFileUpload';
import styles from './FileListPage.module.css';

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString();
}

export function FileListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentFolder,
    contents,
    breadcrumbs,
    loading,
    fetchContents,
    loadFolder,
    setCurrentFolder,
    setBreadcrumbs,
  } = useFolderContents();

  const [viewingDocument, setViewingDocument] = useState<Document | null>(null);
  const [settingsOpened, setSettingsOpened] = useState(false);

  const { uploadFiles } = useFileUpload({
    currentFolderId: currentFolder?.id,
    onUploadComplete: fetchContents,
  });

  useEffect(() => {
    const folderId = searchParams.get('folder');
    if (folderId) {
      loadFolder(folderId);
    } else {
      setCurrentFolder(null);
      setBreadcrumbs([]);
      fetchContents(null);
    }
  }, [searchParams]);

  const navigateToFolder = (folder: Folder) => {
    setSearchParams({ folder: folder.id });
  };

  const navigateToRoot = () => {
    setSearchParams({});
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        {/* Toolbar */}
        <Group justify="space-between" align="center">
          <Text fw={600} size="lg">Reading Library</Text>
          <Group gap="xs">
            <CreateFolderButton currentFolderId={currentFolder?.id} onFolderCreated={fetchContents} />
            <CreateDocumentButton currentFolderId={currentFolder?.id} onDocumentCreated={fetchContents} />
            <UploadFileButton currentFolderId={currentFolder?.id} onUploadComplete={fetchContents} />
            <Tooltip label="Settings">
              <ActionIcon variant="subtle" color="gray" onClick={() => setSettingsOpened(true)}>
                <IconSettings size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>

        {/* Breadcrumbs */}
        <div className={styles.breadcrumbsWrapper}>
          <Group gap="xs">
            {currentFolder && (
              <ActionIcon variant="subtle" size="sm" onClick={navigateToRoot}>
                <IconArrowLeft size={16} />
              </ActionIcon>
            )}
            <Breadcrumbs>
              <Anchor onClick={navigateToRoot} style={{ cursor: 'pointer' }}>
                <Text size="sm">Library</Text>
              </Anchor>
              {breadcrumbs.map((folder) => (
                <Anchor key={folder.id} onClick={() => navigateToFolder(folder)} style={{ cursor: 'pointer' }}>
                  <Text size="sm">{folder.name}</Text>
                </Anchor>
              ))}
            </Breadcrumbs>
          </Group>
        </div>
      </div>

      {/* File table */}
      <div className={styles.tableWrapper}>
        {loading ? (
          <Group justify="center" p="xl">
            <Loader size="lg" />
          </Group>
        ) : contents.folders.length === 0 && contents.documents.length === 0 ? (
          <Center h={200}>
            <Stack align="center" gap="xs">
              <IconFolder size={48} stroke={1.5} color="gray" />
              <Text c="dimmed">This folder is empty</Text>
              <Text c="dimmed" size="sm">Upload files or create a new document to get started</Text>
            </Stack>
          </Center>
        ) : (
          <Table highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>Size</Table.Th>
                <Table.Th>Modified</Table.Th>
                <Table.Th></Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {contents.folders.map((folder) => (
                <FolderTableRow
                  key={folder.id}
                  folder={folder}
                  onNavigate={navigateToFolder}
                  onDeleted={fetchContents}
                  onMoved={fetchContents}
                  formatDate={formatDate}
                />
              ))}
              {contents.documents.map((doc) => (
                <FileTableRow
                  key={doc.id}
                  document={doc}
                  onOpen={setViewingDocument}
                  onDeleted={fetchContents}
                  onMoved={fetchContents}
                  formatFileSize={formatFileSize}
                  formatDate={formatDate}
                />
              ))}
            </Table.Tbody>
          </Table>
        )}
      </div>

      <SettingsModal opened={settingsOpened} onClose={() => setSettingsOpened(false)} />

      <FileDragUploader
        onFilesDropped={uploadFiles}
        currentFolderName={currentFolder?.name}
      />

      <FileViewerDrawer
        document={viewingDocument}
        onClose={() => setViewingDocument(null)}
        onUpdated={fetchContents}
      />
    </div>
  );
}
