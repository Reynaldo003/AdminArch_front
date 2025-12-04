import { FolderPlus, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";

export default function IconTest() {
  return (
    <div className="p-6 space-x-4 text-white">
      <FolderPlus className="inline-block w-6 h-6" />
      <motion.span
        className="inline-block align-middle"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.6, ease: "linear" }}
      >
        <RefreshCw className="inline-block w-6 h-6" />
      </motion.span>
      <span className="ml-2">Si ves los íconos y gira, todo OK ✅</span>
    </div>
  );
}
