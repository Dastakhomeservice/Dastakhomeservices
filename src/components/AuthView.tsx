import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import type { ServiceCategory, UserRole } from '../types/dastak';

interface AuthViewProps {
  categories: ServiceCategory[];
  initialMode?: 'login' | 'register';
  onSuccess: (role: UserRole) => void;
  onOpenSetupGuide: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+0-9\s()-]{7,25}$/;
const CNIC_REGEX = /^\d{5}-?\d{7}-?\d{1}$/;

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthView({
  categories,
  initialMode = 'login',
  onSuccess,
  onOpenSetupGuide,
}: AuthViewProps) {
  const {
    signIn,
    signInWithGoogle,
    registerCustomer,
    registerProvider,
    requestPasswordReset,
    authNotice,
    clearAuthNotice,
    config,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);

  // Login & Forgot Password state
  const [loginRole, setLoginRole] = useState<UserRole>('customer');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Registration state (Strictly customer or provider — NEVER admin)
  const [regRole, setRegRole] = useState<'customer' | 'provider'>('customer');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [city, setCity] = useState('Sahiwal');
  const [address, setAddress] = useState('');

  // Provider-specific registration fields
  const [cnicNumber, setCnicNumber] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState('2');
  const [serviceAreasText, setServiceAreasText] = useState('Farid Town, Civil Lines');
  const [availabilitySchedule, setAvailabilitySchedule] = useState('Mon - Sat, 9:00 AM - 7:00 PM');
  const [estimatedRate, setEstimatedRate] = useState('1200');
  const [bio, setBio] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleExternalUrl, setGoogleExternalUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const supabaseReady = Boolean(config?.configured);

  const handleGoogleContinue = async (targetRole: 'customer' | 'provider') => {
    setErrorMsg('');
    setSuccessMsg('');
    setGoogleExternalUrl(null);
    clearAuthNotice();
    setGoogleLoading(true);
    try {
      const res = await signInWithGoogle(targetRole);
      if (res.externalLinkUrl) {
        setGoogleExternalUrl(res.externalLinkUrl);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google Sign-In.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginEmail.trim() || !loginPassword) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (!EMAIL_REGEX.test(loginEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signIn(loginEmail, loginPassword, loginRole);
      onSuccess(profile.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const targetEmail = resetEmail.trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }
    if (!EMAIL_REGEX.test(targetEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(targetEmail);
      setSuccessMsg(
        `If an account exists for ${targetEmail}, a password reset link has been sent to that email address.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!PHONE_REGEX.test(phone.trim())) {
      setErrorMsg('Please enter a valid mobile number (e.g. 0300-1234567).');
      return;
    }
    if (!EMAIL_REGEX.test(regEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Password and confirmation password do not match.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('Please enter your city.');
      return;
    }

    if (regRole === 'provider') {
      if (!CNIC_REGEX.test(cnicNumber.trim())) {
        setErrorMsg('Please enter a valid 13-digit CNIC number (e.g. 36502-1234567-1).');
        return;
      }
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (selectedCategoryIds.length === 0) {
        setErrorMsg('Please select at least one service category you offer.');
        return;
      }
      if (skills.length === 0) {
        setErrorMsg('Please list at least one specific skill (comma-separated).');
        return;
      }
      const areas = serviceAreasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (areas.length === 0) {
        setErrorMsg('Please list at least one service area where you operate.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (regRole === 'customer') {
        const result = await registerCustomer({
          full_name: fullName,
          phone,
          email: regEmail,
          password: regPassword,
          city,
          address,
        });
        if (result.requiresEmailConfirmation) {
          setSuccessMsg(
            'Customer account created! Please check your email inbox to confirm your address, then sign in.'
          );
          setMode('login');
          setLoginRole('customer');
          setLoginEmail(regEmail);
        } else {
          onSuccess('customer');
        }
      } else {
        const validCategoryIds = selectedCategoryIds.filter((id) => !id.startsWith('preview-'));
        const skills = skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const areas = serviceAreasText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const result = await registerProvider({
          full_name: fullName,
          phone,
          email: regEmail,
          password: regPassword,
          cnic_number: cnicNumber,
          city,
          address,
          category_ids: validCategoryIds,
          skills,
          experience_years: Number(experienceYears) || 0,
          service_areas: areas,
          availability_schedule: availabilitySchedule,
          estimated_rate_pkr: Number(estimatedRate) || 1000,
          bio,
        });
        if (result.requiresEmailConfirmation) {
          setSuccessMsg(
            'Service Provider account created and marked Pending Admin Verification. Please confirm your email, then sign in.'
          );
          setMode('login');
          setLoginRole('provider');
          setLoginEmail(regEmail);
        } else {
          onSuccess('provider');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {!supabaseReady && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Supabase Connection Required for Live Sign-In & Registration
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Configure <span className="font-mono-tabular">SUPABASE_URL</span>,{' '}
                <span className="font-mono-tabular">SUPABASE_ANON_KEY</span>, and{' '}
                <span className="font-mono-tabular">SUPABASE_SERVICE_ROLE_KEY</span> in environment secrets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0B2545] text-white hover:bg-[#13315C] whitespace-nowrap shrink-0"
          >
            View Setup Guide
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Brand Context Panel */}
        <div className="lg:col-span-5 bg-[#0B2545] text-white rounded-2xl p-8 flex flex-col justify-between border border-[#1A3A63]">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <img
                src="/assets/dastak-logo.png"
                alt="DASTAK Crest"
                className="w-14 h-14 rounded-full bg-white p-0.5 object-cover"
              />
              <div>
                <h1 className="font-display text-2xl font-bold text-white">DASTAK</h1>
                <p className="text-xs text-[#F5C469]">Home Service Management System</p>
              </div>
            </div>

            <h2 className="font-display text-xl font-semibold text-white mb-3 text-balance">
              Role-Protected Household & Provider Portal
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Sign in to book verified home service professionals, track service requests with unique reference numbers, or manage incoming jobs.
            </p>

            <div className="space-y-4 border-t border-[#1E416E] pt-6">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-white">Customers</p>
                  <p className="text-xs text-slate-300">
                    Browse verified providers, submit booking requests, track live status, and view service history.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Wrench className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-white">Service Providers</p>
                  <p className="text-xs text-slate-300">
                    Register with skills & CNIC. All new providers remain Pending until verified by an Administrator.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-[#F5C469] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-white">Administrator Access</p>
                  <p className="text-xs text-slate-300">
                    Admin accounts are manually provisioned in Supabase and cannot be publicly registered.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 pt-6 border-t border-[#1E416E] mt-6">
            Barani Institute Sahiwal · Software Engineering Project
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setSuccessMsg('');
                setGoogleExternalUrl(null);
              }}
              className={`flex-1 py-2.5 px-4 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'login' || mode === 'forgot'
                  ? 'bg-[#0B2545] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
                setSuccessMsg('');
                setGoogleExternalUrl(null);
              }}
              className={`flex-1 py-2.5 px-4 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[#0B2545] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {authNotice && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{authNotice}</span>
              </div>
              <button
                type="button"
                onClick={clearAuthNotice}
                className="text-amber-800 hover:text-amber-950 font-semibold shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {googleExternalUrl && (
            <div className="mb-5 p-4 rounded-lg bg-[#FDF6E7] border border-[#B8863B] text-[#0B2545] text-xs space-y-2">
              <p className="font-semibold">
                Google Sign-In must open in a new browser tab when previewed inside an embedded frame.
              </p>
              <a
                href={googleExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white font-semibold"
              >
                <span>Open Google Sign-In</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Select Login Portal
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'customer', label: 'Customer' },
                      { id: 'provider', label: 'Provider' },
                      { id: 'admin', label: 'Admin' },
                    ] as Array<{ id: UserRole; label: string }>
                  ).map((portal) => (
                    <button
                      key={portal.id}
                      type="button"
                      onClick={() => {
                        setLoginRole(portal.id);
                        setErrorMsg('');
                        setGoogleExternalUrl(null);
                      }}
                      className={`py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        loginRole === portal.id
                          ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545]'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {portal.label}
                    </button>
                  ))}
                </div>
                {loginRole === 'admin' && (
                  <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B8863B]" />
                    <span>Administrator accounts are manually configured in Supabase. No public signup or Google login.</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B] focus:border-[#B8863B]"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginEmail);
                      setErrorMsg('');
                      setSuccessMsg('');
                      setMode('forgot');
                    }}
                    className="text-xs font-semibold text-[#B8863B] hover:text-[#9E702B] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B] focus:border-[#B8863B]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showLoginPwd ? 'Hide password' : 'Show password'}
                  >
                    {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? 'Signing In...'
                    : `Sign In as ${
                        loginRole === 'admin'
                          ? 'Administrator'
                          : loginRole === 'provider'
                          ? 'Service Provider'
                          : 'Customer'
                      }`}
                </span>
              </button>

              {loginRole !== 'admin' && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="shrink-0 mx-3 text-xs text-slate-400">or</span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={googleLoading || submitting}
                    onClick={() => void handleGoogleContinue(loginRole)}
                    className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 hover:border-[#0B2545] disabled:opacity-60 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                  >
                    {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
                    <span>
                      Continue with Google as{' '}
                      {loginRole === 'provider' ? 'Service Provider' : 'Customer'}
                    </span>
                  </button>
                </>
              )}
            </form>
          ) : mode === 'forgot' ? (
            <form onSubmit={handleForgotSubmit} noValidate className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B2545]">
                  Reset Account Password
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Enter the email address for your Customer, Service Provider, or Administrator account to receive a password recovery link.
                </p>
              </div>

              <div>
                <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Registered Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B] focus:border-[#B8863B]"
                  required
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-3 px-4 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Sending Link...' : 'Send Reset Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSuccessMsg('');
                    setMode('login');
                  }}
                  className="w-full sm:w-auto py-3 px-4 rounded-lg border border-slate-300 text-slate-700 hover:border-[#0B2545] text-sm font-semibold"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Register As (Public Registration)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegRole('customer');
                      setErrorMsg('');
                      setGoogleExternalUrl(null);
                    }}
                    className={`py-2.5 px-3 text-sm font-semibold rounded-lg border transition-colors ${
                      regRole === 'customer'
                        ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545]'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegRole('provider');
                      setErrorMsg('');
                      setGoogleExternalUrl(null);
                    }}
                    className={`py-2.5 px-3 text-sm font-semibold rounded-lg border transition-colors ${
                      regRole === 'provider'
                        ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545]'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    Service Provider
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={googleLoading || submitting}
                onClick={() => void handleGoogleContinue(regRole)}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 hover:border-[#0B2545] disabled:opacity-60 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
              >
                {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
                <span>
                  Continue with Google as {regRole === 'provider' ? 'Service Provider' : 'Customer'}
                </span>
              </button>
              {regRole === 'provider' && (
                <p className="text-xs text-slate-500">
                  Providers registering with Google still start as <strong>Pending Verification</strong> and can add CNIC &amp; skills inside the Provider Portal.
                </p>
              )}

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink-0 mx-3 text-xs text-slate-400">or register with email</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Muhammad Ali"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-medium text-slate-700 mb-1">
                    City *
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Sahiwal"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-address" className="block text-xs font-medium text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  id="reg-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House #, Street, Sector / Town"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-pwd" className="block text-xs font-medium text-slate-700 mb-1">
                    Password (min 6 chars) *
                  </label>
                  <input
                    id="reg-pwd"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create strong password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm-pwd" className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="reg-confirm-pwd"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
              </div>

              {regRole === 'provider' && (
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    All new Service Provider accounts remain <strong>Pending Verification</strong> until reviewed and approved by the DASTAK Administrator.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="reg-cnic" className="block text-xs font-medium text-slate-700 mb-1">
                        CNIC Number *
                      </label>
                      <input
                        id="reg-cnic"
                        type="text"
                        value={cnicNumber}
                        onChange={(e) => setCnicNumber(e.target.value)}
                        placeholder="36502-1234567-1"
                        className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-exp" className="block text-xs font-medium text-slate-700 mb-1">
                        Experience (Years) *
                      </label>
                      <input
                        id="reg-exp"
                        type="number"
                        min={0}
                        max={60}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-rate" className="block text-xs font-medium text-slate-700 mb-1">
                        Est. Visit Rate (PKR) *
                      </label>
                      <input
                        id="reg-rate"
                        type="number"
                        min={100}
                        value={estimatedRate}
                        onChange={(e) => setEstimatedRate(e.target.value)}
                        className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Service Categories Offered *
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {categories.map((cat) => {
                        const checked = selectedCategoryIds.includes(cat.id);
                        return (
                          <label
                            key={cat.id}
                            className={`flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545] font-medium'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCategory(cat.id)}
                              className="accent-[#0B2545]"
                            />
                            <span className="truncate">{cat.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="reg-skills" className="block text-xs font-medium text-slate-700 mb-1">
                        Skills (comma-separated) *
                      </label>
                      <input
                        id="reg-skills"
                        type="text"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="Pipe Fitting, Water Motor, Leak Repair"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-areas" className="block text-xs font-medium text-slate-700 mb-1">
                        Service Areas (comma-separated) *
                      </label>
                      <input
                        id="reg-areas"
                        type="text"
                        value={serviceAreasText}
                        onChange={(e) => setServiceAreasText(e.target.value)}
                        placeholder="Farid Town, Shadman Town, Civil Lines"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-schedule" className="block text-xs font-medium text-slate-700 mb-1">
                      Availability Schedule
                    </label>
                    <input
                      id="reg-schedule"
                      type="text"
                      value={availabilitySchedule}
                      onChange={(e) => setAvailabilitySchedule(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-bio" className="block text-xs font-medium text-slate-700 mb-1">
                      Professional Summary
                    </label>
                    <textarea
                      id="reg-bio"
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Briefly describe your work background and specializations..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#0B2545] hover:bg-[#13315C] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? 'Creating Account...'
                    : regRole === 'provider'
                    ? 'Submit Provider Registration'
                    : 'Create Customer Account'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
