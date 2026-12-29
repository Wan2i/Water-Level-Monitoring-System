import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./layouts/AppLayout";
import Analytics from "./Pages/Analytics";
import Dashboard from "./Pages/Dashboard";
import AlertHistory from "./Pages/AlertHistory";
import Devices from "./Pages/Devices";
import AIAnalysis from "./Pages/AIAnalysis";


export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="alert-history" element={<AlertHistory />} />
          <Route path="devices" element={<Devices />} />
          <Route path="ai-analysis" element={<AIAnalysis />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
