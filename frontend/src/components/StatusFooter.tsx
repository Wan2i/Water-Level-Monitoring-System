import { Dot } from "./ui";

export default function StatusFooter() {
  return (
    <footer className="flex items-center justify-between border-t border-[#16303b] px-8 py-4 text-[10px] text-slate-500">
      <span className="flex items-center gap-2"><Dot /> Live data stream active</span>
      <span>Last sync: 10:42:08 AM &nbsp;&nbsp; API status: <b className="text-emerald-400">Operational</b></span>
    </footer>
  );
}
