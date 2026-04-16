import { Routes, Route, Navigate } from 'react-router-dom';
import { FileListPage } from './pages/files/FileListPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<FileListPage />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
