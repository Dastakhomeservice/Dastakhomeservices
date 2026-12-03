import { ArrowRight, CheckCircle2, FileSearch, ShieldCheck, UserCheck } from 'lucide-react';
import type { ServiceCategory, UserProfile } from '../types/dastak';
import { CategoryIcon } from './CategoryIcon';

interface HomeViewProps {
  categories: ServiceCategory[];
  profile: UserProfile | null;
  supabaseConfigured: boolean;
  onSelectCategory: (categoryId: string) => void;
  onNavigateServices: () => void;
  onNavigateTrack: () => void;
  onNavigateAuth: (mode: 'login' | 'register') => void;
  onNavigateDashboard: () => void;
  onOpenSetupGuide: () => void;
}

export function HomeView({
  categories,
  profile,
  supabaseConfigured,
  onSelectCategory,
  onNavigateServices,
  onNavigateTrack,
  onNavigateAuth,
  onNavigateDashboard,
  onOpenSetupGuide,
}: HomeViewProps) {
  return (
    <div className="bg-slate-50">
      {!supabaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-amber-900">
              <strong>Setup Notice:</strong> Supabase credentials are not configured yet. Public documentation and categories are visible; configure environment secrets to enable live sign-in, provider verification, and bookings.
            </p>
            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="text-xs font-semibold px-3 py-1.5 rounded-md bg-[#0B2545] text-white hover:bg-[#13315C] whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Setup Instructions
            </button>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-[#0B2545] text-white border-b border-[#1A3A63]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wider text-[#F5C469] mb-3">
                DASTAK HOME SERVICE MANAGEMENT SYSTEM · BARANI INSTITUTE SAHIWAL
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight text-balance mb-5">
                Reliable Home Services, Verified &amp; Tracked at Your Doorstep
              </h1>
              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl mb-8">
                DASTAK connects families, tenants, and homeowners with Admin-verified local technicians across plumbing, electrics, cleaning, AC maintenance, appliance repairs, painting, and carpentry — replacing messy phone calls with structured booking reference tracking.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onNavigateServices}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Browse Services &amp; Providers</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {profile ? (
                  <button
                    type="button"
                    onClick={onNavigateDashboard}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-400/50 hover:border-white text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      Open{' '}
                      {profile.role === 'admin'
                        ? 'Admin Panel'
                        : profile.role === 'provider'
                        ? 'Provider Panel'
                        : 'Customer Panel'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('register')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-400/50 hover:border-white text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Create Account</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onNavigateTrack}
                  className="text-sm font-medium text-[#F5C469] hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Track Reference Number
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="w-full max-w-md bg-[#13315C] border border-[#254B7C] rounded-2xl p-8 flex flex-col items-center text-center">
                <img
                  src="/assets/dastak-logo.png"
                  alt="DASTAK Official Crest — Barani Institute Sahiwal"
                  className="w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-white p-1.5 object-contain shadow-lg mb-6"
                />
                <p className="font-display text-lg font-bold text-white mb-1">
                  Systematic Household Service Portal
                </p>
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs">
                  Centralized database for service requests, verified provider credentials, status progress updates, and complete booking history.
                </p>
              </div>
            </div>
          </div>

          {/* 4-Column Workflow Strip below hero split */}
          <div className="mt-12 pt-8 border-t border-[#1E416E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">01. Verified Providers Only</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Every service provider submits CNIC and skills and stays pending until Admin approval.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">02. Simple Booking Form</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Select a category, describe your issue, provide address &amp; time without long questionnaires.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSearch className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">03. Unique Reference Tracking</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Receive a DST reference ID immediately and follow Pending, Accepted, In Progress &amp; Completed states.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">04. Role-Protected Access</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Separate Customer, Service Provider, and Administrator panels secured with PostgreSQL RLS.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Service Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2545]">
              Home Service Categories
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Select a category below to view verified local providers, their skills, service areas, and estimated visit rates. Actual cost depends on the service required.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateServices}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B2545] hover:text-[#B8863B] whitespace-nowrap shrink-0"
          >
            <span>View All Providers</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.id)}
              className="group text-left bg-white rounded-xl border border-slate-200 p-6 hover:border-[#B8863B] transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="w-11 h-11 rounded-lg bg-[#FDF6E7] text-[#0B2545] flex items-center justify-center mb-4 group-hover:bg-[#0B2545] group-hover:text-[#F5C469] transition-colors">
                  <CategoryIcon iconKey={category.icon_key} className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#0B2545] mb-2">
                  {category.name}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                  {category.description}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-mono-tabular">
                  Est. PKR {category.estimated_cost_min.toLocaleString()} –{' '}
                  {category.estimated_cost_max.toLocaleString()}
                </span>
                <span className="font-semibold text-[#B8863B] group-hover:translate-x-0.5 transition-transform">
                  Find Providers →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
