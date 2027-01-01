import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  FileText,
  Images,
  FolderOpen,
  Layers,
  Menu as MenuIcon,
  Inbox,
  Mail,
  Heart,
  Settings,
  Users,
  History,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { hasPermission, type Permission } from '@citcf/shared';
import { useAuth } from '../contexts/AuthContext.js';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.read' },
  { to: '/pages', label: 'Pages', icon: FileText, permission: 'pages.read' },
  { to: '/gallery', label: 'Gallery', icon: Images, permission: 'albums.read' },
  { to: '/media', label: 'Media', icon: FolderOpen, permission: 'media.read' },
  { to: '/content', label: 'Content', icon: Layers, permission: 'content.read' },
  { to: '/campaigns', label: 'Campaigns', icon: Heart, permission: 'content.read' },
  { to: '/menus', label: 'Menus', icon: MenuIcon, permission: 'menus.read' },
  { to: '/forms', label: 'Forms', icon: Inbox, permission: 'forms.read' },
  { to: '/newsletter', label: 'Newsletter', icon: Mail, permission: 'forms.read' },
  { to: '/settings', label: 'Settings', icon: Settings, permission: 'settings.read' },
  { to: '/users', label: 'Users', icon: Users, permission: 'users.read' },
  { to: '/audit-logs', label: 'Audit Log', icon: History, permission: 'audit.read' },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const siteCtxQuery = useQuery({
    queryKey: ['public-site-context'],
    queryFn: async () => {
      const res = await fetch('/api/v1/public/site-context');
      if (!res.ok) return null;
      return (await res.json()) as { data?: { settings?: { site?: { faviconUrl?: string | null } } } };
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    const iconUrl = siteCtxQuery.data?.data?.settings?.site?.faviconUrl;
    if (!iconUrl) return;
    const iconType = iconUrl.endsWith('.webp') ? 'image/webp' : iconUrl.endsWith('.png') ? 'image/png' : undefined;
    for (const rel of ['icon', 'shortcut icon']) {
      let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
      }
      if (iconType) el.setAttribute('type', iconType);
      el.setAttribute('href', iconUrl);
    }
  }, [siteCtxQuery.data]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('citc_admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  if (!user) return null;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('citc_admin_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(user.role, item.permission, user.customPermissions),
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-[#14213D] text-white">
        <div
          className={`flex items-center border-b border-white/10 py-4 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-wide text-white">CITC Foundation</p>
              <p className="text-xs text-slate-300">CMS Admin</p>
            </div>
          )}
          {isMobile ? (
            <button
              type="button"
              className="rounded p-1 text-slate-300 hover:bg-white/10"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Admin navigation">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={isCollapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center rounded-md py-2 text-sm font-medium transition-colors ${
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-[#1F6F4A] text-white'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className={`border-t border-white/10 ${isCollapsed ? 'p-2.5' : 'p-4'}`}>
          {!isCollapsed && (
            <>
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-300">{user.role.replace('_', ' ')}</p>
            </>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? 'Sign out' : undefined}
            aria-label="Sign out"
            className={`flex w-full items-center justify-center gap-2 rounded-md bg-white/10 py-2 text-xs font-medium text-white hover:bg-white/20 ${
              isCollapsed ? 'px-2' : 'mt-3 px-3'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside
        className={`hidden md:sticky md:top-0 md:block md:h-screen md:shrink-0 md:transition-[width] md:duration-200 ${
          collapsed ? 'md:w-16' : 'md:w-60'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full w-64 shrink-0">{renderSidebar(true)}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md border border-slate-200 p-2 text-slate-700"
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-[#14213D]">CITC Foundation Admin</span>
          <span className="w-9" />
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
