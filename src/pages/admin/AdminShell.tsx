import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  MapPin,
  MessageSquareWarning,
  Users,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuth } from '@/context/AuthContext';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/submissions', label: 'Verification Queue', icon: CheckSquare },
  { to: '/admin/destinations', label: 'Destinations', icon: MapPin },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/reviews', label: 'Review Moderation', icon: MessageSquareWarning },
  { to: '/admin/categories', label: 'Categories', icon: FolderKanban },
  { to: '/admin/analytics', label: 'Reports & Analytics', icon: BarChart3 },
];

export const AdminShell: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, actions, children }) => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-20 pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Admin Sidebar */}
          <aside className="lg:col-span-3">
            <div className="sticky top-24 rounded-3xl bg-[#092C25] p-5 text-white editorial-shadow-lg">
              <div className="flex items-center gap-3 border-b border-white/15 pb-4">
                <BrandLogo variant="emblem" to="/admin" className="h-10 w-10 rounded-full bg-white p-0.5" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#E9BD7C]">Admin Console</p>
                  <p className="truncate text-xs text-white/75">{user?.fullName}</p>
                </div>
              </div>

              <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible no-scrollbar">
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                          isActive
                            ? 'bg-[#21865B] text-white'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>

              <div className="mt-5 border-t border-white/15 pt-4">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E9BD7C] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Switch to Explorer View
                </Link>
              </div>
            </div>
          </aside>

          {/* Admin Content */}
          <main className="lg:col-span-9 space-y-6">
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#123F32]/12 bg-white p-6 editorial-shadow sm:flex-row sm:items-center">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#21865B]">
                  HotSpot Operations
                </span>
                <h1 className="font-display text-2xl font-extrabold text-[#123F32]">{title}</h1>
                {subtitle && <p className="mt-0.5 text-xs text-[#75827A]">{subtitle}</p>}
              </div>
              {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};
