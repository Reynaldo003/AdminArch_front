// src/App.jsx
import { Routes, Route, Navigate } from "react-router-dom";
import AdvancedFileExplorer from "./components/AdvancedFileExplorer.jsx";
import Login from "./components/Login.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<AdvancedFileExplorer />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
