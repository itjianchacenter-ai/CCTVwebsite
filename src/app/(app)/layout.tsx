import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { Alerts } from "@/components/alerts";
import { MobileNav, Sidebar } from "@/components/sidebar";
import { VpnBadge } from "@/components/vpn-status";
import { getCurrentUser } from "@/lib/auth";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-white/10 px-4">
          <VpnBadge />
          <div className="flex items-center gap-3 text-sm">
            <Alerts />
            <Suspense fallback={null}>
              <CurrentUsername />
            </Suspense>
            <form action={logout}>
              <button className="rounded-md border border-white/10 px-3 py-1 hover:bg-white/5">ออกจากระบบ</button>
            </form>
          </div>
        </header>
        <MobileNav />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

async function CurrentUsername() {
  const user = await getCurrentUser();
  return <span className="text-zinc-400">{user?.username}</span>;
}
