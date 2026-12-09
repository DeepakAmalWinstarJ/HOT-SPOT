import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Compass,
  Heart,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo } from '@/components/ui/BrandLogo';

const USER_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile', icon: UserIcon },
  { to: '/saved', label: 'Saved Places', icon: Heart },
  { to: '/my-reviews', label: 'My Reviews', icon: MessageSquare },
  { to: '/contributions', label: 'Contributions', icon: Compass },
  { to: '/my-trips', label: 'My Trip Plans', icon: Calendar },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const UserShell: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, actions, children }) => {
  const { user, unreadCount } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="sticky top-24 rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
              <div className="flex items-center gap-3 border-b border-[#123F32]/10 pb-4">
                <BrandLogo variant="emblem" to="/" className="h-10 w-10 rounded-full bg-[#F7F5ED] p-0.5" />
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[#123F32]">
                    {user?.fullName}
                  </p>
                  <p className="truncate text-xs text-[#75827A]">@{user?.username}</p>
                </div>
              </div>

              <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible no-scrollbar">
                {USER_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                          isActive
                            ? 'bg-[#123F32] text-white'
                            : 'text-[#202A27] hover:bg-[#DCE9DF]/50'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      {item.to === '/notifications' && unreadCount > 0 && (
                        <span className="rounded-full bg-[#F49A35] px-2 py-0.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    className="flex shrink-0 items-center gap-2.5 rounded-xl bg-[#DCE9DF] px-3.5 py-2.5 text-xs font-bold text-[#123F32] hover:bg-[#21865B] hover:text-white"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Admin Portal
                  </NavLink>
                )}
              </nav>
            </div>
          </aside>

          {/* Main Area */}
          <div className="lg:col-span-9 space-y-6">
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:flex-row sm:items-center">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#123F32] sm:text-3xl">
                  {title}
                </h1>
                {subtitle && <p className="mt-1 text-sm text-[#75827A]">{subtitle}</p>}
              </div>
              {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
