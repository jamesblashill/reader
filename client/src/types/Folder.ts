import { Document } from './Document';

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  children?: Folder[];
  documents?: Document[];
  createdAt: string;
  updatedAt: string;
}
