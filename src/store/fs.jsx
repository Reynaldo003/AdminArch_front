import { createContext, useContext, useMemo, useState } from "react";
import {
  fetchNodes,
  createFolder,
  deleteFolder,
  uploadToFolder,
} from "../lib/api";

const FSCtx = createContext(null);

export function FSProvider({ children }) {
  const [currentFolder, setCurrentFolder] = useState(null); // objeto folder o null (raíz)
  const [folders, setFolders] = useState([]);               // hijos (carpetas)
  const [files, setFiles] = useState([]);                   // hijos (archivos)
  const [loading, setLoading] = useState(false);

  async function load(folderId = null) {
    setLoading(true);
    try {
      const data = await fetchNodes(folderId);
      setCurrentFolder(data.folder);
      setFolders(data.folders);
      setFiles(data.files);
    } finally {
      setLoading(false);
    }
  }

  async function addFolder(payload) {
    // payload: {code, name, parent} (parent puede ser null)
    await createFolder(payload);
    await load(payload.parent || null);
  }

  async function removeFolder(id, parentId) {
    await deleteFolder(id);
    await load(parentId || null);
  }

  async function upload(filesList, folderId) {
    await uploadToFolder(filesList, folderId);
    await load(folderId || null);
  }

  const value = useMemo(
    () => ({
      currentFolder,
      folders,
      files,
      loading,
      load,
      addFolder,
      removeFolder,
      upload,
    }),
    [currentFolder, folders, files, loading]
  );

  return <FSCtx.Provider value={value}>{children}</FSCtx.Provider>;
}

export function useFS() {
  const ctx = useContext(FSCtx);
  if (!ctx) throw new Error("useFS debe usarse dentro de <FSProvider/>");
  return ctx;
}
