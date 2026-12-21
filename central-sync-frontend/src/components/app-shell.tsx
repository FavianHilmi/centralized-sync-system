"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  ChevronRight,
  History,
  LayoutDashboard,
  Layers,
  ListTree,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const COLLAPSE_KEY = "central-sync:sidebar-collapsed";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  badgeVariant?: "muted" | "danger";
  isActive: (pathname: string) => boolean;
}

function breadcrumbFor(pathname: string) {
  if (pathname === "/") return ["Dashboard"];
  if (pathname === "/batches") return ["Distribusi"];
  if (pathname === "/batches/new") return ["Distribusi", "Buat batch"];
  if (pathname.startsWith("/batches/")) return ["Distribusi", "Detail batch"];
  if (pathname.startsWith("/menus")) return ["Master menu"];
  if (pathname.startsWith("/hospitals")) return ["Rumah sakit"];
  if (pathname.startsWith("/presets")) return ["Preset"];
  if (pathname.startsWith("/logs")) return ["Log aktivitas"];
  return ["Halaman"];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [failedJobCount, setFailedJobCount] = useState<number>(0);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Check for failed jobs to show badge on Distribusi
  useEffect(() => {
    let mounted = true;
    const checkBatches = () => {
      api.batches
        .list()
        .then((batches) => {
          if (!mounted) return;
          let failed = 0;
          for (const b of batches) {
            failed += (b.jobSummary ?? b.jobCounts)?.FAILED ?? 0;
          }
          setFailedJobCount(failed);
        })
        .catch(() => {});
    };
    checkBatches();
    const interval = setInterval(checkBatches, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  async function handleLogout() {
    try {
      await api.auth.logout();
      window.location.href = "/login";
    } catch {
      window.location.href = "/login";
    }
  }

  const navItems: NavItem[] = [
    {
      href: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      isActive: (p) => p === "/",
    },
    {
      href: "/batches",
      label: "Distribusi",
      icon: History,
      badge: failedJobCount > 0 ? failedJobCount : undefined,
      badgeVariant: "danger",
      isActive: (p) =>
        p === "/batches" ||
        (p.startsWith("/batches/") && p !== "/batches/new"),
    },
    {
      href: "/menus",
      label: "Master menu",
      icon: ListTree,
      isActive: (p) => p.startsWith("/menus"),
    },
    {
      href: "/presets",
      label: "Preset",
      icon: Layers,
      isActive: (p) => p.startsWith("/presets"),
    },
    {
      href: "/hospitals",
      label: "Rumah sakit",
      icon: Building2,
      isActive: (p) => p.startsWith("/hospitals"),
    },
    {
      href: "/logs",
      label: "Log aktivitas",
      icon: ScrollText,
      isActive: (p) => p.startsWith("/logs"),
    },
  ];

  const crumbs = breadcrumbFor(pathname);

  if (authLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[#5F6672]">
        Memeriksa sesi…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF0F3] text-[#16181D]">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/20 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}

      {/* Floating White Sidebar */}
      <aside
        aria-label="Navigasi utama"
        className={cn(
          "fixed top-3 bottom-3 left-3 z-40 flex flex-col rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] transition-[width,transform] duration-200 ease-out",
          collapsed ? "lg:w-[72px]" : "lg:w-[248px]",
          "w-[248px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center gap-3 px-5",
            collapsed && "lg:justify-center lg:px-0",
          )}
        >
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-[#0B8CF5] text-white shadow-sm">
              <span className="size-2 rounded-full bg-white" />
            </span>
            {!collapsed && (
              <span className="truncate text-base font-bold tracking-tight text-[#16181D]">
                Central Sync
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="ml-auto grid size-8 place-items-center rounded-full text-[#5F6672] hover:bg-[#F3F4F6] lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(pathname);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-all duration-150",
                  active
                    ? "bg-[#F3F4F6] text-[#16181D]"
                    : "text-[#5F6672] hover:bg-[#F3F4F6]/60 hover:text-[#16181D]",
                  collapsed && "lg:justify-center lg:px-0",
                )}
              >
                <Icon
                  className={cn(
                    "size-5 shrink-0 transition-colors",
                    active ? "text-[#0B8CF5]" : "text-[#5F6672] group-hover:text-[#16181D]",
                  )}
                  strokeWidth={1.75}
                />
                {!collapsed && (
                  <span className="truncate flex-1">{item.label}</span>
                )}
                {!collapsed && item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      item.badgeVariant === "danger"
                        ? "bg-[#FDEBEC] text-[#E5484D]"
                        : "bg-[#F3F4F6] text-[#9AA1AD]",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Profile Card & Actions */}
        <div className="shrink-0 p-3 pt-2">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-2xl bg-[#F6F8FA] p-2 ring-1 ring-black/[0.03]",
              collapsed && "lg:justify-center lg:p-1.5",
            )}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-xs font-bold text-[#0B8CF5] shadow-xs ring-1 ring-black/[0.05]">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : <UserRound className="size-4 text-[#5F6672]" />}
            </span>
            {!collapsed && user && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#414756]">{user.name}</p>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block size-1.5 rounded-full bg-[#12A66B]" />
                  <span className="truncate text-[11px] font-medium text-[#5F6672]">
                    {user.role}
                  </span>
                </div>
              </div>
            )}
            {!collapsed && (
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="grid size-7 shrink-0 place-items-center rounded-lg text-[#5F6672] hover:bg-white hover:text-[#E5484D] transition-colors"
                aria-label="Keluar"
              >
                <LogOut className="size-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              "mt-2 hidden w-full items-center gap-2 rounded-xl px-3 py-1.5 text-xs text-[#9AA1AD] transition-colors hover:bg-[#F3F4F6] hover:text-[#16181D] lg:flex",
              collapsed && "lg:justify-center lg:px-0",
            )}
            aria-label={collapsed ? "Perlebar sidebar" : "Perkecil sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
            {!collapsed && <span>Perkecil</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-21" : "lg:pl-65",
        )}
      >
        {/* Soft ice-blue gradient wash at top */}
        <div className="pointer-events-none fixed inset-x-0 top-0 h-48 bg-linear-to-b from-[#DCEBFB]/40 via-[#F6F8FA]/20 to-transparent" />

        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 px-4 md:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="grid size-8 place-items-center rounded-xl bg-white text-[#5F6672] shadow-xs ring-1 ring-black/[0.05] lg:hidden"
            aria-label="Buka menu"
          >
            <Menu className="size-4" />
          </button>

          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-sm"
          >
            {crumbs.map((crumb, index) => (
              <span
                key={`${crumb}-${index}`}
                className="flex min-w-0 items-center gap-1.5"
              >
                {index > 0 && (
                  <ChevronRight className="size-3.5 shrink-0 text-[#9AA1AD]" />
                )}
                <span
                  className={cn(
                    "truncate",
                    index === crumbs.length - 1
                      ? "font-semibold text-[#16181D]"
                      : "text-[#5F6672]",
                  )}
                >
                  {crumb}
                </span>
              </span>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#5F6672] shadow-xs ring-1 ring-black/[0.04] sm:inline-flex">
              <span
                className="size-1.5 rounded-full bg-[#12A66B]"
                aria-hidden
              />
              Central :3000
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="relative z-10 flex-1 px-4 py-5 md:px-8 md:py-7 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
