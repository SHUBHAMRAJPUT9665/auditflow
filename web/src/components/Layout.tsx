import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CloudUpload,
  FileOutput,
  Gauge,
  Gavel,
  type LucideIcon,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { toast } from "sonner";
import { api } from "../lib/api";
import { setScheme, useScheme } from "../lib/colorScheme";
import { cn, initials } from "../lib/format";
import { ROLE_LABELS, setIdentity, useIdentity } from "../lib/identity";
import { ATTENTION } from "../lib/status";
import { THEMES, type ThemeKey, themeForPath } from "../lib/themes";
import type { Role } from "../lib/types";
import { PageThemeContext, Tooltip } from "./ui";

const NAV_OPERATIONS: { to: string; label: string; icon: LucideIcon; theme: ThemeKey; end?: boolean }[] = [
  { to: "/", label: "Overview", icon: Sparkles, theme: "aurora", end: true },
  { to: "/upload", label: "Upload", icon: CloudUpload, theme: "orchid" },
  { to: "/batches", label: "Live batches", icon: Activity, theme: "ocean" },
];

const NAV_CONTROLS: { to: string; label: string; icon: LucideIcon; theme: ThemeKey; end?: boolean }[] = [
  { to: "/review", label: "Review queue", icon: Gavel, theme: "sunset" },
  { to: "/export", label: "Export to ERP", icon: FileOutput, theme: "lagoon" },
  { to: "/monitoring", label: "Monitoring", icon: Gauge, theme: "nebula" },
];

export function useAttentionCount() {
  return useQuery({
    queryKey: ["packs", ATTENTION],
    queryFn: () => api.packs(ATTENTION),
    refetchInterval: 15_000,
    select: (packs) => packs.length,
  }).data;
}

const SIDEBAR_KEY = "auditflow.sidebar";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ layout
export function Layout() {
  const { pathname } = useLocation();
  const theme = THEMES[themeForPath(pathname)];
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "expanded");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <PageThemeContext.Provider value={theme}>
      <div className="relative z-10 flex min-h-dvh">
        <aside
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block",
            collapsed ? "w-[4.5rem]" : "w-[16.5rem]",
          )}
        >
          <SidebarContent collapsed={collapsed} onToggleCollapse={toggleSidebar} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <MobileBar onMenu={() => setMenuOpen(true)} />
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-6 pb-20 sm:px-6 lg:px-10 lg:pt-8">
            <motion.div
              key={pathname.split("/")[1] ?? ""}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[16.5rem] lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <SidebarContent onClose={() => setMenuOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </PageThemeContext.Provider>
  );
}

// ------------------------------------------------------------------ sidebar
function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5 overflow-hidden", collapsed && "justify-center")}>
      <img src="/favicon.svg" alt="AuditFlow" className="size-9 shrink-0 rounded-md" />
      {!collapsed && (
        <span className="min-w-0 truncate">
          <span className="block truncate text-[17px] leading-tight font-semibold tracking-tight text-white">AuditFlow</span>
          <span className="block truncate text-[11.5px] leading-tight text-emerald-400/90">AI-Powered AP Reconciliation</span>
        </span>
      )}
    </Link>
  );
}

function SidebarContent({
  onClose,
  collapsed = false,
  onToggleCollapse,
}: {
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const attention = useAttentionCount();
  const scheme = useScheme();
  return (
    <div className={cn("flex h-full flex-col border-r border-white/10 bg-[#0b1220] py-4 transition-all duration-300", collapsed ? "px-2" : "px-3.5")}>
      <div className={cn("flex items-center border-b border-white/10 pb-4 pt-1", collapsed ? "flex-col gap-2" : "justify-between px-1.5")}>
        <Logo collapsed={collapsed} />
        {onClose ? (
          <button onClick={onClose} className="grid size-9 place-items-center rounded-md text-slate-300 hover:bg-white/10" aria-label="Close menu">
            <X className="size-5" />
          </button>
        ) : (
          onToggleCollapse && (
            <Tooltip content={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="grid size-8 shrink-0 place-items-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </button>
            </Tooltip>
          )
        )}
      </div>

      <nav className="mt-5 flex-1 space-y-6 overflow-y-auto overflow-x-hidden" aria-label="Main">
        <div>
          {!collapsed && (
            <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-[0.14em] text-slate-500 uppercase">Operations</p>
          )}
          <div className="space-y-0.5">
            {NAV_OPERATIONS.map((item) => (
              <NavItem key={item.to} {...item} collapsed={collapsed} />
            ))}
          </div>
        </div>
        <div>
          {!collapsed ? (
            <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-[0.14em] text-slate-500 uppercase">Controls & Ledger</p>
          ) : (
            <div className="mx-2 mb-2 border-t border-white/10" />
          )}
          <div className="space-y-0.5">
            {NAV_CONTROLS.map((item) => (
              <NavItem key={item.to} {...item} collapsed={collapsed} badge={item.to === "/review" ? attention : undefined} />
            ))}
          </div>
        </div>
      </nav>

      <div className="mt-auto space-y-2.5 border-t border-white/10 pt-3">
        {collapsed ? (
          <Tooltip content={scheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <button
              type="button"
              onClick={() => setScheme(scheme === "dark" ? "light" : "dark")}
              aria-label="Toggle color mode"
              className="mx-auto grid size-10 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              {scheme === "dark" ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-emerald-400" />}
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setScheme(scheme === "dark" ? "light" : "dark")}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <span className="flex items-center gap-2">
              {scheme === "dark" ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-emerald-400" />}
              {scheme === "dark" ? "Switch to light" : "Switch to dark"}
            </span>
            <span className="rounded bg-black/35 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {scheme}
            </span>
          </button>
        )}
        <IdentityCard collapsed={collapsed} onExpand={onToggleCollapse} />
      </div>
    </div>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  badge,
  collapsed = false,
}: {
  to: string;
  label: string;
  icon: LucideIcon;
  theme: ThemeKey;
  end?: boolean;
  badge?: number;
  collapsed?: boolean;
}) {
  const link = (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "relative flex items-center rounded-lg py-2 text-[13.5px] font-medium transition-all",
          collapsed ? "justify-center px-2" : "gap-3 px-3",
          isActive
            ? "bg-emerald-500/12 text-white ring-1 ring-emerald-500/25 ring-inset"
            : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-emerald-400" />}
          <Icon className={cn("size-[17px] shrink-0", isActive ? "text-emerald-400" : "text-slate-400")} strokeWidth={2} />
          {!collapsed && <span className="flex-1 truncate">{label}</span>}
          {!collapsed && !!badge && (
            <span className="grid h-5 min-w-5 place-items-center rounded-md bg-amber-500 px-1.5 text-[11px] font-bold text-slate-900">
              {badge}
            </span>
          )}
          {collapsed && !!badge && (
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-400 ring-2 ring-[#0b1220]" />
          )}
        </>
      )}
    </NavLink>
  );

  return collapsed ? (
    <Tooltip content={badge ? `${label} (${badge})` : label}>
      <div className="w-full">{link}</div>
    </Tooltip>
  ) : (
    link
  );
}

function IdentityCard({ collapsed = false, onExpand }: { collapsed?: boolean; onExpand?: () => void }) {
  const { name, role } = useIdentity();
  const roles: { value: Role; label: string; limit: string; icon: LucideIcon }[] = [
    { value: "ap_executive", label: "AP Executive", limit: "Up to ₹5L", icon: UserCheck },
    { value: "finance_manager", label: "Finance Manager", limit: "Unlimited", icon: ShieldCheck },
  ];

  if (collapsed) {
    return (
      <Tooltip content={`${name || "Shubham"} · ${ROLE_LABELS[role]} (click to expand)`}>
        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand sidebar to switch role"
          className="mx-auto grid size-10 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white ring-2 ring-emerald-400/30 transition-transform hover:scale-105"
        >
          {initials(name || "S")}
        </button>
      </Tooltip>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white ring-2 ring-emerald-400/30">
          {initials(name || "S")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">Reviewer</p>
          <input
            value={name}
            onChange={(e) => setIdentity({ name: e.target.value })}
            aria-label="Your name"
            className="w-full truncate bg-transparent text-sm font-semibold text-white outline-none"
          />
        </div>
      </div>
      <div role="radiogroup" aria-label="Role" className="mt-3 space-y-1.5">
        {roles.map((r) => {
          const active = role === r.value;
          const RoleIcon = r.icon;
          return (
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setIdentity({ role: r.value });
                toast.success(`Switched role to ${ROLE_LABELS[r.value]}`);
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-all",
                active
                  ? "bg-emerald-600/20 text-white ring-1 ring-emerald-500/50 ring-inset"
                  : "bg-black/20 text-slate-300 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              <span className="flex items-center gap-2">
                <RoleIcon className={cn("size-3.5", active ? "text-emerald-400" : "text-slate-400")} />
                <span className="text-xs font-semibold">{r.label}</span>
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-medium",
                  active ? "bg-emerald-500/25 text-emerald-300" : "bg-white/5 text-slate-400",
                )}
              >
                {r.limit}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MobileBar({ onMenu }: { onMenu: () => void }) {
  const attention = useAttentionCount();
  return (
    <div className="sticky top-0 z-30 lg:hidden">
      <div className="flex items-center justify-between border-b border-white/5 bg-[#0b1220] px-3 py-2">
        <Logo />
        <div className="flex items-center gap-2">
          {!!attention && (
            <Link
              to="/review"
              className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-900"
            >
              {attention} to review
            </Link>
          )}
          <button onClick={onMenu} className="grid size-10 place-items-center rounded-md text-white hover:bg-white/10" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ page header
/** Kept so titles can still mark a word; in the formal design it is plain ink. */
export function Hl({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  icon: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-emerald-700 uppercase dark:text-emerald-400">
          <Icon className="size-3.5" strokeWidth={2.2} />
          {eyebrow}
        </p>
        <h1 className="mt-1.5 text-[26px] leading-tight font-semibold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
