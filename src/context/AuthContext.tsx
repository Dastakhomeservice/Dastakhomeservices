import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch } from '../lib/api';
import { getPublicConfig, getSupabaseClient, type PublicSupabaseConfig } from '../lib/supabase';
import type { ProviderProfile, UserProfile, UserRole } from '../types/dastak';

interface MeResponse {
  profile: UserProfile;
  providerProfile: ProviderProfile | null;
  cnicNumber: string;
}

export interface CustomerRegisterInput {
  full_name: string;
  phone: string;
  email: string;
  password: string;
  city: string;
  address: string;
}

export interface ProviderRegisterInput {
  full_name: string;
  phone: string;
  email: string;
  password: string;
  cnic_number: string;
  city: string;
  address: string;
  category_ids: string[];
  skills: string[];
  experience_years: number;
  service_areas: string[];
  availability_schedule: string;
  estimated_rate_pkr: number;
  bio: string;
}

interface AuthContextValue {
  loading: boolean;
  config: PublicSupabaseConfig | null;
  profile: UserProfile | null;
  providerProfile: ProviderProfile | null;
  cnicNumber: string;
  passwordRecoveryMode: boolean;
  authNotice: string;
  oauthCompleted: boolean;
  clearAuthNotice: () => void;
  clearOauthCompleted: () => void;
  clearPasswordRecovery: () => void;
  refreshAccount: () => Promise<void>;
  signIn: (email: string, password: string, expectedRole?: UserRole) => Promise<UserProfile>;
  signInWithGoogle: (role: 'customer' | 'provider') => Promise<{ externalLinkUrl: string | null }>;
  registerCustomer: (input: CustomerRegisterInput) => Promise<{ requiresEmailConfirmation: boolean }>;
  registerProvider: (input: ProviderRegisterInput) => Promise<{ requiresEmailConfirmation: boolean }>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const OAUTH_ROLE_STORAGE_KEY = 'dastak_oauth_role';
const ADMIN_ALLOWED_EMAILS = new Set([
  'mirzabubakarakram@gmail.com',
  'akasmr39@gmail.com',
]);
const ADMIN_EMAIL_ALLOWLIST = new Set([
  'mirzabubakarakram@gmail.com',
  'mrakas39@gmail.com',
]);


export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PublicSupabaseConfig | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);
  const [cnicNumber, setCnicNumber] = useState('');
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [oauthCompleted, setOauthCompleted] = useState(false);
  const refreshInFlightRef = useRef<Promise<void> | null>(null);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice('');
  }, []);

  const clearOauthCompleted = useCallback(() => {
    setOauthCompleted(false);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  const refreshAccount = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const task = (async () => {
      const client = await getSupabaseClient();
      if (!client) {
        setProfile(null);
        setProviderProfile(null);
        setCnicNumber('');
        return;
      }

      const {
        data: { session },
      } = await client.auth.getSession();

      if (!session) {
        setProfile(null);
        setProviderProfile(null);
        setCnicNumber('');
        return;
      }

      try {
        let me = await apiFetch<MeResponse>('/api/me', {}, true);

        const urlParams = new URLSearchParams(window.location.search);
        const paramRole = urlParams.get('oauth_role');
        let storedRole: string | null = null;
        try {
          storedRole = window.sessionStorage.getItem(OAUTH_ROLE_STORAGE_KEY);
        } catch {
          storedRole = null;
        }
        const intendedOAuthRole =
          paramRole === 'provider' || paramRole === 'customer'
            ? paramRole
            : storedRole === 'provider' || storedRole === 'customer'
            ? storedRole
            : null;

        if (paramRole) {
          urlParams.delete('oauth_role');
          const nextSearch = urlParams.toString();
          const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', nextUrl);
        }
        try {
          window.sessionStorage.removeItem(OAUTH_ROLE_STORAGE_KEY);
        } catch {
          // Ignore storage restrictions
        }

        if (intendedOAuthRole) {
          if (me.profile.role === 'admin') {
            await client.auth.signOut();
            setProfile(null);
            setProviderProfile(null);
            setCnicNumber('');
            setAuthNotice(
              'Administrator accounts cannot sign in with Google. Please use email and password on the Admin portal.'
            );
            return;
          }

          if (intendedOAuthRole === 'provider' && me.profile.role === 'customer') {
            try {
              const onboardRes = await apiFetch<{
                profile: UserProfile;
                providerProfile: ProviderProfile | null;
              }>('/api/auth/oauth-onboard-provider', { method: 'POST' }, true);
              me = {
                profile: onboardRes.profile,
                providerProfile: onboardRes.providerProfile,
                cnicNumber: '',
              };
            } catch (err) {
              setAuthNotice(
                err instanceof Error
                  ? err.message
                  : 'Signed in as Customer (existing account could not be converted to Provider).'
              );
            }
          } else if (intendedOAuthRole === 'customer' && me.profile.role === 'provider') {
            setAuthNotice(
              'Signed in to your existing Service Provider account linked with this Google email.'
            );
          }

          setOauthCompleted(true);
        }

        setProfile(me.profile);
        setProviderProfile(me.providerProfile);
        setCnicNumber(me.cnicNumber || '');
      } catch {
        setProfile(null);
        setProviderProfile(null);
        setCnicNumber('');
      }
    })();

    refreshInFlightRef.current = task;
    try {
      await task;
    } finally {
      refreshInFlightRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const cfg = await getPublicConfig();
        if (!active) return;
        setConfig(cfg);

        const client = await getSupabaseClient();
        if (!active) return;

        if (client) {
          await refreshAccount();
          const {
            data: { subscription },
          } = client.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
              setPasswordRecoveryMode(true);
            }
            if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
              void refreshAccount();
            }
          });
          unsubscribe = () => subscription.unsubscribe();
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [refreshAccount]);

  const signIn = async (
    email: string,
    password: string,
    expectedRole?: UserRole
  ): Promise<UserProfile> => {
    const normalizedEmail = email.trim().toLowerCase();
    if (expectedRole === 'admin' && !ADMIN_EMAIL_ALLOWLIST.has(normalizedEmail)) {
      throw new Error('This email address is not authorized for administrator login.');
    }

    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error || !data.session) {
      throw new Error(error?.message || 'Invalid email or password.');
    }

    try {
      const me = await apiFetch<MeResponse>('/api/me', {}, true);
      if (
        me.profile.role === 'admin' &&
        !ADMIN_EMAIL_ALLOWLIST.has(me.profile.email.trim().toLowerCase())
      ) {
        await client.auth.signOut();
        setProfile(null);
        setProviderProfile(null);
        setCnicNumber('');
        throw new Error('This email address is not authorized for administrator access.');
      }
      if (expectedRole && me.profile.role !== expectedRole) {
        await client.auth.signOut();
        setProfile(null);
        setProviderProfile(null);
        setCnicNumber('');
        const roleLabel =
          me.profile.role === 'provider'
            ? 'Service Provider'
            : me.profile.role === 'admin'
            ? 'Administrator'
            : 'Customer';
        const expectedLabel =
          expectedRole === 'provider'
            ? 'Service Provider'
            : expectedRole === 'admin'
            ? 'Administrator'
            : 'Customer';
        throw new Error(
          `Access denied: This account is registered as ${roleLabel}, not ${expectedLabel}.`
        );
      }

      setProfile(me.profile);
      setProviderProfile(me.providerProfile);
      setCnicNumber(me.cnicNumber || '');
      return me.profile;
    } catch (err) {
      await client.auth.signOut();
      setProfile(null);
      setProviderProfile(null);
      setCnicNumber('');
      throw err instanceof Error ? err : new Error('Unable to verify user role.');
    }
  };

  const signInWithGoogle = async (
    role: 'customer' | 'provider'
  ): Promise<{ externalLinkUrl: string | null }> => {
    if (role !== 'customer' && role !== 'provider') {
      throw new Error('Google Sign-In is only available for Customers and Service Providers.');
    }
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }

    try {
      window.sessionStorage.setItem(OAUTH_ROLE_STORAGE_KEY, role);
    } catch {
      // Ignore storage restrictions
    }

    const redirectTo = `${window.location.origin}/?oauth_role=${role}`;
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      throw new Error(error?.message || 'Unable to start Google Sign-In.');
    }

    const isFramed = window.self !== window.top;
    if (!isFramed) {
      window.location.assign(data.url);
      return { externalLinkUrl: null };
    }

    return { externalLinkUrl: data.url };
  };

  const registerCustomer = async (
    input: CustomerRegisterInput
  ): Promise<{ requiresEmailConfirmation: boolean }> => {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }

    const { data, error } = await client.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: {
          role: 'customer',
          full_name: input.full_name.trim(),
          phone: input.phone.trim(),
          city: input.city.trim(),
          address: input.address.trim(),
        },
      },
    });

    if (error) {
      if (/already registered|already exists/i.test(error.message)) {
        throw new Error('An account with this email address already exists.');
      }
      throw new Error(error.message);
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email address already exists.');
    }

    if (data.session) {
      await refreshAccount();
      return { requiresEmailConfirmation: false };
    }

    return { requiresEmailConfirmation: true };
  };

  const registerProvider = async (
    input: ProviderRegisterInput
  ): Promise<{ requiresEmailConfirmation: boolean }> => {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }

    const { data, error } = await client.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: {
          role: 'provider',
          full_name: input.full_name.trim(),
          phone: input.phone.trim(),
          city: input.city.trim(),
          address: input.address.trim(),
          cnic_number: input.cnic_number.trim(),
          category_ids: input.category_ids,
          skills: input.skills,
          experience_years: input.experience_years,
          service_areas: input.service_areas,
          availability_schedule: input.availability_schedule.trim(),
          estimated_rate_pkr: input.estimated_rate_pkr,
          bio: input.bio.trim(),
        },
      },
    });

    if (error) {
      if (/already registered|already exists/i.test(error.message)) {
        throw new Error('An account with this email address already exists.');
      }
      throw new Error(error.message);
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email address already exists.');
    }

    if (data.session) {
      await refreshAccount();
      return { requiresEmailConfirmation: false };
    }

    return { requiresEmailConfirmation: true };
  };

  const requestPasswordReset = async (email: string): Promise<void> => {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }
    const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin,
    });
    if (error) {
      throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword: string): Promise<void> => {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your Supabase keys in Environment Settings.');
    }
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
  };

  const signOut = async () => {
    const client = await getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setProfile(null);
    setProviderProfile(null);
    setCnicNumber('');
    setPasswordRecoveryMode(false);
    setOauthCompleted(false);
  };

  return (
    <AuthContext.Provider
      value={{
        loading,
        config,
        profile,
        providerProfile,
        cnicNumber,
        passwordRecoveryMode,
        authNotice,
        oauthCompleted,
        clearAuthNotice,
        clearOauthCompleted,
        clearPasswordRecovery,
        refreshAccount,
        signIn,
        signInWithGoogle,
        registerCustomer,
        registerProvider,
        requestPasswordReset,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
