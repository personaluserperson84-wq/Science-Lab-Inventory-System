import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  HandPlatter,
  Undo2,
  History,
  Settings,
  LogOut,
  Menu,
  Moon,
  Sun,
  TestTubes,
  AlertTriangle,
} from "lucide-react";
import {
  useLogout,
  useGetSession,
  useGetSettings,
  useGetDashboardStats,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/components/theme-provider";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/borrow", label: "Borrow Item", icon: HandPlatter },
  { href: "/return", label: "Return Item", icon: Undo2 },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const logout = useLogout();
  const { data: session } = useGetSession();
  const { data: settings } = useGetSettings();
  const { data: stats } = useGetDashboardStats();
  const { theme, setTheme } = useTheme();

  const overdueCount = stats?.overdueItems ?? 0;
  const borrowedCount = stats?.borrowedItems ?? 0;
  const alertCount = overdueCount;

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        window.location.href = "/login";
      },
    });
  };

  function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
    return (
      <>
        {/* Logo / school name */}
        <div className="px-3 py-4 mb-2">
          <div className="flex items-center gap-3 px-2">
            {settings?.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt="Logo"
                className="w-8 h-8 rounded-md object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <div className="w-8 h-8 rounded-md bg-primary/15 flex items-center justify-center text-primary">
                <TestTubes size={18} />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-semibold tracking-tight text-sm truncate max-w-[140px]">
                {settings?.schoolName || "Science Lab"}
              </span>
              <span className="text-[11px] text-muted-foreground">Inventory System</span>
            </div>
          </div>
        </div>

        {/* Quick stats strip */}
        {(borrowedCount > 0 || overdueCount > 0) && (
          <div className="mx-3 mb-3 px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-900/20 border border-amber-200/80 dark:border-amber-700/40">
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide">
                Alerts
              </span>
            </div>
            <div className="space-y-0.5">
              {borrowedCount > 0 && (
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  <span className="font-bold">{borrowedCount}</span> item{borrowedCount !== 1 ? "s" : ""} currently borrowed
                </p>
              )}
              {overdueCount > 0 && (
                <p className="text-xs text-red-700 dark:text-red-400 font-medium">
                  <span className="font-bold">{overdueCount}</span> overdue return{overdueCount !== 1 ? "s" : ""}!
                </p>
              )}
            </div>
          </div>
        )}

        {/* Nav links */}
        <nav className="space-y-0.5 px-3 flex-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const showBadge = item.href === "/return" && overdueCount > 0;
            return (
              <Link key={item.href} href={item.href} onClick={onNavigate}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 cursor-pointer group",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                      : "text-muted-foreground hover:bg-white/60 dark:hover:bg-white/8 hover:text-foreground"
                  )}
                >
                  <item.icon
                    size={17}
                    className={cn(
                      isActive
                        ? "text-primary-foreground"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span className="font-medium text-sm flex-1">{item.label}</span>
                  {showBadge && (
                    <Badge className="h-5 min-w-5 px-1.5 text-[10px] bg-red-500 hover:bg-red-500 text-white border-0 shrink-0">
                      {overdueCount}
                    </Badge>
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom user area */}
        <div className="p-3 mt-auto border-t border-white/20 dark:border-white/5 space-y-2">
          <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/50 dark:bg-white/5 border border-white/40 dark:border-white/10">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Logged in as</span>
              <span className="text-sm font-semibold truncate">{session?.username || "Admin"}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full shrink-0"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </Button>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2 rounded-xl bg-white/50 dark:bg-white/5 border-white/50 dark:border-white/10 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 transition-colors text-sm"
            onClick={handleLogout}
          >
            <LogOut size={15} />
            Logout
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen flex w-full bg-slate-50 dark:bg-slate-950">
      {/* Background gradient */}
      <div className="fixed inset-0 bg-gradient-to-br from-blue-50/60 via-transparent to-indigo-50/40 dark:from-blue-950/20 dark:via-transparent dark:to-indigo-950/20 pointer-events-none" />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 fixed inset-y-0 z-50 border-r border-white/20 dark:border-white/10 bg-white/50 dark:bg-black/50 backdrop-blur-2xl shadow-sm">
        <NavLinks />
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 inset-x-0 h-14 z-50 border-b border-white/20 dark:border-white/10 bg-white/60 dark:bg-black/60 backdrop-blur-2xl flex items-center justify-between px-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          {settings?.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt="Logo"
              className="w-7 h-7 rounded-md object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="w-7 h-7 rounded-md bg-primary/15 flex items-center justify-center text-primary">
              <TestTubes size={16} />
            </div>
          )}
          <span className="font-semibold tracking-tight text-sm truncate max-w-[180px]">
            {settings?.schoolName || "Science Lab"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {alertCount > 0 && (
            <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
              <span className="text-[9px] text-white font-bold">{alertCount}</span>
            </div>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Menu size={19} />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-64 p-0 flex flex-col bg-white/90 dark:bg-black/90 backdrop-blur-2xl border-r border-white/20 dark:border-white/10"
            >
              <NavLinks />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:pl-64 pt-14 md:pt-0 min-h-[100dvh] relative z-10">
        <div className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto animate-in fade-in duration-300">
          {children}
        </div>
      </main>
    </div>
  );
}
