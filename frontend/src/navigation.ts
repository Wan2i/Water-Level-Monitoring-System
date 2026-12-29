import { Activity, Brain, LayoutDashboard, MapPin, Radio, TriangleAlert, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  /** Omit until the page exists. The sidebar renders it as disabled. */
  path?: string;
  badge?: number;
}

export const navItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Analytics", icon: Activity, path: "/analytics" },
  { label: "Alert history", icon: TriangleAlert, path: "/alert-history", badge: 2 },
  { label: "Devices", icon: Radio, path: "/devices" },
  { label: "AI analysis", icon: Brain, path: "/ai-analysis" },
];
