import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../types/dastak';

export type AppView = 'home' | 'services' | 'track' | 'docs' | 'auth' | 'dashboard';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  profile: UserProfile | null;
  onSignOut: () => Promise<void>;
}

export function Navbar({ currentView, onNavigate, profile, onSignOut }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'services', label: 'Services' },
    { id: 'track', label: 'Track Booking' },
    { id: 'docs', label: 'Documentation' },
    ...(profile
      ? [
          {
            id: 'dashboard' as AppView,
            label:
              profile.role === 'admin'
                ? 'Admin Panel'
                : profile.role === 'provider'
                ? 'Provider Panel'
                : 'Customer Panel',
          },
        ]
      : []),
  ];

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B2545] text-white border-b border-[#1A3A63]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark + logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] rounded"
        >
          <img
            src="/assets/dastak-logo.png"
            alt="DASTAK Logo"
            className="h-10 w-10 rounded-full object-cover bg-white p-0.5 shrink-0"
          />
          <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            DASTAK
          </span>
        </button>

        {/* Zone 2: Single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] ${
                  active
                    ? 'text-[#F5C469] border-[#D4A24C]'
                    : 'text-slate-200 border-transparent hover:text-white hover:border-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {profile ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#B8863B] text-white hover:bg-[#9E702B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C469]"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('auth')}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#B8863B] text-white hover:bg-[#9E702B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C469]"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-200 hover:text-white hover:bg-[#13315C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C]"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#071A33] border-t border-[#1A3A63] px-4 py-4 space-y-2">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#13315C] text-[#F5C469]'
                    : 'text-slate-200 hover:bg-[#13315C] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#1A3A63]">
            {profile ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void onSignOut();
                }}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#B8863B] text-white hover:bg-[#9E702B]"
              >
                Sign Out ({profile.full_name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#B8863B] text-white hover:bg-[#9E702B]"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
