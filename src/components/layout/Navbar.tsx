import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Compass,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Search,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/CommonUI';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore', to: '/explore' },
  { label: 'Map', to: '/map' },
  { label: 'Radar', to: '/radar' },
  { label: 'Categories', to: '/categories' },
  { label: 'Trip Planner', to: '/planner' },
  { label: 'Community', to: '/community' },
];

export const Navbar: React.FC = () => {
  const { user, unreadCount, logout } = useAuth();
  const { location: activeLoc, setLocation, detectCurrentLocation, detecting } = useLocationContext();
  const { showToast } = useToast();
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const isHome = routerLocation.pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setLocationMenuOpen(false);
    setProfileMenuOpen(false);
  }, [routerLocation.pathname]);

  const isTransparentHero = isHome && !scrolled;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchModalOpen(false);
    navigate(`/explore${quickQuery.trim() ? `?q=${encodeURIComponent(quickQuery.trim())}` : ''}`);
  };

  const handleDetectLocation = async () => {
    const res = await detectCurrentLocation();
    showToast(res.message, res.ok ? 'success' : 'info');
    setLocationMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out cleanly.', 'info');
    navigate('/');
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[900] transition-all duration-300 ${
          isTransparentHero
            ? 'bg-gradient-to-b from-[#092C25]/70 via-[#092C25]/35 to-transparent text-white'
            : 'border-b border-[#123F32]/10 bg-[#F7F5ED]/96 text-[#202A27] shadow-xs backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Official Logo + Name */}
          <BrandLogo variant="navbar" tone={isTransparentHero ? 'light' : 'dark'} />

          {/* Center: Main Links */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative rounded-full px-3.5 py-2 text-sm font-medium transition ${
                    isTransparentHero
                      ? isActive
                        ? 'bg-white/15 text-white'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                      : isActive
                        ? 'text-[#123F32] font-semibold'
                        : 'text-[#202A27]/80 hover:bg-[#DCE9DF]/50 hover:text-[#123F32]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && !isTransparentHero && (
                      <span className="absolute inset-x-4 -bottom-0.5 h-0.5 rounded-full bg-[#21865B]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            {/* Quick Search Icon */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              aria-label="Search hidden spots"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                isTransparentHero
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#123F32]/15 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Location Selector */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setLocationMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  isTransparentHero
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-[#123F32]/15 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 text-[#F49A35]" />
                <span className="max-w-[125px] truncate">{activeLoc.label.split(',')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-75" />
              </button>

              {locationMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#123F32]/12 bg-white p-2 text-[#202A27] shadow-xl">
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={detecting}
                    className="flex w-full items-center gap-2 rounded-xl bg-[#DCE9DF]/60 px-3 py-2 text-left text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
                  >
                    <Navigation className="h-3.5 w-3.5 text-[#21865B]" />
                    {detecting ? 'Detecting GPS...' : 'Use Current GPS Location'}
                  </button>
                  <div className="my-1.5 border-t border-[#123F32]/10" />
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#75827A]">
                    Select Discovery Hub
                  </p>
                  <div className="max-h-56 overflow-y-auto">
                    {PRESET_LOCATIONS.map((loc) => (
                      <button
                        key={loc.label}
                        type="button"
                        onClick={() => {
                          setLocation(loc);
                          setLocationMenuOpen(false);
                          showToast(`Discovery origin set to ${loc.label}`, 'success');
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                          activeLoc.label === loc.label
                            ? 'bg-[#123F32] font-semibold text-white'
                            : 'hover:bg-[#F7F5ED]'
                        }`}
                      >
                        <span>{loc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Saved Places Icon */}
            <Link
              to={user ? '/saved' : '/login'}
              aria-label="Saved places"
              className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full border transition ${
                isTransparentHero
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#123F32]/15 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
              }`}
            >
              <Heart className="h-4 w-4" />
            </Link>

            {/* Notifications (when logged in) */}
            {user && (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  isTransparentHero
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-[#123F32]/15 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
                }`}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F49A35] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}

            {/* Profile Avatar or Login */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-xs font-semibold transition ${
                    isTransparentHero
                      ? 'border-white/30 bg-white/15 text-white hover:bg-white/25'
                      : 'border-[#123F32]/15 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
                  }`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#21865B] text-xs font-bold text-white">
                    {user.fullName
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)}
                  </span>
                  <span className="hidden md:inline max-w-[96px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-75" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#123F32]/12 bg-white p-2 text-[#202A27] shadow-xl">
                    <div className="border-b border-[#123F32]/10 px-3 py-2">
                      <p className="truncate text-xs font-bold text-[#123F32]">{user.fullName}</p>
                      <p className="truncate text-[11px] text-[#75827A]">{user.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5 text-xs font-medium">
                      <Link
                        to="/dashboard"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F7F5ED]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#21865B]" />
                        Explorer Dashboard
                      </Link>
                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F7F5ED]"
                      >
                        <UserIcon className="h-4 w-4 text-[#21865B]" />
                        My Profile
                      </Link>
                      <Link
                        to="/saved"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F7F5ED]"
                      >
                        <Heart className="h-4 w-4 text-[#21865B]" />
                        Saved Places
                      </Link>
                      <Link
                        to="/contributions"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F7F5ED]"
                      >
                        <Compass className="h-4 w-4 text-[#21865B]" />
                        Suggest / Contributions
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F7F5ED]"
                      >
                        <Settings className="h-4 w-4 text-[#21865B]" />
                        Account Settings
                      </Link>
                      {user.role === 'admin' && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2.5 rounded-xl bg-[#DCE9DF]/60 px-3 py-2 font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
                        >
                          <ShieldCheck className="h-4 w-4 text-[#123F32]" />
                          Admin Portal
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/login"
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    isTransparentHero
                      ? 'bg-white text-[#123F32] hover:bg-[#F7F5ED]'
                      : 'bg-[#123F32] text-white hover:bg-[#092C25]'
                  }`}
                >
                  Sign In
                </Link>
              </div>
            )}

            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className={`flex h-9 w-9 items-center justify-center rounded-full border lg:hidden ${
                isTransparentHero
                  ? 'border-white/25 bg-white/10 text-white'
                  : 'border-[#123F32]/15 bg-white text-[#123F32]'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Navigation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[1050] lg:hidden">
          <div
            className="absolute inset-0 bg-[#092C25]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative ml-auto flex h-full w-80 max-w-[85vw] flex-col justify-between bg-[#F7F5ED] p-6 shadow-2xl">
            <div className="overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#123F32]/10 pb-4">
                <BrandLogo variant="navbar" tone="dark" to="/" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-[#123F32] hover:bg-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 rounded-xl bg-white p-3 border border-[#123F32]/10">
                <p className="text-[11px] font-semibold text-[#75827A]">Discovery Origin</p>
                <p className="mt-0.5 text-xs font-semibold text-[#123F32]">{activeLoc.label}</p>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#21865B]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Use Current GPS
                </button>
              </div>

              <nav className="mt-5 flex flex-col gap-1">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#123F32] text-white font-semibold'
                          : 'text-[#202A27] hover:bg-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <NavLink
                  to="/districts"
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#123F32] text-white font-semibold' : 'text-[#202A27] hover:bg-white'
                    }`
                  }
                >
                  India States &amp; Districts
                </NavLink>
                <NavLink
                  to="/road-trip"
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#123F32] text-white font-semibold' : 'text-[#202A27] hover:bg-white'
                    }`
                  }
                >
                  Multi-Stop Road Trip
                </NavLink>
                <NavLink
                  to="/weekend-escapes"
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#123F32] text-white font-semibold' : 'text-[#202A27] hover:bg-white'
                    }`
                  }
                >
                  Weekend Escapes
                </NavLink>
                <NavLink
                  to="/about"
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#123F32] text-white font-semibold' : 'text-[#202A27] hover:bg-white'
                    }`
                  }
                >
                  About HotSpot
                </NavLink>
                <NavLink
                  to="/contact"
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#123F32] text-white font-semibold' : 'text-[#202A27] hover:bg-white'
                    }`
                  }
                >
                  Contact & Help
                </NavLink>
              </nav>
            </div>

            <div className="border-t border-[#123F32]/10 pt-4">
              {user ? (
                <div className="space-y-2">
                  <Link
                    to="/dashboard"
                    className="flex w-full items-center justify-center rounded-full bg-[#123F32] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Open Explorer Dashboard
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      to="/admin"
                      className="flex w-full items-center justify-center rounded-full border border-[#123F32] px-4 py-2 text-xs font-semibold text-[#123F32]"
                    >
                      Admin Portal
                    </Link>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/login"
                    className="flex items-center justify-center rounded-full border border-[#123F32] px-4 py-2.5 text-sm font-semibold text-[#123F32]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="flex items-center justify-center rounded-full bg-[#123F32] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Join Free
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Quick Search Modal */}
      <Modal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        title="Search Hidden Destinations"
      >
        <form onSubmit={handleQuickSearch} className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#75827A]" />
            <input
              type="text"
              autoFocus
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search waterfalls, Valparai, Coimbatore, shola lakes..."
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/60 py-3 pl-10 pr-4 text-sm text-[#202A27] focus:border-[#21865B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {['Waterfalls', 'Coimbatore', 'Nilgiris', 'Viewpoints', 'Low Risk'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setSearchModalOpen(false);
                  navigate(`/explore?q=${encodeURIComponent(chip)}`);
                }}
                className="rounded-full bg-[#DCE9DF]/60 px-3 py-1 text-xs font-medium text-[#123F32] hover:bg-[#DCE9DF]"
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSearchModalOpen(false)}
              className="rounded-full border border-[#123F32]/20 px-4 py-2 text-xs font-semibold text-[#75827A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#092C25]"
            >
              Search Spots
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
