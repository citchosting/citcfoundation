import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(user.role, item.permission),
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#14213D] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-white">CITC Foundation</p>
          <p className="text-xs text-slate-300">CMS Admin</p>
        </div>
        <button
          type="button"
          className="rounded p-1 text-slate-300 hover:bg-white/10 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1F6F4A] text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-medium text-white">{user.name}</p>
        <p className="truncate text-xs text-slate-300">{user.role.replace('_', ' ')}</p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 md:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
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

        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
