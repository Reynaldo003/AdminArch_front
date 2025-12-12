// src/components/AdvancedFileExplorer.jsx
import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderPlus,
  Upload,
  List,
  Grid,
  ArrowLeft,
  ArrowRight,
  Home,
  Search,
  SortAsc,
  SortDesc,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  FileArchive,
  FileVideo2,
  FileAudio2,
  FileCode2,
  File,
  Info,
  Star,
  StarOff,
  Download,
  Trash2,
  Pencil,
  SlidersHorizontal,
  Terminal,
  Sparkles,
  LogOut,
} from "lucide-react";

import {
  getToken,
  fetchNodes,
  createFolder,
  deleteFolder,
  uploadToFolder,
  deleteFile,
  renameFile,
  renameFolder,
  downloadFile,
  fetchTrashNodes,
  MEDIA_BASE_URL,
  purgeFile,
  purgeFolder,
  restoreFile,
  restoreFolder,
} from "../lib/api";

// --------------------------------------------------
// util
// --------------------------------------------------
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// --------------------------------------------------
// UI mini-kit
// --------------------------------------------------
function Button({ className = "", children, variant = "secondary", ...props }) {
  const base =
    "inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring focus-visible:ring-sky-500/40 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary:
      "bg-sky-600 text-white shadow-sm hover:bg-sky-700 active:bg-sky-800",
    secondary:
      "bg-white/5 text-white/90 backdrop-blur border border-white/10 hover:bg-white/10",
    subtle:
      "bg-transparent text-white/80 hover:bg-white/10 border border-transparent",
    danger: "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800",
    ghost:
      "bg-transparent text-white/70 hover:bg-white/10 border border-transparent",
  };
  return (
    <button
      className={cn(base, variants[variant] ?? variants.secondary, className)}
      {...props}
    >
      {children}
    </button>
  );
}

function Input({ className = "", ...props }) {
  return (
    <input
      className={cn(
        "w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-sky-500/60",
        className,
      )}
      {...props}
    />
  );
}

function Badge({ children, className = "" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-white/70",
        className,
      )}
    >
      {children}
    </span>
  );
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function getFileIcon(ext) {
  const e = (ext || "").toLowerCase();
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(e))
    return ImageIcon;
  if (["xlsx", "xls", "csv"].includes(e)) return FileSpreadsheet;
  if (["zip", "rar", "7z"].includes(e)) return FileArchive;
  if (["mp4", "mov", "avi", "mkv"].includes(e)) return FileVideo2;
  if (["mp3", "wav", "ogg"].includes(e)) return FileAudio2;
  if (["js", "jsx", "ts", "tsx", "json", "py", "html", "css"].includes(e))
    return FileCode2;
  if (["pdf", "doc", "docx", "txt"].includes(e)) return FileText;
  return File;
}

function formatSize(size) {
  if (!size || size <= 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = size;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

function formatDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

// URL para vista previa usando MEDIA_URL del backend
function getPreviewURL(item) {
  if (!item?.path) return null;
  if (item.path.startsWith("http://") || item.path.startsWith("https://")) {
    return item.path;
  }
  const base =
    MEDIA_BASE_URL ||
    (typeof window !== "undefined" && window.__MEDIA_URL__) ||
    "/media/";
  if (base.endsWith("/")) return `${base}${item.path}`;
  return `${base}/${item.path}`;
}

// --------------------------------------------------
// Main component
// --------------------------------------------------

export default function AdvancedFileExplorer() {
  // navegación por carpetas con historial interno
  const [navState, setNavState] = useState({ history: [null], index: 0 });
  const currentFolderId = navState.history[navState.index];

  const [crumbs, setCrumbs] = useState([{ id: null, name: "root" }]);
  const [items, setItems] = useState([]); // {id,name,type:"dir"|"file",ext?,size?,mtime?,description?,path?,mime_type?}
  const [selected, setSelected] = useState([]);
  const [detail, setDetail] = useState(null);
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "list"
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState({ key: "name", dir: "asc" });
  const [sidebarView, setSidebarView] = useState("all"); // "all" | "favorites" | "trash"
  const [loading, setLoading] = useState(false);

  const [favorites, setFavorites] = useState(() => {
    try {
      const raw = localStorage.getItem("fileexplorer.favorites");
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });

  const isLogged = !!getToken();

  // persistir favoritos
  useEffect(() => {
    try {
      localStorage.setItem(
        "fileexplorer.favorites",
        JSON.stringify([...favorites]),
      );
    } catch {
      // ignore
    }
  }, [favorites]);

  // helpers navegación
  const canGoBack = navState.index > 0;
  const canGoForward = navState.index < navState.history.length - 1;

  const goToFolder = (folderId) => {
    setNavState((prev) => {
      const base = prev.history.slice(0, prev.index + 1);
      base.push(folderId ?? null);
      return { history: base, index: base.length - 1 };
    });
    setSidebarView("all"); // siempre que navegas, vuelves a modo normal
  };

  const goBack = () => {
    if (!canGoBack) return;
    setNavState((prev) => ({ ...prev, index: prev.index - 1 }));
  };

  const goForward = () => {
    if (!canGoForward) return;
    setNavState((prev) => ({ ...prev, index: prev.index + 1 }));
  };

  const goHome = () => {
    goToFolder(null);
  };

  // logout
  function handleLogout() {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore
    }
    window.location.assign("/login");
  }

  // cargar contenido de carpeta (modo normal)
  async function loadFolder(folderId = currentFolderId) {
    if (sidebarView === "trash") return;
    setLoading(true);
    try {
      const data = await fetchNodes(folderId || null);
      if (data.folder) {
        setCrumbs(
          data.folder.breadcrumb ?? [
            { id: data.folder.id, name: data.folder.name },
          ],
        );
      } else {
        setCrumbs([{ id: null, name: "root" }]);
      }

      const mapFolder = (f) => ({
        id: String(f.id),
        name: f.name,
        description: f.description || "",
        type: "dir",
        mtime: f.updated_at || f.created_at || null,
      });

      const mapFile = (f) => ({
        id: String(f.id),
        name: f.name,
        ext: (f.name || "").split(".").pop(),
        size: f.size || 0,
        type: "file",
        mtime: f.updated_at || f.created_at || null,
        path: f.path,
        mime_type: f.mime_type,
      });

      const folders = (data.folders || []).map(mapFolder);
      const files = (data.files || []).map(mapFile);

      setItems([...folders, ...files]);
      setSelected([]);
      setDetail(null);
    } catch (err) {
      console.error("Error loading nodes", err);
      if (err?.status === 401) {
        window.location.assign("/login");
      }
    } finally {
      setLoading(false);
    }
  }

  // cargar contenido de papelera
  async function loadTrash() {
    setLoading(true);
    try {
      const data = await fetchTrashNodes();
      setCrumbs([{ id: null, name: "Papelera" }]);

      const mapFolder = (f) => ({
        id: String(f.id),
        name: f.name,
        description: f.description || "",
        type: "dir",
        mtime: f.deleted_at || f.updated_at || f.created_at || null,
      });

      const mapFile = (f) => ({
        id: String(f.id),
        name: f.name,
        ext: (f.name || "").split(".").pop(),
        size: f.size || 0,
        type: "file",
        mtime: f.deleted_at || f.updated_at || f.created_at || null,
        path: f.path,
        mime_type: f.mime_type,
      });

      const folders = (data.folders || []).map(mapFolder);
      const files = (data.files || []).map(mapFile);
      setItems([...folders, ...files]);
      setSelected([]);
      setDetail(null);
    } catch (err) {
      console.error("Error loading trash", err);
      setItems([]);
      setSelected([]);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }

  // cargar cuando cambia carpeta
  useEffect(() => {
    if (sidebarView === "trash") return;
    loadFolder(navState.history[navState.index]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navState.index]);

  // cargar cuando cambias a papelera / otros modos
  useEffect(() => {
    if (sidebarView === "trash") {
      loadTrash();
    } else {
      loadFolder(currentFolderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sidebarView]);

  // selección
  function toggleSelect(id, additive) {
    setSelected((prev) => {
      if (!additive) {
        if (prev.length === 1 && prev[0] === id) return [];
        return [id];
      }
      const set = new Set(prev);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return [...set];
    });
  }

  // abrir item (doble click)
  function handleOpen(item) {
    if (sidebarView === "trash") {
      return;
    }
    if (item.type === "dir") {
      goToFolder(item.id);
    } else {
      downloadFile(item.id, item.name);
    }
  }

  // breadcrumb
  function handleCrumbClick(index) {
    const target = crumbs[index];
    if (sidebarView === "trash") return;
    goToFolder(target.id ?? null);
  }

  // crear carpeta (con descripción)
  async function handleNewFolder() {
    if (sidebarView === "trash") return;
    const name = window.prompt("Nombre de la carpeta");
    if (!name) return;
    const description =
      window.prompt("Descripción de la carpeta (opcional)") || "";
    try {
      await createFolder({
        name,
        code: name,
        parent: currentFolderId,
        description,
      });
      await loadFolder(currentFolderId);
    } catch (err) {
      console.error(err);
      window.alert("No se pudo crear la carpeta");
    }
  }

  // subir archivo(s)
  async function handleUpload(e) {
    if (sidebarView === "trash") return;
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      // AHORA sí: mandamos la lista completa (coincide con api.js)
      await uploadToFolder(currentFolderId, files);
      await loadFolder(currentFolderId);
    } catch (err) {
      console.error(err);
      window.alert("No se pudo subir el archivo");
    } finally {
      e.target.value = "";
    }
  }

  // borrar (soft delete)
  async function handleDelete(targetId = null) {
    let toDelete = [];

    if (targetId) {
      const it = items.find((x) => x.id === targetId) || detail;
      if (it) toDelete = [it];
    } else if (selected.length > 0) {
      toDelete = items.filter((x) => selected.includes(x.id));
    } else if (detail) {
      toDelete = [detail];
    }

    if (!toDelete.length) return;

    // ----- BORRADO PERMANENTE DESDE PAPELERA -----
    if (sidebarView === "trash") {
      if (
        !window.confirm(
          `Vas a borrar PERMANENTEMENTE ${toDelete.length} elemento(s). ` +
          "Esta acción no se puede deshacer. ¿Continuar?"
        )
      ) {
        return;
      }

      try {
        for (const it of toDelete) {
          if (it.type === "dir") await purgeFolder(it.id);
          else await purgeFile(it.id);
        }
        await loadTrash();
      } catch (err) {
        console.error(err);
        window.alert("No se pudieron borrar algunos elementos de forma permanente");
      }
      return;
    }

    // ----- BORRADO LÓGICO (ENVIAR A PAPELERA) -----
    if (
      !window.confirm(
        `¿Seguro que quieres enviar a la papelera ${toDelete.length} elemento(s)?`
      )
    ) {
      return;
    }

    try {
      for (const it of toDelete) {
        if (it.type === "dir") await deleteFolder(it.id);
        else await deleteFile(it.id);
      }
      await loadFolder(currentFolderId);
    } catch (err) {
      console.error(err);
      window.alert("No se pudieron eliminar algunos elementos");
    }
  }

  async function handleRestore(targetId = null) {
    if (sidebarView !== "trash") return;

    let toRestore = [];

    if (targetId) {
      const it = items.find((x) => x.id === targetId) || detail;
      if (it) toRestore = [it];
    } else if (selected.length > 0) {
      toRestore = items.filter((x) => selected.includes(x.id));
    } else if (detail) {
      toRestore = [detail];
    }

    if (!toRestore.length) return;

    if (
      !window.confirm(
        `¿Restaurar ${toRestore.length} elemento(s) a su ubicación original?`
      )
    ) {
      return;
    }

    try {
      for (const it of toRestore) {
        if (it.type === "dir") await restoreFolder(it.id);
        else await restoreFile(it.id);
      }
      await loadTrash();
    } catch (err) {
      console.error(err);
      window.alert("No se pudieron restaurar algunos elementos");
    }
  }

  // renombrar
  async function handleRename(targetId = null) {
    if (sidebarView === "trash") return;

    let it = null;

    if (targetId) {
      it = items.find((x) => x.id === targetId) || detail;
    } else if (selected.length > 0) {
      it = items.find((x) => selected.includes(x.id));
    } else if (detail) {
      it = detail;
    }

    if (!it) return;

    const nn = window.prompt("Nuevo nombre", it.name);
    if (!nn || nn === it.name) return;

    try {
      if (it.type === "dir") await renameFolder(it.id, { name: nn });
      else await renameFile(it.id, { name: nn });
      if (sidebarView === "trash") await loadTrash();
      else await loadFolder(currentFolderId);
    } catch (err) {
      console.error(err);
      window.alert("No se pudo renombrar");
    }
  }

  // descargar varios
  async function handleDownloadSelected() {
    if (sidebarView === "trash") {
      window.alert("Descarga desde la papelera no implementada todavía.");
      return;
    }
    const toDownload =
      selected.length > 0 ? selected : detail ? [detail.id] : [];
    if (!toDownload.length) return;
    const list = items.filter((it) => toDownload.includes(it.id));
    for (const it of list) {
      if (it.type === "file") {
        await downloadFile(it.id, it.name);
      }
    }
  }

  // datos filtrados
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let data = items.filter((it) =>
      it.name.toLowerCase().includes(q || ""),
    );

    if (sidebarView === "favorites") {
      data = data.filter((it) => favorites.has(it.id));
    }

    data = data.sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      const dir = sortBy.dir === "asc" ? 1 : -1;
      if (sortBy.key === "name") return a.name.localeCompare(b.name) * dir;
      if (sortBy.key === "size")
        return ((a.size || 0) - (b.size || 0)) * dir;
      if (sortBy.key === "mtime")
        return ((a.mtime || 0) - (b.mtime || 0)) * dir;
      return 0;
    });

    return data;
  }, [items, query, sortBy, sidebarView, favorites]);

  if (!isLogged) {
    return (
      <section className="min-h-[60vh] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white flex items-center justify-center">
        <div className="max-w-md text-center space-y-4 px-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs text-white/70 mb-3">
            <Terminal className="h-3 w-3" />
            <span>Administrador de archivos</span>
          </div>
          <h1 className="text-2xl font-semibold">
            Inicia sesión para ver tus archivos
          </h1>
          <p className="text-white/60 text-sm">
            Este módulo requiere autenticación. Te redirigiremos al login.
          </p>
          <Button
            variant="primary"
            onClick={() => window.location.assign("/login")}
          >
            Ir al login
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <div className="mx-auto max-w-6xl px-4 py-4 lg:py-6">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-2xl bg-white/5 px-2 py-1 border border-white/10">
              <Button
                variant="subtle"
                className="!rounded-xl p-1.5"
                onClick={goBack}
                disabled={!canGoBack}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="subtle"
                className="!rounded-xl p-1.5"
                onClick={goForward}
                disabled={!canGoForward}
              >
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="subtle"
                className="!rounded-xl p-1.5"
                onClick={goHome}
              >
                <Home className="h-4 w-4" />
              </Button>
            </div>
            <div className="ml-2 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-400" />
              <div className="text-sm">
                <div className="font-semibold">Administrador de archivos</div>
                <div className="text-xs text-white/50">
                  Navega, organiza y descarga tus archivos
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={viewMode === "grid" ? "primary" : "secondary"}
              className="!rounded-xl"
              onClick={() =>
                setViewMode((prev) => (prev === "grid" ? "list" : "grid"))
              }
            >
              {viewMode === "grid" ? (
                <>
                  <List className="h-4 w-4" />
                  <span className="hidden sm:inline">Vista lista</span>
                </>
              ) : (
                <>
                  <Grid className="h-4 w-4" />
                  <span className="hidden sm:inline">Vista grid</span>
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              className="!rounded-xl"
              onClick={() =>
                sidebarView === "trash"
                  ? loadTrash()
                  : loadFolder(currentFolderId)
              }
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              variant="danger"
              className="!rounded-xl"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </Button>
          </div>
        </div>

        {/* Contenido principal */}
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Sidebar */}
          <aside className="w-full lg:w-56 lg:flex-none space-y-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/60">
                  Accesos rápidos
                </span>
                <SlidersHorizontal className="h-3.5 w-3.5 text-white/40" />
              </div>
              <ul className="space-y-1">
                {[
                  { key: "all", label: "Recientes" },
                  { key: "favorites", label: "Favoritos" },
                  { key: "trash", label: "Papelera" },
                ].map((item) => (
                  <li key={item.key}>
                    <button
                      className={cn(
                        "w-full rounded-xl px-2 py-1.5 text-left text-sm transition",
                        sidebarView === item.key
                          ? "bg-white/15 text-white"
                          : "text-white/70 hover:bg-white/10 hover:text-white",
                      )}
                      onClick={() => setSidebarView(item.key)}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2">
              <span className="text-xs font-semibold text-white/60">
                Nueva carpeta / subir
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="flex-1 !rounded-xl"
                  onClick={handleNewFolder}
                >
                  <FolderPlus className="h-4 w-4" />
                  <span className="text-xs">Carpeta</span>
                </Button>
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400/60 bg-sky-950/40 px-2 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-900/60">
                  <Upload className="h-4 w-4" />
                  Subir
                  <input
                    type="file"
                    className="hidden"
                    multiple
                    onChange={handleUpload}
                  />
                </label>
              </div>
            </div>
          </aside>

          {/* Explorador + panel de detalles */}
          <div className="flex-1 flex flex-col gap-3">
            {/* Barra superior: breadcrumb + búsqueda + orden */}
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 space-y-2">
              {/* Breadcrumb */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                {crumbs.map((c, i) => (
                  <React.Fragment key={c.id ?? "root"}>
                    {i > 0 && (
                      <span className="text-white/30" aria-hidden="true">
                        /
                      </span>
                    )}
                    <button
                      onClick={() => handleCrumbClick(i)}
                      className={cn(
                        "rounded-lg px-1.5 py-0.5 transition",
                        i === crumbs.length - 1
                          ? "bg-white/10 text-white"
                          : "hover:bg-white/10 hover:text-white",
                      )}
                    >
                      {c.name || "root"}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {/* Search + sort */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2 top-1.5 h-4 w-4 text-white/40" />
                  <Input
                    placeholder="Buscar archivos o carpetas..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="pl-7 pr-3 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    className="!rounded-xl px-2 py-1 text-xs"
                    onClick={() =>
                      setSortBy((s) => ({
                        ...s,
                        key: s.key === "name" ? "mtime" : "name",
                      }))
                    }
                  >
                    <Info className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {sortBy.key === "name" ? "Nombre" : "Modificado"}
                    </span>
                  </Button>
                  <Button
                    variant="ghost"
                    className="!rounded-xl px-2 py-1"
                    onClick={() =>
                      setSortBy((s) => ({
                        ...s,
                        dir: s.dir === "asc" ? "desc" : "asc",
                      }))
                    }
                  >
                    {sortBy.dir === "asc" ? (
                      <SortAsc className="h-4 w-4" />
                    ) : (
                      <SortDesc className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Lista principal + panel detalle */}
            <div className="flex flex-col gap-3 lg:flex-row">
              {/* Lista */}
              <div className="flex-1 rounded-2xl border border-white/10 bg-white/5 p-2 max-h-[520px] overflow-auto">
                {loading ? (
                  <div className="h-40 grid place-items-center text-sm text-white/50">
                    Cargando...
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="h-40 grid place-items-center text-sm text-white/50">
                    {sidebarView === "trash"
                      ? "La papelera está vacía (por ahora)."
                      : "No hay elementos para mostrar."}
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {filtered.map((item) => {
                      const isSelected = selected.includes(item.id);
                      const Icon =
                        item.type === "dir"
                          ? FolderPlus
                          : getFileIcon(item.ext);

                      return (
                        <motion.div
                          key={`${item.type}-${item.id}`}
                          layout
                          className={cn(
                            "group relative cursor-pointer rounded-2xl border border-white/10 bg-slate-950/40 p-2 text-xs transition",
                            isSelected
                              ? "ring-2 ring-sky-400/70 border-sky-500/60 bg-sky-950/60"
                              : "hover:border-sky-400/60 hover:bg-slate-900/80",
                          )}
                          onDoubleClick={() => handleOpen(item)}
                          onClick={(e) => {
                            toggleSelect(
                              item.id,
                              e.ctrlKey || e.metaKey || e.shiftKey,
                            );
                            setDetail(item);
                          }}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div className="flex items-center gap-1.5">
                              <div className="rounded-xl bg-white/10 p-1.5">
                                <Icon className="h-4 w-4 text-sky-300" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="truncate font-medium text-[11px]">
                                  {item.name}
                                </div>
                                <div className="text-[10px] text-white/40">
                                  {item.type === "dir"
                                    ? "Carpeta"
                                    : formatSize(item.size)}
                                </div>
                              </div>
                            </div>
                            <button
                              className="opacity-0 transition group-hover:opacity-100"
                              title={
                                favorites.has(item.id)
                                  ? "Quitar de favoritos"
                                  : "Agregar a favoritos"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setFavorites((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(item.id)) next.delete(item.id);
                                  else next.add(item.id);
                                  return next;
                                });
                              }}
                            >
                              {favorites.has(item.id) ? (
                                <Star className="h-4 w-4 text-yellow-400" />
                              ) : (
                                <StarOff className="h-4 w-4 text-white/40" />
                              )}
                            </button>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-white/40">
                            <span>{formatDate(item.mtime)}</span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {filtered.map((item) => {
                      const isSelected = selected.includes(item.id);
                      const Icon =
                        item.type === "dir"
                          ? FolderPlus
                          : getFileIcon(item.ext);

                      return (
                        <div
                          key={`${item.type}-${item.id}`}
                          className={cn(
                            "group flex cursor-pointer items-center gap-2 px-2 py-1.5 text-xs transition",
                            isSelected
                              ? "bg-sky-950/70"
                              : "hover:bg-slate-900/70",
                          )}
                          onDoubleClick={() => handleOpen(item)}
                          onClick={(e) => {
                            toggleSelect(
                              item.id,
                              e.ctrlKey || e.metaKey || e.shiftKey,
                            );
                            setDetail(item);
                          }}
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="rounded-xl bg-white/10 p-1.5">
                              <Icon className="h-4 w-4 text-sky-300" />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[11px]">
                                {item.name}
                              </div>
                              <div className="text-[10px] text-white/40">
                                {item.type === "dir"
                                  ? "Carpeta"
                                  : formatSize(item.size)}
                              </div>
                            </div>
                          </div>
                          <div className="hidden sm:block w-28 text-[10px] text-white/40">
                            {formatDate(item.mtime)}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              className="opacity-0 transition group-hover:opacity-100"
                              title={
                                favorites.has(item.id)
                                  ? "Quitar de favoritos"
                                  : "Agregar a favoritos"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setFavorites((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(item.id)) next.delete(item.id);
                                  else next.add(item.id);
                                  return next;
                                });
                              }}
                            >
                              {favorites.has(item.id) ? (
                                <Star className="h-4 w-4 text-yellow-400" />
                              ) : (
                                <StarOff className="h-4 w-4 text-white/40" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* dock / acciones masivas */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      className="!rounded-xl text-xs"
                      onClick={handleDownloadSelected}
                    >
                      <Download className="h-4 w-4" />
                      Descargar
                    </Button>
                    {sidebarView === "trash" && (
                      <Button
                        variant="secondary"
                        className="!rounded-xl text-xs"
                        onClick={() => handleRestore()}
                      >
                        Restaurar
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      className="!rounded-xl text-xs"
                      onClick={() => handleDelete()}
                    >
                      <Trash2 className="h-4 w-4" />
                      {sidebarView === "trash" ? "Borrar" : "Enviar a papelera"}
                    </Button>
                    <Button
                      variant="subtle"
                      className="!rounded-xl text-xs"
                      onClick={() => handleRename()}
                    >
                      <Pencil className="h-4 w-4" />
                      Renombrar
                    </Button>
                  </div>
                  <div className="text-[11px] text-white/50">
                    {selected.length > 0
                      ? `${selected.length} elemento(s) seleccionado(s)`
                      : `${filtered.length} elemento(s)`}
                  </div>
                </div>
              </div>

              {/* Panel de detalles */}
              <div className="w-full lg:w-72 lg:flex-none">
                <AnimatePresence initial={false}>
                  {detail ? (
                    <motion.div
                      key={detail.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 24,
                      }}
                      className="rounded-2xl border border-white/10 bg白/5 p-3 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="rounded-xl bg-white/10 p-1.5">
                            {detail.type === "dir" ? (
                              <FolderPlus className="h-4 w-4 text-sky-300" />
                            ) : (
                              React.createElement(
                                getFileIcon(detail.ext),
                                {
                                  className: "h-4 w-4 text-sky-300",
                                },
                              )
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              {detail.name}
                            </div>
                            <div className="text-[11px] text-white/50">
                              {detail.type === "dir"
                                ? "Carpeta"
                                : formatSize(detail.size)}
                            </div>
                          </div>
                        </div>
                        <Badge>
                          <Info className="h-3.5 w-3.5 mr-1" />
                          Detalles
                        </Badge>
                      </div>

                      {/* miniatura / preview */}
                      <PreviewBox item={detail} />

                      <dl className="grid grid-cols-3 gap-x-2 gap-y-1 text-[11px]">
                        <dt className="col-span-1 text-white/40">Tipo</dt>
                        <dd className="col-span-2 text-white/80">
                          {detail.type === "dir"
                            ? "Carpeta"
                            : detail.ext || "Archivo"}
                        </dd>

                        <dt className="col-span-1 text-white/40">Tamaño</dt>
                        <dd className="col-span-2 text-white/80">
                          {detail.type === "dir"
                            ? "—"
                            : formatSize(detail.size)}
                        </dd>

                        <dt className="col-span-1 text-white/40">
                          Modificado
                        </dt>
                        <dd className="col-span-2 text-white/80">
                          {formatDate(detail.mtime)}
                        </dd>

                        <dt className="col-span-1 text-white/40">
                          Descripción
                        </dt>
                        <dd className="col-span-2 text-white/80">
                          {detail.description || "—"}
                        </dd>
                      </dl>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {detail.type === "file" && sidebarView !== "trash" && (
                          <Button
                            variant="primary"
                            className="!rounded-xl text-xs"
                            onClick={() =>
                              downloadFile(detail.id, detail.name)
                            }
                          >
                            <Download className="h-4 w-4" />
                            Descargar
                          </Button>
                        )}
                        {sidebarView === "trash" && (
                          <Button
                            variant="secondary"
                            className="!rounded-xl text-xs"
                            onClick={() => handleRestore(detail.id)}
                          >
                            Restaurar
                          </Button>
                        )}
                        <Button
                          variant="danger"
                          className="!rounded-xl text-xs"
                          onClick={() => handleDelete(detail.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          {sidebarView === "trash"
                            ? "Borrar"
                            : "Enviar a papelera"}
                        </Button>
                        <Button
                          variant="subtle"
                          className="!rounded-xl text-xs"
                          onClick={() => handleRename(detail.id)}
                        >
                          <Pencil className="h-4 w-4" />
                          Renombrar
                        </Button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="rounded-2xl border border-dashed border-white/15 bg-white/5 p-4 text-xs text-white/50 grid place-items-center h-full"
                    >
                      <div className="text-center space-y-1.5">
                        <Terminal className="mx-auto h-5 w-5 text-white/40" />
                        <p className="font-medium text-white/70">
                          Selecciona un archivo o carpeta
                        </p>
                        <p>
                          Un clic muestra detalles y miniatura. <br />
                          Doble clic abre la carpeta o descarga el archivo.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// --------------------------------------------------
// Preview box
// --------------------------------------------------
function PreviewBox({ item }) {
  if (item.type !== "file") {
    return (
      <div className="grid h-28 place-items-center rounded-xl bg-slate-950/60 text-[11px] text-white/60">
        Vista previa no disponible para carpetas.
      </div>
    );
  }

  const ext = (item.ext || "").toLowerCase();
  const url = getPreviewURL(item);

  if (!url) {
    return (
      <div className="grid h-28 place-items-center rounded-xl bg-slate-950/60 text-[11px] text-white/60">
        No se pudo generar la vista previa.
      </div>
    );
  }

  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) {
    return (
      <div className="grid place-items-center rounded-xl bg-black/60 overflow-hidden">
        <img
          src={url}
          alt={item.name}
          className="max-h-64 w-full object-contain"
        />
      </div>
    );
  }

  if (ext === "pdf") {
    return (
      <div className="h-64 rounded-xl overflow-hidden bg-black/70">
        <object data={url} type="application/pdf" className="h-full w-full">
          <div className="grid h-full place-items-center text-[11px] text-white/60">
            Vista previa PDF no disponible
          </div>
        </object>
      </div>
    );
  }

  return (
    <div className="grid h-28 place-items-center rounded-xl bg-slate-950/60 text-[11px] text-white/60">
      No hay vista previa para este tipo. Usa “Descargar”.
    </div>
  );
}
