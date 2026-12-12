"use client";

import { CircleUserRound, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { isActivePath, PROFILE_MENU_ITEMS } from "./nav-items";
import { useThemeCycle } from "./use-theme-cycle";

const itemClass = "min-h-11 gap-3 px-3 [&_svg:not([class*='size-'])]:size-5";

export function MobileHeader() {
  const pathname = usePathname();
  const { label: themeLabel, icon: ThemeIcon, cycle } = useThemeCycle();

  return (
    <header className="sticky top-0 z-40 border-b bg-background pt-[env(safe-area-inset-top)] md:hidden">
      <div className="flex h-14 items-center justify-between pr-2 pl-4">
        <p className="text-lg font-semibold">MyToDo</p>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-full"
                aria-label="Меню профиля"
              />
            }
          >
            <CircleUserRound className="size-6" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {PROFILE_MENU_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActivePath(pathname, href);
              return (
                <DropdownMenuItem
                  key={href}
                  className={cn(itemClass, active && "text-brand")}
                  render={
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                    />
                  }
                >
                  <Icon aria-hidden />
                  {label}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={itemClass}
              closeOnClick={false}
              onClick={cycle}
            >
              <ThemeIcon aria-hidden />
              {themeLabel}
            </DropdownMenuItem>
            <DropdownMenuItem
              className={itemClass}
              onClick={() => startTransition(() => signOut())}
            >
              <LogOut aria-hidden />
              Выйти
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
