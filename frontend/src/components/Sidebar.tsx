import { ChevronDown, Droplets } from "lucide-react";
import { NavLink } from "react-router-dom";
import { navItems } from "../navigation";
import { Dot } from "./ui";

export default function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-[#16303b] bg-[#09171f] p-4">
      <div className="flex items-center gap-3 px-2 py-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl border border-teal-500/40 bg-teal-500/10 text-teal-300">
          <Droplets size={20} />
        </span>
        <div className="leading-tight">
          <div className="font-semibold text-white">Aqua</div>
          <div className="font-semibold text-teal-300">Monitor</div>
          <div className="text-[8px] tracking-[0.2em] text-slate-500">WATER INTELLIGENCE</div>
        </div>
      </div>

      <div className="mb-3 mt-8 px-3 text-[10px] tracking-[0.2em] text-slate-500">WORKSPACE</div>
      <nav className="space-y-1">
        {navItems.map(({ label, icon: Icon, badge, path }) => {
          const content = (
            <>
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {badge && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-300">{badge}</span>
              )}
            </>
          );
          const base = "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm";

          return path ? (
            <NavLink
              key={label}
              to={path}
              end
              className={({ isActive }) =>
                `${base} ${
                  isActive
                    ? "border-teal-500/20 bg-teal-500/10 font-medium text-teal-300"
                    : "border-transparent text-slate-400 hover:bg-white/5"
                }`
              }
            >
              {content}
            </NavLink>
          ) : (
            <button key={label} type="button" disabled className={`${base} cursor-not-allowed border-transparent text-slate-600`}>
              {content}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto">
        <div className="flex items-center gap-3 rounded-lg border border-[#16303b] bg-[#0c1b25] p-3">
          <Dot />
          <div className="flex-1">
            <div className="text-xs font-semibold text-white">North facility</div>
            <div className="text-[10px] text-slate-500">3 devices · 2 online</div>
          </div>
          <ChevronDown size={14} className="text-slate-500" />
        </div>
        <div className="mt-4 px-1 text-[9px] text-slate-600">
          <div>© 2025 AquaMonitor</div>
          <div className="mt-1">v1.4.2 • System operational</div>
        </div>
      </div>
    </aside>
  );
}
