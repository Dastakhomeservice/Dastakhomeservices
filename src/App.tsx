import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { AuthView } from './components/AuthView';
import { CustomerPanel } from './components/CustomerPanel';
import { DocumentationView } from './components/DocumentationView';
import { HomeView } from './components/HomeView';
import { Navbar, type AppView } from './components/Navbar';
import { ProviderPanel } from './components/ProviderPanel';
import { ResetPasswordModal } from './components/ResetPasswordModal';
import { ServicesView } from './components/ServicesView';
import { SetupModal } from './components/SetupModal';
import { TrackBookingView } from './components/TrackBookingView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { apiFetch } from './lib/api';
import { DOCUMENTED_DEFAULT_CATEGORIES, type ServiceCategory } from './types/dastak';

function DastakShell() {
  const {
    loading,
    config,
    profile,
    authNotice,
    clearAuthNotice,
    oauthCompleted,
    clearOauthCompleted,
    signOut,
  } = useAuth();
  const [view, setView] = useState<AppView>('home');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [trackRef, setTrackRef] = useState('');
  const [categories, setCategories] = useState<ServiceCategory[]>(DOCUMENTED_DEFAULT_CATEGORIES);
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiFetch<{ categories: ServiceCategory[]; isPreview: boolean }>(
        '/api/categories'
      );
      if (res.categories && res.categories.length > 0) {
        setCategories(res.categories);
      }
    } catch {
      // Keep documented categories if server is offline
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (oauthCompleted && profile) {
      setView('dashboard');
      clearOauthCompleted();
    }
  }, [oauthCompleted, profile, clearOauthCompleted]);

  const handleSignOut = async () => {
    await signOut();
    setAuthInitialMode('login');
    setView('auth');
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setView('services');
  };

  const handleTrackReference = (ref: string) => {
    setTrackRef(ref);
    setView('track');
  };

  const handleNavigate = (nextView: AppView) => {
    if (nextView === 'dashboard' && !profile) {
      setAuthInitialMode('login');
      setView('auth');
      return;
    }
    setView(nextView);
  };

  const renderMainContent = () => {
    if (loading) {
      return (
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
          Loading DASTAK workspace...
        </div>
      );
    }

    switch (view) {
      case 'home':
        return (
          <HomeView
            categories={categories}
            profile={profile}
            supabaseConfigured={Boolean(config?.configured)}
            onSelectCategory={handleSelectCategory}
            onNavigateServices={() => {
              setSelectedCategoryId('');
              setView('services');
            }}
            onNavigateTrack={() => setView('track')}
            onNavigateAuth={(mode) => {
              setAuthInitialMode(mode);
              setView('auth');
            }}
            onNavigateDashboard={() => setView('dashboard')}
            onOpenSetupGuide={() => setSetupModalOpen(true)}
          />
        );

      case 'services':
        return (
          <ServicesView
            categories={categories}
            initialCategoryId={selectedCategoryId}
            profile={profile}
            supabaseConfigured={Boolean(config?.configured)}
            onRequireAuth={() => {
              setAuthInitialMode('login');
              setView('auth');
            }}
            onTrackBooking={handleTrackReference}
          />
        );

      case 'track':
        return (
          <TrackBookingView
            initialReference={trackRef}
            profile={profile}
            onRequireAuth={() => {
              setAuthInitialMode('login');
              setView('auth');
            }}
          />
        );

      case 'docs':
        return <DocumentationView />;

      case 'auth':
        return (
          <AuthView
            categories={categories}
            initialMode={authInitialMode}
            onSuccess={() => setView('dashboard')}
            onOpenSetupGuide={() => setSetupModalOpen(true)}
          />
        );

      case 'dashboard':
        if (!profile) {
          return (
            <AuthView
              categories={categories}
              initialMode="login"
              onSuccess={() => setView('dashboard')}
              onOpenSetupGuide={() => setSetupModalOpen(true)}
            />
          );
        }
        if (profile.role === 'admin') {
          return (
            <AdminPanel
              onCategoriesChanged={loadCategories}
              onTrackReference={handleTrackReference}
            />
          );
        }
        if (profile.role === 'provider') {
          return (
            <ProviderPanel
              categories={categories}
              onTrackReference={handleTrackReference}
            />
          );
        }
        return (
          <CustomerPanel
            onBrowseServices={() => {
              setSelectedCategoryId('');
              setView('services');
            }}
            onTrackReference={handleTrackReference}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentView={view}
        onNavigate={handleNavigate}
        profile={profile}
        onSignOut={handleSignOut}
      />

      {authNotice && view !== 'auth' && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-950">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              className="font-semibold text-amber-900 hover:text-amber-950 shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">{renderMainContent()}</div>

      <footer className="bg-[#0B2545] text-slate-300 border-t border-[#1A3A63] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/dastak-logo.png"
              alt="DASTAK Crest"
              className="h-10 w-10 rounded-full bg-white p-0.5 object-cover shrink-0"
            />
            <div>
              <p className="font-display text-sm font-bold text-white">
                DASTAK Home Service Management System
              </p>
              <p className="text-xs text-slate-400">
                Barani Institute Sahiwal · Software Engineering · Muhammad Abubakar (25-Arid-5902)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-white transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('services')}
              className="hover:text-white transition-colors"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('track')}
              className="hover:text-white transition-colors"
            >
              Track Booking
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('docs')}
              className="hover:text-white transition-colors"
            >
              Documentation
            </button>
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="text-[#F5C469] hover:text-white transition-colors"
            >
              Setup Guide
            </button>
          </div>
        </div>
      </footer>

      <SetupModal open={setupModalOpen} onClose={() => setSetupModalOpen(false)} />
      <ResetPasswordModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DastakShell />
    </AuthProvider>
  );
}
