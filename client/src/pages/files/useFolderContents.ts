import { useState } from 'react';
import { Folder } from '../../types/Folder';
import { Document } from '../../types/Document';
import { apiFetch } from '../../api';
import { notifications } from '@mantine/notifications';

interface FolderContents {
  folders: Folder[];
  documents: Document[];
}

interface UseFolderContentsReturn {
  currentFolder: Folder | null;
  contents: FolderContents;
  breadcrumbs: Folder[];
  loading: boolean;
  fetchContents: (folder?: Folder | null) => Promise<void>;
  loadFolder: (folderId: string) => Promise<void>;
  setCurrentFolder: (folder: Folder | null) => void;
  setBreadcrumbs: (breadcrumbs: Folder[]) => void;
}

export function useFolderContents(): UseFolderContentsReturn {
  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [contents, setContents] = useState<FolderContents>({ folders: [], documents: [] });
  const [loading, setLoading] = useState(true);
  const [breadcrumbs, setBreadcrumbs] = useState<Folder[]>([]);

  const fetchContents = async (folder?: Folder | null) => {
    setLoading(true);
    const targetFolder = folder !== undefined ? folder : currentFolder;

    try {
      if (!targetFolder) {
        const response = await apiFetch('/api/folders/root/contents');
        if (!response.ok) throw new Error('Failed to fetch contents');
        const data = await response.json();
        setContents({
          folders: (data.folders || []).sort((a: Folder, b: Folder) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          ),
          documents: (data.documents || []).sort((a: Document, b: Document) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          ),
        });
      } else {
        const response = await apiFetch(`/api/folders/${targetFolder.id}`);
        if (!response.ok) throw new Error('Failed to fetch folder');
        const data: Folder = await response.json();
        setContents({
          folders: (data.children || []).sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          ),
          documents: (data.documents || []).sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          ),
        });
      }
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to load contents',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  const loadFolder = async (folderId: string) => {
    setLoading(true);
    try {
      const response = await apiFetch(`/api/folders/${folderId}`);
      if (!response.ok) throw new Error('Failed to fetch folder');
      const folder: Folder = await response.json();

      setCurrentFolder(folder);

      // Build breadcrumbs by walking up the parent chain
      const crumbs: Folder[] = [folder];
      let current = folder;
      while (current.parentId) {
        const parentResponse = await apiFetch(`/api/folders/${current.parentId}`);
        const parent: Folder = await parentResponse.json();
        crumbs.unshift(parent);
        current = parent;
      }
      setBreadcrumbs(crumbs);

      setContents({
        folders: (folder.children || []).sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        ),
        documents: (folder.documents || []).sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        ),
      });
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to load folder',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    currentFolder,
    contents,
    breadcrumbs,
    loading,
    fetchContents,
    loadFolder,
    setCurrentFolder,
    setBreadcrumbs,
  };
}
