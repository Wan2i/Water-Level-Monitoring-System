import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import StatusFooter from "../components/StatusFooter";
import TopBar from "../components/TopBar";
import { navItems } from "../navigation";

export default function AppLayout() {
  const { pathname } = useLocation();
  const title = navItems.find((item) => item.path === pathname)?.label ?? "Dashboard";

  return (
    <div className="flex min-h-screen bg-[#08141c] text-slate-200">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={title} />
        <Outlet />
        <StatusFooter />
      </div>
    </div>
  );
}
