import { Bell, ChevronDown, Clock } from "lucide-react";
import { Dot } from "./ui";

export default function TopBar({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between border-b border-[#16303b] px-8 py-5">
      <div>
        <div className="text-[11px] text-slate-500">North facility &nbsp;/&nbsp; {title}</div>
        <h1 className="text-base font-semibold text-white">{title}</h1>
      </div>
      <div className="flex items-center gap-5 text-xs text-slate-400">
        <span className="flex items-center gap-2"><Dot /> All systems online</span>
        <span className="h-4 w-px bg-[#16303b]" />
        <span className="flex items-center gap-2"><Clock size={14} /> Synced just now</span>
        <Bell size={16} />
        <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-[10px] font-semibold text-white">JD</span>
        <ChevronDown size={14} />
      </div>
    </header>
  );
}
