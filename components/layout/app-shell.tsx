import { QueryProvider } from "@/components/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { BottomNav } from "./bottom-nav";
import { Fab } from "./fab";
import { MobileHeader } from "./mobile-header";
import { Sidebar } from "./sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <div className="min-h-dvh md:pl-60">
        <Sidebar />
        <MobileHeader />
        {/* Bottom padding keeps content clear of the nav bar and the "+" button. */}
        <main className="mx-auto w-full max-w-5xl px-4 pt-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-28">
          {children}
        </main>
        <Fab />
        <BottomNav />
      </div>
      {/* At the top: the bottom belongs to the navigation and the "+" button. */}
      <Toaster position="top-center" />
    </QueryProvider>
  );
}
