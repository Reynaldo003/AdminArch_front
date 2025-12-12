// src/lib/api.js
const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

// Exponemos BASES para usarlas en otros componentes (miniaturas, etc.)
export const API_BASE_URL = API_BASE;
export const MEDIA_BASE_URL = `${API_BASE}/media/`;

// ---------- Token helpers ----------
export function setToken(token) { localStorage.setItem("token", token); }
export function getToken() { return localStorage.getItem("token"); }
export function clearToken() { localStorage.removeItem("token"); }

function buildAuthHeader() {
  const t = getToken();
  if (!t) return {};
  return /^(Bearer|Token)\s/i.test(t) ? { Authorization: t } : { Authorization: `Bearer ${t}` };
}

async function fetchWithAuth(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: { ...(options.headers || {}), ...buildAuthHeader() },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    const err = new Error(msg || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res;
}

// ---------- Auth ----------
export async function apiLogin(username, password) {
  const res = await fetch(`${API_BASE}/api/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(t || `HTTP ${res.status}`);
  }
  const data = await res.json().catch(() => ({}));
  // SimpleJWT: {access, refresh}
  if (data?.access) setToken(`Bearer ${data.access}`);
  return data;
}

// ---------- Tree / nodes ----------
export async function fetchNodes(folderId = null) {
  const qs = folderId ? `?folder=${encodeURIComponent(folderId)}` : "";
  const r = await fetchWithAuth(`${API_BASE}/api/nodes/${qs}`);
  return r.json();
}

// Papelera
export async function fetchTrashNodes() {
  const r = await fetchWithAuth(`${API_BASE}/api/nodes/?trash=1`);
  return r.json();
}

// ---------- Folders ----------
export async function createFolder({ name, code, parent = null, description = "" }) {
  const r = await fetchWithAuth(`${API_BASE}/api/folders/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, code, parent, description }),
  });
  return r.json();
}

export async function renameFolder(id, { name }) {
  const r = await fetchWithAuth(`${API_BASE}/api/folders/${id}/rename/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return r.json();
}

export async function deleteFolder(id) {
  await fetchWithAuth(`${API_BASE}/api/folders/${id}/`, { method: "DELETE" });
  return true;
}

// ---------- Files ----------
export async function uploadToFolder(folderId, files) {
  const form = new FormData();
  for (const f of files) form.append("files", f);
  const url = `${API_BASE}/api/files/upload/${folderId ? `?folder=${encodeURIComponent(folderId)}` : ""}`;
  const r = await fetchWithAuth(url, { method: "POST", body: form });
  return r.json();
}

export async function renameFile(id, { name }) {
  const r = await fetchWithAuth(`${API_BASE}/api/files/${id}/rename/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return r.json();
}

export async function deleteFile(id) {
  await fetchWithAuth(`${API_BASE}/api/files/${id}/`, { method: "DELETE" });
  return true;
}

// ---------- Download / preview ----------
export function downloadURL(id) {
  return `${API_BASE}/api/files/${id}/download/`;
}

export async function downloadFile(id, filename = "download") {
  const r = await fetchWithAuth(`${API_BASE}/api/files/${id}/download/`);
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

// Borrado permanente (solo desde papelera)
export async function purgeFile(id) {
  await fetchWithAuth(`${API_BASE}/api/files/${id}/purge/`, {
    method: "DELETE",
  });
  return true;
}

export async function purgeFolder(id) {
  await fetchWithAuth(`${API_BASE}/api/folders/${id}/purge/`, {
    method: "DELETE",
  });
  return true;
}
export async function restoreFile(id) {
  await fetchWithAuth(`${API_BASE}/api/files/${id}/restore/`, {
    method: "POST",
  });
  return true;
}

export async function restoreFolder(id) {
  await fetchWithAuth(`${API_BASE}/api/folders/${id}/restore/`, {
    method: "POST",
  });
  return true;
}
