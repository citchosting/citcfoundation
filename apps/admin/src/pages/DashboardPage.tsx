import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  FileText,
  Layers,
  Heart,
  FolderOpen,
  Images,
  Mail,
  Inbox,
  Settings,
  ExternalLink,
  History,
} from 'lucide-react';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';

interface SubmissionItem {
  id: string;
  data: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

interface DashboardResponse {
  data: {
    counts: {
      publishedPages: number;
      draftPages: number;
      scheduledPages: number;
      publishedPrograms: number;
      publishedCampaigns: number;
      publishedPosts: number;
      publishedAlbums: number;
      mediaFiles: number;
      newsletterSubscribers: number;
      unreadSubmissions: number;
      unreadContact: number;
      unreadVolunteer: number;
    };
    recentSubmissions: {
      contact: SubmissionItem[];
      volunteer: SubmissionItem[];
    };
    recentChanges: Array<{
      id: string;
      action: string;
      resource: string;
      summary: string;
      createdAt: string;
      user: { name: string; email: string } | null;
    }>;
  };
}

function SubmissionCard({
  title,
  unreadCount,
  items,
  emptyLabel,
}: {
  title: string;
  unreadCount: number;
  items: SubmissionItem[];
  emptyLabel: string;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[#14213D]">{title}</h2>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#1F6F4A] px-2 py-0.5 text-xs font-semibold text-white">
              {unreadCount} unread
            </span>
          )}
        </div>
        <Link to="/forms" className="text-xs font-semibold text-[#1F6F4A] hover:underline">
          Open Inbox →
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => {
            const name = String(item.data.name ?? item.data.fullName ?? 'Anonymous');
            const email = String(item.data.email ?? '');
            const detail = String(
              item.data.subject ?? item.data.areaOfInterest ?? item.data.message ?? '',
            );
            return (
              <li key={item.id}>
                <Link
                  to="/forms"
                  className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#1F6F4A]" aria-label="Unread" />
                      )}
                      <p className="truncate text-sm font-medium text-slate-900">{name}</p>
                      {email && <span className="truncate text-xs text-slate-500">({email})</span>}
                    </div>
                    {detail && <p className="mt-0.5 truncate text-xs text-slate-600">{detail}</p>}
                  </div>
                  <time className="shrink-0 text-[11px] text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<DashboardResponse>('/api/v1/admin/dashboard'),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading dashboard...</p>;
  }
  if (error || !data) {
    return <p className="text-sm text-red-600">Failed to load dashboard.</p>;
  }

  const { counts, recentSubmissions, recentChanges } = data.data;
  const publicUrl =
    typeof window !== 'undefined' && window.location.port === '5174'
      ? `${window.location.protocol}//${window.location.hostname}:5173/`
      : '/';

  const quickActions = [
    { label: 'Manage Pages', to: '/pages', icon: FileText, perm: 'pages.read' as const },
    { label: 'NGO Content', to: '/content', icon: Layers, perm: 'content.read' as const },
    { label: 'Campaigns', to: '/campaigns', icon: Heart, perm: 'content.read' as const },
    { label: 'Media Library', to: '/media', icon: FolderOpen, perm: 'media.read' as const },
    { label: 'Photo Gallery', to: '/gallery', icon: Images, perm: 'albums.read' as const },
    { label: 'Forms Inbox', to: '/forms', icon: Inbox, perm: 'forms.read' as const },
    { label: 'Newsletter', to: '/newsletter', icon: Mail, perm: 'forms.read' as const },
    { label: 'Site & SEO Settings', to: '/settings', icon: Settings, perm: 'settings.read' as const },
  ].filter((a) => !user || hasPermission(user.role, a.perm));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Quick overview of pages, content, form submissions, and recent activity.
          </p>
        </div>
        <a
          href={publicUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
        >
          <span>View Live Website</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Clickable Summary Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link
          to="/pages"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#14213D]/40 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Pages</p>
          <p className="mt-1.5 text-2xl font-bold text-[#14213D]">{counts.publishedPages}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {counts.draftPages} drafts · {counts.scheduledPages} scheduled
          </p>
        </Link>

        <Link
          to="/forms"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#1F6F4A]/50 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Unread Inbox</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1F6F4A]">{counts.unreadSubmissions}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {counts.unreadContact} contact · {counts.unreadVolunteer} volunteer
          </p>
        </Link>

        <Link
          to="/campaigns"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#14213D]/40 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Live Campaigns</p>
          <p className="mt-1.5 text-2xl font-bold text-[#14213D]">{counts.publishedCampaigns}</p>
          <p className="mt-1 text-[11px] text-slate-500">Fundraising &amp; appeals</p>
        </Link>

        <Link
          to="/content"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#14213D]/40 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Programs &amp; News</p>
          <p className="mt-1.5 text-2xl font-bold text-[#14213D]">
            {counts.publishedPrograms + counts.publishedPosts}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {counts.publishedPrograms} programs · {counts.publishedPosts} posts
          </p>
        </Link>

        <Link
          to="/media"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#14213D]/40 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Media &amp; Gallery</p>
          <p className="mt-1.5 text-2xl font-bold text-[#14213D]">{counts.mediaFiles}</p>
          <p className="mt-1 text-[11px] text-slate-500">{counts.publishedAlbums} published albums</p>
        </Link>

        <Link
          to="/newsletter"
          className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-[#14213D]/40 hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Subscribers</p>
          <p className="mt-1.5 text-2xl font-bold text-[#14213D]">{counts.newsletterSubscribers}</p>
          <p className="mt-1 text-[11px] text-slate-500">Active newsletter emails</p>
        </Link>
      </div>

      {/* Clickable Quick Actions */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-[#14213D]">Quick Actions</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-4">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-[#14213D] transition hover:border-[#14213D]/30 hover:bg-slate-100"
              >
                <Icon className="h-4 w-4 shrink-0 text-[#1F6F4A]" />
                <span>{act.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Both Forms Submissions (Contact & Volunteer) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SubmissionCard
          title="Contact Form Submissions"
          unreadCount={counts.unreadContact}
          items={recentSubmissions.contact}
          emptyLabel="No contact inquiries yet."
        />
        <SubmissionCard
          title="Volunteer Form Submissions"
          unreadCount={counts.unreadVolunteer}
          items={recentSubmissions.volunteer}
          emptyLabel="No volunteer applications yet."
        />
      </div>

      {/* Recent Audit Logs */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#14213D]" />
            <h2 className="text-base font-semibold text-[#14213D]">Recent Activity Logs</h2>
          </div>
          {user && hasPermission(user.role, 'audit.read') && (
            <Link to="/audit-logs" className="text-xs font-semibold text-[#1F6F4A] hover:underline">
              View All Logs →
            </Link>
          )}
        </div>
        {recentChanges.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No recent changes recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentChanges.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">{item.summary}</p>
                  <p className="text-xs text-slate-500">
                    {item.user ? `${item.user.name} (${item.user.email})` : 'System'} · {item.action}
                  </p>
                </div>
                <time className="text-xs text-slate-500">
                  {new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
