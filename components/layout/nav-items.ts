import {
  ChartColumn,
  FolderKanban,
  HandCoins,
  House,
  ListTodo,
  Repeat,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the phone bottom bar; the rest go to the profile menu. */
  mobile: boolean;
};

export const NAV_ITEMS = [
  { href: "/", label: "Главная", icon: House, mobile: true },
  { href: "/projects", label: "Проекты", icon: FolderKanban, mobile: true },
  { href: "/tasks", label: "Задачи", icon: ListTodo, mobile: true },
  { href: "/routine", label: "Рутина", icon: Repeat, mobile: true },
  { href: "/finance", label: "Деньги", icon: Wallet, mobile: true },
  { href: "/analytics", label: "Аналитика", icon: ChartColumn, mobile: false },
  { href: "/debts", label: "Долги", icon: HandCoins, mobile: false },
  { href: "/settings", label: "Настройки", icon: Settings, mobile: false },
] as const satisfies readonly NavItem[];

export const BOTTOM_NAV_ITEMS = NAV_ITEMS.filter((item) => item.mobile);
export const PROFILE_MENU_ITEMS = NAV_ITEMS.filter((item) => !item.mobile);

/** A section stays active on its nested pages, e.g. /projects/42. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
