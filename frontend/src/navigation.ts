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
  { label: "Alert history", icon: TriangleAlert, badge: 2 },
  { label: "Devices", icon: Radio },
  { label: "Evacuation map", icon: MapPin },
  { label: "AI analysis", icon: Brain },
];
