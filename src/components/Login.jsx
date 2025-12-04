// src/components/Login.jsx
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, KeyRound } from "lucide-react";
import { apiLogin } from "../lib/api";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [needs2FA] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e?.preventDefault();
    setLoading(true); setError(null);
    try {
      await apiLogin(username, password);
      if (remember) localStorage.setItem("auth.user", username);
      window.location.assign("/");
    } catch (err) {
      setError(err.message || "Error al iniciar sesión");
    } finally { setLoading(false); }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#0B1020] via-[#0D1328] to-[#11192E] text-white">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-20 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[28rem] w-[28rem] rounded-full bg-fuchsia-500/10 blur-3xl" />
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }} className="mx-4 w-full max-w-md">
        <div className="mb-6 text-center">
          <motion.div initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160 }} className="mx-auto mb-2 p-2 grid h-32 w-80 place-items-center rounded-2xl border border-white/10 bg-white/10 backdrop-blur">
            <img src="/logoEmpresa2.png" alt="" className="h-16 w-72"/>
          </motion.div>
          <h1 className="text-4xl font-semibold">Inicia sesión</h1>
          <p className="mt-1 text-base text-white/70">Escribe tus credenciales</p>
        </div>

        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xl">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4" /><span>{error}</span>
            </div>
          )}

          <label className="block text-base text-white/80">
            <span className="mb-1 inline-flex items-center gap-2"><Mail className="h-4 w-4" /> Usuario</span>
            <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <input value={username} onChange={(e)=>setUsername(e.target.value)} className="w-full bg-transparent text-base placeholder-white/40 outline-none" required />
            </div>
          </label>

          <label className="block text-base text-white/80">
            <span className="mb-1 inline-flex items-center gap-2"><Lock className="h-4 w-4" /> Contraseña</span>
            <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <button type="button" onClick={()=>setShowPass(s=>!s)} className="text-white/60 hover:text-white">{showPass?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button>
              <input value={password} onChange={(e)=>setPassword(e.target.value)} type={showPass?'text':'password'} className="w-full bg-transparent text-base placeholder-white/40 outline-none" required />
            </div>
          </label>

          <div className="flex items-center justify-between text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2 text-white/70">
              <input type="checkbox" className="h-4 w-4 rounded border-white/20 bg-white/5" checked={remember} onChange={e=>setRemember(e.target.checked)} />
              Recuérdame
            </label>
          </div>

          <button type="submit" disabled={loading} className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2 text-base font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-70">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Iniciar sesión
          </button>
        </form>
      </motion.div>
    </div>
  );
}
