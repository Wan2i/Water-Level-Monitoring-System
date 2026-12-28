import { useState } from "react";
import Dashboard from "./Pages/Dashboard";
import Analytics from "./Analytics";

export default function App() {
  const [page, setPage] = useState("Dashboard");

  if (page === "Analytics")
    return <Analytics onNavigate={() => setPage("Dashboard")} />;
  return <Dashboard onNavigate={() => setPage("Analytics")} />;
}
