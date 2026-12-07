import { NavLink, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronsLeft } from "lucide-react";
import { NAV_SECTIONS } from "@/config/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useUnreadCount } from "@/hooks/useNotifications";
import { prefetchRoute } from "@/lib/routePrefetch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { env } from "@/config/env";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onToggle, onNavigate }: SidebarProps) {
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const { data: unread } = useUnreadCount();
  const { pathname, search } = useLocation();

  return (
    <div className="flex h-full flex-col bg-sidebar">
      {/* Brand */}
      <div
        className={cn(
          "flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4",
          collapsed && "justify-center px-0"
        )}
      >
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl overflow-hidden bg-background/50 p-1 shadow-glow border border-sidebar-border">
          <img src="/brand/ssn-logo.webp" alt="Srikrishna Seva Niketan" className="h-full w-full object-contain" />
        </div>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[15px] font-bold text-sidebar-foreground">
              Srikrishna Seva Niketan
            </p>
            <p className="truncate text-[11px] text-muted-foreground font-medium">
              Admin Panel
            </p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(
            (item) => !item.permission || hasPermission(item.permission)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={section.title}>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {section.title}
                </p>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const badge =
                    item.badgeKey === "notifications" && unread ? unread : 0;
                  const hasQuery = item.to.includes("?");
                  const normalizedCurrent =
                    pathname === "/payments" && !search ? "/payments?tab=client" : `${pathname}${search}`;
                  const queryActive = hasQuery ? normalizedCurrent === item.to : false;

                  const link = (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      onClick={onNavigate}
                      onMouseEnter={() => prefetchRoute(item.to, qc)}
                      onFocus={() => prefetchRoute(item.to, qc)}
                      className={({ isActive }) => {
                        const active = hasQuery ? queryActive : isActive;
                        return cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all",
                          collapsed && "justify-center px-0",
                          active
                            ? "bg-primary/10 text-accent"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        );
                      }}
                    >
                      {({ isActive }) => {
                        const active = hasQuery ? queryActive : isActive;
                        return (
                        <>
                          {active && (
                            <motion.span
                              layoutId="active-nav"
                              className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary"
                            />
                          )}
                          <Icon className="h-[18px] w-[18px] shrink-0" />
                          {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                          {!collapsed && badge > 0 && (
                            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                          {collapsed && badge > 0 && (
                            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                          )}
                        </>
                        );
                      }}
                    </NavLink>
                  );

                  return collapsed ? (
                    <Tooltip key={item.to} delayDuration={0}>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={onToggle}
          className={cn(
            "hidden w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground lg:flex",
            collapsed && "justify-center px-0"
          )}
        >
          <ChevronsLeft
            className={cn("h-[18px] w-[18px] transition-transform", collapsed && "rotate-180")}
          />
          {!collapsed && <span>Collapse</span>}
        </button>
        {!collapsed && (
          <p className="mt-2 px-3 text-[11px] text-muted-foreground/60">
            {env.APP_NAME}
          </p>
        )}
      </div>
    </div>
  );
}
