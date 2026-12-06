"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Building2,
  BarChart3,
  Target,
  GraduationCap,
  FileText,
  Send,
  Kanban,
  History,
  Settings,
  Bell,
  MapPin,
  LogOut,
  Menu,
  X,
  Bot,
} from "lucide-react";
import { clearSession, getStoredUser, getToken } from "@/services/api";

  const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assistant", label: "AI Agent Assistant", icon: Bot },
  { href: "/map", label: "Campus Map", icon: MapPin },
  { href: "/discovery", label: "College Discovery", icon: Search },
  { href: "/colleges", label: "College Profiles", icon: Building2 },
  { href: "/analytics", label: "Placement Analytics", icon: BarChart3 },
  { href: "/scoring", label: "Opportunity Scoring", icon: Target },
  { href: "/recommendations", label: "Training Recommendations", icon: GraduationCap },
  { href: "/proposals", label: "Proposal Generator", icon: FileText },
  { href: "/outreach", label: "Outreach Workspace", icon: Send },
  { href: "/crm", label: "Partnership CRM", icon: Kanban },
  { href: "/activity", label: "Activity History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ fullName: string; email: string; role: string } | null>(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    setUser(getStoredUser());
  }, [router]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      router.push(`/colleges?q=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const handleLogout = () => {
    clearSession();
    router.push("/login");
  };

  return (
    <div className="min-h-screen flex bg-[#0a0f1c] text-slate-100">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-[#0d1322] border-r border-white/10 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#1f8cf9] to-teal-500 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-blue-500/25">
                CI
              </div>
              <span className="font-heading font-bold text-white tracking-tight">
                Campus Intelligence
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Discover. Analyze. Partner.
            </p>
          </div>
          <button
            className="lg:hidden p-1 text-slate-400 hover:text-white"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && Boolean(pathname?.startsWith(item.href)));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#1f8cf9]/15 text-[#5babfb] border border-[#1f8cf9]/30 shadow-xs"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-100 border border-transparent"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#3396fa]" : "text-slate-500"}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="no-print h-16 bg-[#0d1322]/80 backdrop-blur-md border-b border-white/10 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-xl border border-white/10 text-slate-300"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-heading text-lg font-semibold text-white truncate">
              {title || "Campus Partnership Intelligence"}
            </h1>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-md relative"
          >
            <Search className="h-4 w-4 text-slate-500 absolute left-3" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search colleges, codes, cities..."
              className="w-full pl-9 pr-4 py-1.5 text-sm rounded-xl border border-white/10 bg-[#111827] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1f8cf9]"
            />
          </form>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-teal-500/15 border border-teal-500/30 px-3 py-1 text-xs font-medium text-teal-300">
              <MapPin className="h-3.5 w-3.5 text-teal-400" />
              All India · Kurnool
            </div>
            <Link
              href="/activity"
              className="p-2 rounded-xl text-slate-400 hover:bg-white/5 hover:text-white relative"
              title="Activity & Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2 pl-2 border-l border-white/10">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#1f8cf9] to-indigo-600 text-white flex items-center justify-center text-xs font-semibold">
                {user?.fullName?.[0] ?? "U"}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-white leading-tight">
                  {user?.fullName ?? "User"}
                </div>
                <div className="text-[11px] text-slate-400 capitalize">
                  {user?.role ?? "analyst"}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
