import type { ReactNode } from "react";

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-xl border border-[#16303b] bg-[#0c1b25] ${className}`}>{children}</div>;
}

export function Dot({ color = "bg-emerald-400" }: { color?: string }) {
  return <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />;
}
