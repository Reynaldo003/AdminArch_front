// src/components/AdvancedFileExplorer.jsx
import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderPlus, Upload, List, Grid, ArrowLeft, ArrowRight, Home, Search,
  SortAsc, SortDesc, RefreshCw, FileText, Image as ImageIcon, FileSpreadsheet,
  FileArchive, FileVideo2, FileAudio2, FileCode2, File, Info, Star, StarOff,
  Download, Trash2, Pencil, SlidersHorizontal, Terminal, Sparkles
} from "lucide-react";

import {
  getToken, fetchNodes, createFolder, deleteFolder,
  uploadToFolder, deleteFile, renameFile, renameFolder,
  downloadURL, downloadFile
} from "../lib/api";

function Button({ className = "", children, variant = "secondary", ...props }) {
  const base =
    "inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium shadow-sm transition active:scale-[.98] focus:outline-none focus:ring focus:ring-indigo-500/30";
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700",
    secondary: "bg-white/5 text-white/90 backdrop-blur-sm border border-white/10 hover:bg-white/10",
    subtle: "bg-transparent text-white/80 hover:bg-white/10 border border-transparent",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props}>{children}</button>;
}
const Badge = ({children,className=""}) => <span className={`rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-white/80 ${className}`}>{children}</span>;
const Kbd = ({children}) => <kbd className="rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-white/70">{children}</kbd>;

const iconFor = (item) => {
  if (item.type === "dir") return <FolderPlus className="h-5 w-5" />;
  const ext = item.ext?.toLowerCase();
  if (["png","jpg","jpeg","webp","gif","svg"].includes(ext)) return <ImageIcon className="h-5 w-5" />;
  if (["pdf"].includes(ext)) return <FileText className="h-5 w-5" />;
  if (["xlsx","xls","csv"].includes(ext)) return <FileSpreadsheet className="h-5 w-5" />;
  if (["zip","rar","7z"].includes(ext)) return <FileArchive className="h-5 w-5" />;
  if (["mp4","mov","avi","mkv"].includes(ext)) return <FileVideo2 className="h-5 w-5" />;
  if (["mp3","wav","flac"].includes(ext)) return <FileAudio2 className="h-5 w-5" />;
  if (["js","jsx","ts","tsx","py","json"].includes(ext)) return <FileCode2 className="h-5 w-5" />;
  return <File className="h-5 w-5" />;
};
const formatBytes = (b) => (b==null||b===0)?"—":(()=>{const k=1024,s=["B","KB","MB","GB","TB"];const i=Math.floor(Math.log(b)/Math.log(k));return `${(b/Math.pow(k,i)).toFixed(i===0?0:1)} ${s[i]}`;})();

export default function AdvancedFileExplorer() {
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [crumbs, setCrumbs] = useState([{ id: null, name: "root" }]);
  const [items, setItems] = useState([]);
  const [view, setView] = useState("grid");
  const [selected, setSelected] = useState([]);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState({ key: "name", dir: "asc" });
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [favorites, setFavorites] = useState(() => new Set());
  const isLogged = !!getToken();

  async function refresh(folderId = currentFolderId) {
    setLoading(true);
    try {
      const data = await fetchNodes(folderId);
      if (data.folder) setCrumbs(data.folder.breadcrumb ?? [{ id: data.folder.id, name: data.folder.name }]);
      else setCrumbs([{ id: null, name: "root" }]);
      const mapFolder = (f) => ({ id: String(f.id), name: f.name, type: "dir", mtime: f.updated_at || Date.now() });
      const mapFile = (f) => ({ id: String(f.id), name: f.name, type: "file", ext: f.name.split(".").pop(), size: f.size || 0, mtime: f.updated_at || Date.now() });
      setItems([...(data.folders||[]).map(mapFolder), ...(data.files||[]).map(mapFile)]);
      setSelected([]);
      setDetail(null);
    } catch (err) {
      console.error(err);
      if (err.status === 401) window.location.assign("/login");
    } finally { setLoading(false); }
  }

  useEffect(()=>{ refresh(null); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let data = items.filter((it)=>it.name.toLowerCase().includes(q));
    data = data.sort((a,b)=>{
      if (a.type!==b.type) return a.type==="dir" ? -1 : 1;
      const dir = sortBy.dir==="asc"?1:-1;
      if (sortBy.key==="name") return a.name.localeCompare(b.name)*dir;
      if (sortBy.key==="size") return ((a.size||0)-(b.size||0))*dir;
      if (sortBy.key==="mtime") return ((a.mtime||0)-(b.mtime||0))*dir;
      return 0;
    });
    return data;
  },[items,query,sortBy]);

  const toggleSelect = (id, multi=false) => setSelected((cur)=> multi ? (cur.includes(id)?cur.filter(x=>x!==id):[...cur,id]) : (cur.includes(id)?cur.filter(x=>x!==id):[id]));

  const handleOpen = (item) => {
    if (item.type==="dir") {
      setCurrentFolderId(item.id);
      refresh(item.id);
    } else {
      setDetail(item);
    }
  };

  const goCrumb = (i) => {
    const t = crumbs[i];
    setCurrentFolderId(t.id ?? null);
    refresh(t.id ?? null);
  };

  // --- Actions ---
  async function handleNewFolder() {
    const name = prompt("Nombre de la carpeta");
    if (!name) return;
    await createFolder({ name, code: name, parent: currentFolderId });
    await refresh();
  }
  async function handleUpload(files) {
    if (!files?.length) return;
    await uploadToFolder(currentFolderId, files);
    await refresh();
  }
  async function handleDelete() {
    const toDelete = items.filter((x)=>selected.includes(x.id));
    for (const it of toDelete) {
      if (it.type==="dir") await deleteFolder(it.id); else await deleteFile(it.id);
    }
    await refresh();
  }
   async function handleRename() {
    const it = items.find((x)=>selected.includes(x.id)) || detail;
    if (!it) return;
    const nn = prompt("Nuevo nombre", it.name);
    if (!nn || nn===it.name) return;
   try {
     if (it.type==="dir") await renameFolder(it.id, { name: nn });
     else await renameFile(it.id, { name: nn });
   } catch (e) {
     alert(`No se pudo renombrar: ${e.message}`);
   }
    await refresh();
  }

  async function handleDownloadSelected() {
    const to = items.filter((x)=>selected.includes(x.id) && x.type==="file");
    for (const f of to) {
     try {
       await downloadFile(f.id, f.name);
     } catch (e) {
       alert(`No se pudo descargar "${f.name}": ${e.message}`);
     }
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-[#0B1020] via-[#0D1328] to-[#11192E] text-white">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-fuchsia-500/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/30 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3">
          <Button variant="subtle" className="!rounded-xl" onClick={()=>window.history.back()}><ArrowLeft className="h-4 w-4"/></Button>
          <Button variant="subtle" className="!rounded-xl" onClick={()=>window.history.forward()}><ArrowRight className="h-4 w-4"/></Button>
          <Button className="!rounded-xl" onClick={()=>refresh(null)}><Home className="h-4 w-4"/></Button>

          <nav className="ml-2 flex flex-1 items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/5 px-2 py-1">
            {crumbs.map((c,i)=>(
              <div key={(c.id??"root")+i} className="flex items-center">
                {i>0 && <span className="mx-1 text-white/30">/</span>}
                <button onClick={()=>goCrumb(i)} className="truncate max-w-[12rem] rounded-lg px-1.5 py-1 text-sm text-white/80 hover:bg-white/10 hover:text-white" title={c.name||"root"}>
                  {c.name||"root"}
                </button>
              </div>
            ))}
          </nav>

          <div className="ml-2 hidden min-w-[260px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 md:flex">
            <Search className="h-4 w-4 text-white/50" />
            <input id="search-input" className="w-full bg-transparent text-sm placeholder-white/40 outline-none" placeholder="Buscar..." value={query} onChange={(e)=>setQuery(e.target.value)} />
          </div>

          {/* Actions */}
          <div className="ml-2 flex items-center gap-2">
            <Button onClick={()=>setView(v=>v==="grid"?"list":"grid")} className="!rounded-xl">{view==="grid"?<List className="h-4 w-4"/>:<Grid className="h-4 w-4"/>}</Button>
            <Button onClick={()=>setSortBy(s=>({key:s.key,dir:s.dir==="asc"?"desc":"asc"}))} className="!rounded-xl">
              {sortBy.dir==="asc"?<SortAsc className="h-4 w-4"/>:<SortDesc className="h-4 w-4"/>}<span className="hidden md:inline">Orden</span>
            </Button>
            <Button onClick={handleNewFolder} className="!rounded-xl" disabled={!isLogged}><FolderPlus className="h-4 w-4"/> <span className="hidden md:inline">Nueva carpeta</span></Button>
            <Button onClick={()=>document.getElementById("__hidden_uploader")?.click()} className="!rounded-xl" disabled={!isLogged}><Upload className="h-4 w-4"/> <span className="hidden md:inline">Subir</span></Button>
            <input id="__hidden_uploader" type="file" multiple className="hidden" onChange={(e)=>handleUpload(Array.from(e.target.files||[]))}/>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto grid max-w-7xl grid-cols-12 gap-4 px-4 py-4">
        {/* Sidebar */}
        <aside className="col-span-12 md:col-span-3 lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white/80">Accesos rápidos</h3>
              <Button variant="subtle" className="!rounded-xl p-1" onClick={()=>refresh()}><RefreshCw className="h-4 w-4"/></Button>
            </div>
            <ul className="space-y-1">
              {["Recientes","Favoritos","Papelera"].map(x=>(
                <li key={x}><button className="w-full rounded-xl px-2 py-1.5 text-left text-sm text-white/70 hover:bg-white/10 hover:text-white">{x}</button></li>
              ))}
            </ul>
            <div className="mt-4">
              <h4 className="mb-1 text-xs uppercase tracking-wider text-white/40">Filtros</h4>
              <div className="flex flex-wrap gap-2">
                {[{label:"PDF"},{label:"Imágenes"},{label:"Office"},{label:">1GB"}].map(f=><Badge key={f.label}>{f.label}</Badge>)}
              </div>
            </div>
          </div>
        </aside>

        {/* Files area */}
        <section className="col-span-12 md:col-span-9 lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/60"><Info className="h-4 w-4" /><span className="text-sm">{filtered.length} elementos</span></div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-2">
            {loading && <div className="p-6 text-center text-white/60">Cargando…</div>}

            {!loading && view==="grid" && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {filtered.map((item)=>(
                  <motion.div
                    key={`${item.type}-${item.id}`}
                    layout initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-10}}
                    onDoubleClick={()=>handleOpen(item)}
                    onClick={(e)=>toggleSelect(item.id, e.ctrlKey||e.metaKey)}
                    className={`group relative rounded-xl border ${selected.includes(item.id)?"border-indigo-500 bg-indigo-500/10":"border-white/10 bg-white/5"} p-3 hover:border-white/20 hover:bg-white/10`}
                  >
                    <div className="mb-3 flex items-start justify-between">
                      <div className="min-w-0 flex items-start gap-2 text-white">
                        {iconFor(item)}
                        {/* NOMBRE TRUNCADO 2 LÍNEAS (sin plugin) */}
                        <span className="block max-w-[9.5rem] text-sm font-medium leading-5" title={item.name}
                              style={{display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden"}}>
                          {item.name}
                        </span>
                      </div>
                      <button onClick={()=>setFavorites(f=>{const n=new Set(f); n.has(item.id)?n.delete(item.id):n.add(item.id); return n;})}
                              title={favorites.has(item.id)?"Quitar de favoritos":"Agregar a favoritos"}
                              className="opacity-0 transition group-hover:opacity-100">
                        {favorites.has(item.id)?<Star className="h-4 w-4 text-yellow-400"/>:<StarOff className="h-4 w-4 text-white/40"/>}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs text-white/50">
                      <span className="truncate">{item.type==="dir"?"Carpeta":(item.ext||"Archivo")}</span>
                      <span>{item.type==="dir"?"—":formatBytes(item.size)}</span>
                    </div>

                    {/* Quick actions */}
                    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-end gap-1 opacity-0 transition group-hover:pointer-events-auto group-hover:opacity-100">
                      <Button className="!rounded-lg px-2 py-1" onClick={(e)=>{e.stopPropagation(); handleOpen(item);}}>Abrir</Button>
                      <Button className="!rounded-lg px-2 py-1" variant="subtle" onClick={(e)=>{e.stopPropagation(); setDetail(item);}}>Detalles</Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {!loading && view==="list" && (
              <div className="overflow-hidden rounded-xl">
                <div className="grid grid-cols-12 border-b border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60">
                  <div className="col-span-6">Nombre</div><div className="col-span-2">Tipo</div><div className="col-span-2">Tamaño</div><div className="col-span-2 text-right">Modificado</div>
                </div>
                <ul>
                  {filtered.map((item)=>(
                    <li key={`${item.type}-${item.id}`} onDoubleClick={()=>handleOpen(item)} onClick={(e)=>toggleSelect(item.id, e.ctrlKey||e.metaKey)}
                        className={`grid grid-cols-12 items-center px-3 py-2 text-sm transition hover:bg-white/10 ${selected.includes(item.id)?"bg-indigo-500/10":""}`}>
                      <div className="col-span-6 min-w-0 flex items-center gap-2">
                        {iconFor(item)}
                        <span className="truncate" title={item.name}>{item.name}</span>
                      </div>
                      <div className="col-span-2 text-white/60">{item.type==="dir"?"Carpeta":(item.ext||"Archivo")}</div>
                      <div className="col-span-2 text-white/60">{item.type==="dir"?"—":formatBytes(item.size)}</div>
                      <div className="col-span-2 text-right text-white/60">{new Date(item.mtime).toLocaleString()}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Bulk actions */}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={handleDownloadSelected}><Download className="h-4 w-4"/> Descargar</Button>
            <Button variant="danger" onClick={handleDelete}><Trash2 className="h-4 w-4"/> Borrar</Button>
            <Button variant="subtle" onClick={handleRename}><Pencil className="h-4 w-4"/> Renombrar</Button>
          </div>
        </section>

        {/* Details / Preview */}
        <aside className="col-span-12 lg:col-span-3">
          <div className="sticky top-[76px] rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white/80">Detalles</h3>
              <Badge className="flex items-center gap-1"><Sparkles className="h-3 w-3" /> Smart</Badge>
            </div>
            {!detail && <p className="text-sm text-white/60">Selecciona un archivo para ver su vista previa, metadatos y acciones.</p>}
            {detail && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="min-w-0 flex items-center gap-2">
                    {iconFor(detail)}
                    <span className="truncate font-medium" title={detail.name}>{detail.name}</span>
                  </div>
                  <Button className="!rounded-xl" onClick={()=>setDetail(null)} variant="subtle">Cerrar</Button>
                </div>
                <div className="mb-3 overflow-hidden rounded-xl border border-white/10 bg-black/40">
                  <PreviewBox item={detail} />
                </div>
                <dl className="grid grid-cols-3 gap-2 text-xs text-white/70">
                  <dt className="col-span-1 text-white/40">Tipo</dt><dd className="col-span-2">{detail.type==="dir"?"Carpeta":(detail.ext||"Archivo")}</dd>
                  <dt className="col-span-1 text-white/40">Tamaño</dt><dd className="col-span-2">{detail.type==="dir"?"—":formatBytes(detail.size)}</dd>
                  <dt className="col-span-1 text-white/40">Modificado</dt><dd className="col-span-2">{new Date(detail.mtime).toLocaleString()}</dd>
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={()=>downloadFile(detail.id, detail.name)}><Download className="h-4 w-4" /> Descargar</Button>
                  <Button variant="danger" onClick={handleDelete}><Trash2 className="h-4 w-4" /> Borrar</Button>
                  <Button variant="subtle" onClick={handleRename}><Pencil className="h-4 w-4" /> Renombrar</Button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Floating dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/40 px-2 py-2 backdrop-blur-xl">
          <Button className="!rounded-xl" onClick={()=>refresh(null)}><Home className="h-4 w-4" /> <span className="hidden sm:inline">Inicio</span></Button>
          <Button className="!rounded-xl" onClick={()=>setView("grid")}><Grid className="h-4 w-4" /> Grid</Button>
          <Button className="!rounded-xl" onClick={()=>setView("list")}><List className="h-4 w-4" /> Lista</Button>
        </div>
      </div>
    </div>
  );
}

function PreviewBox({ item }) {
  const ext = item.ext?.toLowerCase();
  if (["png","jpg","jpeg","webp","gif","svg"].includes(ext)) {
    return <div className="grid place-items-center bg-black/60"><img src={downloadURL(item.id)} alt={item.name} className="max-h-64 w-full object-contain"/></div>;
  }
  if (ext==="pdf") {
    return <div className="h-64"><object data={downloadURL(item.id)} type="application/pdf" className="h-full w-full"><div className="grid h-full place-items-center text-sm text-white/60">Vista previa PDF no disponible</div></object></div>;
  }
  return <div className="grid h-32 place-items-center text-sm text-white/60">No hay vista previa para este tipo. Usa Descargar.</div>;
}
