import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import StatusFooter from "../components/StatusFooter";
import TopBar from "../components/TopBar";
import { navItems } from "../navigation";
import { getAcknowledgedAlertCount } from "../services/api";

export interface AppLayoutOutletContext {
  refreshAcknowledgedAlertCount: () => Promise<void>;
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const title = navItems.find((item) => item.path === pathname)?.label ?? "Dashboard";
  const [acknowledgedCount, setAcknowledgedCount] = useState<number | null>();
  const countRequestId = useRef(0);

  const refreshAcknowledgedAlertCount = useCallback(async () => {
    const requestId = ++countRequestId.current;
    try {
      const count = await getAcknowledgedAlertCount();
      if (requestId === countRequestId.current) setAcknowledgedCount(count);
    } catch (cause) {
      if (requestId === countRequestId.current) {
        setAcknowledgedCount(null);
        console.error("Could not load acknowledged alert count.", cause);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const requestId = ++countRequestId.current;

    getAcknowledgedAlertCount()
      .then((count) => {
        if (active && requestId === countRequestId.current) setAcknowledgedCount(count);
      })
      .catch((cause: unknown) => {
        if (active && requestId === countRequestId.current) {
          setAcknowledgedCount(null);
          console.error("Could not load acknowledged alert count.", cause);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-[#08141c] text-slate-200">
      <Sidebar acknowledgedCount={acknowledgedCount} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={title} />
        <Outlet context={{ refreshAcknowledgedAlertCount }} />
        <StatusFooter />
      </div>
    </div>
  );
}
