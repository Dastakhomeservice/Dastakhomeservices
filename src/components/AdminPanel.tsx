import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type {
  AdminOverview,
  AdminProviderRecord,
  BookingRecord,
  BookingStatus,
  ServiceCategory,
  UserProfile,
} from '../types/dastak';
import { AccountStatusTag, BookingStatusTag, VerificationStatusTag } from './StatusBadge';

interface AdminPanelProps {
  onCategoriesChanged: () => Promise<void>;
  onTrackReference: (ref: string) => void;
}

type AdminTab =
  | 'overview'
  | 'verification'
  | 'providers'
  | 'customers'
  | 'categories'
  | 'bookings'
  | 'security';

export function AdminPanel({ onCategoriesChanged, onTrackReference }: AdminPanelProps) {
  const { profile, updatePassword, requestPasswordReset } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [providers, setProviders] = useState<AdminProviderRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [modalError, setModalError] = useState('');
  const [modalSuccess, setModalSuccess] = useState('');

  // Filters
  const [providerSearch, setProviderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('');

  // Verify Note
  const [verifyTargetId, setVerifyTargetId] = useState<string | null>(null);
  const [verifyAction, setVerifyAction] = useState<'approved' | 'rejected'>('approved');
  const [verifyNote, setVerifyNote] = useState('');

  // Edit User Modal (Customer or Provider)
  const [editingUser, setEditingUser] = useState<{
    id: string;
    role: 'customer' | 'provider';
    full_name: string;
    phone: string;
    address: string;
    city: string;
    account_status: 'active' | 'suspended';
  } | null>(null);

  // Category Form Modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catMin, setCatMin] = useState('800');
  const [catMax, setCatMax] = useState('4500');
  const [catIcon, setCatIcon] = useState('wrench');
  const [catActive, setCatActive] = useState(true);

  // Admin password & user password reset state
  const [adminNewPwd, setAdminNewPwd] = useState('');
  const [adminConfirmPwd, setAdminConfirmPwd] = useState('');
  const [savingAdminPwd, setSavingAdminPwd] = useState(false);
  const [sendingUserReset, setSendingUserReset] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [ovRes, provRes, custRes, catRes, bookRes] = await Promise.all([
        apiFetch<{ overview: AdminOverview }>('/api/admin/overview', {}, true),
        apiFetch<{ providers: AdminProviderRecord[] }>('/api/admin/providers', {}, true),
        apiFetch<{ customers: UserProfile[] }>('/api/admin/customers', {}, true),
        apiFetch<{ categories: ServiceCategory[] }>('/api/admin/categories', {}, true),
        apiFetch<{ bookings: BookingRecord[] }>('/api/admin/bookings', {}, true),
      ]);
      setOverview(ovRes.overview);
      setProviders(provRes.providers || []);
      setCustomers(custRes.customers || []);
      setCategories(catRes.categories || []);
      setBookings(bookRes.bookings || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const pendingProviders = providers.filter((p) => p.verification_status === 'pending');
  const rejectedProviders = providers.filter((p) => p.verification_status === 'rejected');

  const handleVerifyProvider = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyTargetId) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await apiFetch(
        `/api/admin/providers/${verifyTargetId}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({
            verification_status: verifyAction,
            verification_note: verifyNote.trim(),
          }),
        },
        true
      );
      setVerifyTargetId(null);
      setVerifyNote('');
      setSuccessMsg(
        `Provider has been ${verifyAction === 'approved' ? 'approved and published' : 'rejected'}.`
      );
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to verify provider.');
    }
  };

  const handleSaveUserEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setModalError('');
    setModalSuccess('');
    setErrorMsg('');
    setSuccessMsg('');
    if (editingUser.full_name.trim().length < 2) {
      setModalError('Full name must be at least 2 characters.');
      return;
    }
    try {
      const endpoint =
        editingUser.role === 'customer'
          ? `/api/admin/customers/${editingUser.id}`
          : `/api/admin/providers/${editingUser.id}`;

      await apiFetch(
        endpoint,
        {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: editingUser.full_name.trim(),
            phone: editingUser.phone.trim(),
            address: editingUser.address.trim(),
            city: editingUser.city.trim(),
            account_status: editingUser.account_status,
          }),
        },
        true
      );
      setEditingUser(null);
      setSuccessMsg('Account record updated successfully.');
      await loadAllAdminData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to update user record.');
    }
  };

  const openNewCategoryModal = () => {
    setModalError('');
    setModalSuccess('');
    setEditingCategoryId(null);
    setCatName('');
    setCatDesc('');
    setCatMin('800');
    setCatMax('4500');
    setCatIcon('wrench');
    setCatActive(true);
    setCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: ServiceCategory) => {
    setModalError('');
    setModalSuccess('');
    setEditingCategoryId(cat.id);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatMin(String(cat.estimated_cost_min));
    setCatMax(String(cat.estimated_cost_max));
    setCatIcon(cat.icon_key);
    setCatActive(cat.is_active);
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setModalError('');
    setModalSuccess('');
    setErrorMsg('');
    setSuccessMsg('');
    const minVal = Number(catMin);
    const maxVal = Number(catMax);
    if (catName.trim().length < 2) {
      setModalError('Category name must be at least 2 characters.');
      return;
    }
    if (catDesc.trim().length < 10) {
      setModalError('Category description must be at least 10 characters.');
      return;
    }
    if (Number.isNaN(minVal) || Number.isNaN(maxVal) || minVal < 0 || maxVal < minVal) {
      setModalError('Maximum estimated cost must be greater than or equal to minimum cost.');
      return;
    }

    try {
      const payload = {
        name: catName.trim(),
        description: catDesc.trim(),
        estimated_cost_min: minVal,
        estimated_cost_max: maxVal,
        icon_key: catIcon,
        is_active: catActive,
      };

      if (editingCategoryId) {
        await apiFetch(
          `/api/admin/categories/${editingCategoryId}`,
          { method: 'PATCH', body: JSON.stringify(payload) },
          true
        );
        setSuccessMsg(`Category "${payload.name}" updated.`);
      } else {
        await apiFetch(
          '/api/admin/categories',
          { method: 'POST', body: JSON.stringify(payload) },
          true
        );
        setSuccessMsg(`Category "${payload.name}" created.`);
      }

      setCategoryModalOpen(false);
      await loadAllAdminData();
      await onCategoriesChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save service category.');
    }
  };

  const handleAdminBookingStatus = async (bookingId: string, status: BookingStatus) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/admin/bookings/${bookingId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        true
      );
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      setSuccessMsg(`Booking ${res.booking.reference_number} status updated to ${status}.`);
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update booking status.');
    }
  };

  const filteredProviders = providers.filter((p) => {
    const q = providerSearch.trim().toLowerCase();
    if (!q) return true;
    return [p.full_name, p.email, p.city, p.cnic_number, ...p.skills, ...p.service_areas]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const filteredCustomers = customers.filter((c) => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.full_name, c.email, c.phone, c.city].join(' ').toLowerCase().includes(q);
  });

  const filteredBookings = bookings.filter((b) => {
    if (bookingStatusFilter && b.status !== bookingStatusFilter) return false;
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return true;
    return [
      b.reference_number,
      b.customer?.full_name || '',
      b.provider?.full_name || '',
      b.category?.name || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'verification',
      label: 'Provider Verification',
      icon: ShieldCheck,
      count: pendingProviders.length,
    },
    { id: 'providers', label: 'Service Providers', icon: UserCheck, count: providers.length },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'categories', label: 'Service Categories', icon: FolderKanban, count: categories.length },
    { id: 'bookings', label: 'All Bookings', icon: ClipboardList, count: bookings.length },
    { id: 'security', label: 'Account Security', icon: KeyRound },
  ];

  const handleUpdateAdminPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (adminNewPwd.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (adminNewPwd !== adminConfirmPwd) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }
    setSavingAdminPwd(true);
    try {
      await updatePassword(adminNewPwd);
      setAdminNewPwd('');
      setAdminConfirmPwd('');
      setSuccessMsg('Administrator password updated successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update administrator password.');
    } finally {
      setSavingAdminPwd(false);
    }
  };

  const handleSendAdminSelfReset = async () => {
    if (!profile?.email) return;
    setErrorMsg('');
    setSuccessMsg('');
    setSavingAdminPwd(true);
    try {
      await requestPasswordReset(profile.email);
      setSuccessMsg(`Password recovery email sent to ${profile.email}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send recovery email.');
    } finally {
      setSavingAdminPwd(false);
    }
  };

  const handleSendUserResetEmail = async (userId: string) => {
    setModalError('');
    setModalSuccess('');
    setSendingUserReset(true);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/admin/users/${userId}/reset-password`,
        { method: 'POST' },
        true
      );
      setModalSuccess(res.message);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to send user password reset email.');
    } finally {
      setSendingUserReset(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#B8863B]">Administrator Control Panel</p>
          <h1 className="font-display text-2xl font-bold text-[#0B2545]">
            System Administration ({profile?.full_name})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadAllAdminData()}
          className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#B8863B] text-xs font-semibold text-[#0B2545] whitespace-nowrap shrink-0"
        >
          Refresh Records
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#0B2545] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono-tabular text-xs">{item.count}</span>
                )}
              </button>
            );
          })}
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading administration records...
            </div>
          ) : tab === 'overview' && overview ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Pending Provider Approvals</p>
                  <p className="font-mono-tabular text-3xl font-bold text-amber-700 mt-1">
                    {overview.pendingProviders}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('verification')}
                    className="text-xs font-semibold text-[#0B2545] hover:text-[#B8863B] mt-2"
                  >
                    Review Queue →
                  </button>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Approved Providers</p>
                  <p className="font-mono-tabular text-3xl font-bold text-[#0B2545] mt-1">
                    {overview.approvedProviders}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Out of {overview.totalProviders} registered
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Registered Customers</p>
                  <p className="font-mono-tabular text-3xl font-bold text-[#0B2545] mt-1">
                    {overview.totalCustomers}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Active household accounts</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Active Categories</p>
                  <p className="font-mono-tabular text-3xl font-bold text-[#0B2545] mt-1">
                    {overview.activeCategories}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Total Bookings</p>
                  <p className="font-mono-tabular text-3xl font-bold text-[#0B2545] mt-1">
                    {overview.totalBookings}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {overview.pendingBookings} pending · {overview.inProgressBookings} active
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Completed Jobs</p>
                  <p className="font-mono-tabular text-3xl font-bold text-emerald-700 mt-1">
                    {overview.completedBookings}
                  </p>
                </div>
              </div>
            </div>
          ) : tab === 'verification' ? (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0B2545]">
                Pending Service Provider Verifications ({pendingProviders.length})
              </h2>

              {pendingProviders.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-600">
                  No service providers are awaiting verification right now.
                </div>
              ) : (
                pendingProviders.map((prov) => (
                  <div
                    key={prov.id}
                    className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#0B2545]">
                          {prov.full_name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {prov.email} · {prov.phone} · {prov.city}
                        </p>
                      </div>
                      <VerificationStatusTag status={prov.verification_status} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <p>
                        <strong>CNIC Number:</strong>{' '}
                        <span className="font-mono-tabular">{prov.cnic_number || 'Not provided'}</span>
                      </p>
                      <p>
                        <strong>Experience:</strong> {prov.experience_years} years · Est. Rate PKR{' '}
                        {prov.estimated_rate_pkr.toLocaleString()}
                      </p>
                      <p>
                        <strong>Skills:</strong> {prov.skills.join(', ')}
                      </p>
                      <p>
                        <strong>Service Areas:</strong> {prov.service_areas.join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyTargetId(prov.id);
                          setVerifyAction('approved');
                          setVerifyNote('');
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Approve Provider
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyTargetId(prov.id);
                          setVerifyAction('rejected');
                          setVerifyNote('');
                        }}
                        className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                      >
                        Reject Provider
                      </button>
                    </div>

                    {verifyTargetId === prov.id && (
                      <form
                        onSubmit={handleVerifyProvider}
                        className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <p className="text-xs font-semibold text-[#0B2545]">
                          {verifyAction === 'approved'
                            ? 'Confirm Provider Approval'
                            : 'Reject Provider Application'}
                        </p>
                        <input
                          type="text"
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder={
                            verifyAction === 'approved'
                              ? 'Optional verification note...'
                              : 'Reason for rejection (e.g. invalid CNIC)...'
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            className={`px-4 py-2 rounded-lg text-white text-xs font-semibold ${
                              verifyAction === 'approved'
                                ? 'bg-emerald-700 hover:bg-emerald-800'
                                : 'bg-rose-700 hover:bg-rose-800'
                            }`}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerifyTargetId(null)}
                            className="px-3 py-2 text-xs text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))
              )}

              {rejectedProviders.length > 0 && (
                <div className="pt-4 space-y-4 border-t border-slate-200">
                  <h3 className="font-display text-base font-bold text-[#0B2545]">
                    Declined Provider Applications (Re-Review) ({rejectedProviders.length})
                  </h3>
                  {rejectedProviders.map((prov) => (
                    <div
                      key={prov.id}
                      className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="font-display text-base font-bold text-[#0B2545]">
                            {prov.full_name}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {prov.email} · {prov.phone} · CNIC:{' '}
                            <span className="font-mono-tabular">{prov.cnic_number || 'Not provided'}</span>
                          </p>
                          {prov.verification_note && (
                            <p className="text-xs text-rose-700 mt-1">
                              Rejection Note: {prov.verification_note}
                            </p>
                          )}
                        </div>
                        <VerificationStatusTag status={prov.verification_status} />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyTargetId(prov.id);
                          setVerifyAction('approved');
                          setVerifyNote('');
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Re-Approve Provider
                      </button>

                      {verifyTargetId === prov.id && (
                        <form
                          onSubmit={handleVerifyProvider}
                          className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                        >
                          <p className="text-xs font-semibold text-[#0B2545]">
                            Confirm Provider Approval
                          </p>
                          <input
                            type="text"
                            value={verifyNote}
                            onChange={(e) => setVerifyNote(e.target.value)}
                            placeholder="Optional verification note..."
                            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setVerifyTargetId(null)}
                              className="px-3 py-2 text-xs text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'providers' ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0B2545]">
                  All Service Providers ({filteredProviders.length})
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={providerSearch}
                    onChange={(e) => setProviderSearch(e.target.value)}
                    placeholder="Search provider, CNIC, skill..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Provider</th>
                      <th className="py-3 px-4 font-semibold">CNIC &amp; Contact</th>
                      <th className="py-3 px-4 font-semibold">Verification</th>
                      <th className="py-3 px-4 font-semibold">Account</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProviders.map((prov) => (
                      <tr key={prov.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B2545]">{prov.full_name}</p>
                          <p className="text-slate-500">
                            {prov.city} · {prov.skills.slice(0, 3).join(', ')}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-600">
                          <p>{prov.cnic_number || '—'}</p>
                          <p>{prov.phone}</p>
                        </td>
                        <td className="py-3 px-4">
                          <VerificationStatusTag status={prov.verification_status} />
                        </td>
                        <td className="py-3 px-4">
                          <AccountStatusTag status={prov.account_status} />
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          {prov.verification_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyTargetId(prov.id);
                                setVerifyAction('approved');
                                setTab('verification');
                              }}
                              className="text-emerald-700 font-semibold hover:underline"
                            >
                              Verify
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setModalError('');
                              setModalSuccess('');
                              setEditingUser({
                                id: prov.id,
                                role: 'provider',
                                full_name: prov.full_name,
                                phone: prov.phone,
                                address: prov.address,
                                city: prov.city,
                                account_status: prov.account_status,
                              });
                            }}
                            className="text-[#0B2545] font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'customers' ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0B2545]">
                  Customer Accounts ({filteredCustomers.length})
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search name, email, phone..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Customer</th>
                      <th className="py-3 px-4 font-semibold">Contact</th>
                      <th className="py-3 px-4 font-semibold">City &amp; Address</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCustomers.map((cust) => (
                      <tr key={cust.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B2545]">{cust.full_name}</p>
                          <p className="text-slate-500">{cust.email}</p>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-600">{cust.phone}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {cust.city} {cust.address ? `· ${cust.address}` : ''}
                        </td>
                        <td className="py-3 px-4">
                          <AccountStatusTag status={cust.account_status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setModalError('');
                              setModalSuccess('');
                              setEditingUser({
                                id: cust.id,
                                role: 'customer',
                                full_name: cust.full_name,
                                phone: cust.phone,
                                address: cust.address,
                                city: cust.city,
                                account_status: cust.account_status,
                              });
                            }}
                            className="text-[#0B2545] font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'categories' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0B2545]">
                  Service Categories ({categories.length})
                </h2>
                <button
                  type="button"
                  onClick={openNewCategoryModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Category</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="font-display text-base font-bold text-[#0B2545]">
                          {cat.name}
                        </h3>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded border ${
                            cat.is_active
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          {cat.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mb-3">{cat.description}</p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-mono-tabular text-slate-600">
                        PKR {cat.estimated_cost_min.toLocaleString()} –{' '}
                        {cat.estimated_cost_max.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditCategoryModal(cat)}
                        className="font-semibold text-[#0B2545] hover:text-[#B8863B] inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'bookings' ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0B2545]">
                  All Booking Records ({filteredBookings.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Ref #, customer, provider..."
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                  <select
                    value={bookingStatusFilter}
                    onChange={(e) => setBookingStatusFilter(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="accepted">Accepted</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="declined">Declined</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Reference &amp; Date</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Customer / Provider</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-mono-tabular font-semibold text-[#0B2545]">
                            {b.reference_number}
                          </p>
                          <p className="text-slate-500">{b.preferred_date}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{b.category?.name || '—'}</td>
                        <td className="py-3 px-4 text-slate-700">
                          <p>C: {b.customer?.full_name || '—'}</p>
                          <p className="text-slate-500">P: {b.provider?.full_name || '—'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <BookingStatusTag status={b.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <select
                            aria-label={`Change status for ${b.reference_number}`}
                            value={b.status}
                            onChange={(e) =>
                              void handleAdminBookingStatus(b.id, e.target.value as BookingStatus)
                            }
                            className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                          >
                            <option value="pending">Pending</option>
                            <option value="accepted">Accepted</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="declined">Declined</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onTrackReference(b.reference_number)}
                            className="text-[#0B2545] font-semibold hover:underline"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B2545]">
                    Administrator Password &amp; Recovery
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Update your Administrator password directly or send a password recovery link to{' '}
                    <span className="font-mono-tabular font-semibold text-[#0B2545]">
                      {profile?.email}
                    </span>
                    .
                  </p>
                </div>

                <form onSubmit={handleUpdateAdminPassword} className="space-y-4 max-w-md">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      New Password (min 6 characters) *
                    </label>
                    <input
                      type="password"
                      value={adminNewPwd}
                      onChange={(e) => setAdminNewPwd(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirm New Password *
                    </label>
                    <input
                      type="password"
                      value={adminConfirmPwd}
                      onChange={(e) => setAdminConfirmPwd(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                      required
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={savingAdminPwd}
                      className="px-5 py-2.5 rounded-lg bg-[#0B2545] hover:bg-[#13315C] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      {savingAdminPwd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Update Password</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingAdminPwd}
                      onClick={() => void handleSendAdminSelfReset()}
                      className="px-4 py-2.5 rounded-lg border border-[#B8863B] text-[#0B2545] hover:bg-[#FDF6E7] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#B8863B]" />
                      <span>Send Forgot-Password Link</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B2545]">
                Edit {editingUser.role === 'customer' ? 'Customer' : 'Provider'} Profile
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setModalError('');
                  setModalSuccess('');
                }}
                aria-label="Close"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {modalSuccess && (
              <div
                role="status"
                className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSaveUserEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editingUser.full_name}
                  onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={editingUser.phone}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={editingUser.city}
                  onChange={(e) => setEditingUser({ ...editingUser, city: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={editingUser.address}
                  onChange={(e) => setEditingUser({ ...editingUser, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
                <select
                  value={editingUser.account_status}
                  onChange={(e) =>
                    setEditingUser({
                      ...editingUser,
                      account_status: e.target.value as 'active' | 'suspended',
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={sendingUserReset}
                  onClick={() => void handleSendUserResetEmail(editingUser.id)}
                  className="px-3 py-2 rounded-lg border border-[#B8863B] text-[#0B2545] hover:bg-[#FDF6E7] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#B8863B]" />
                  <span>{sendingUserReset ? 'Sending...' : 'Send Password Reset Email'}</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUser(null);
                      setModalError('');
                      setModalSuccess('');
                    }}
                    className="px-4 py-2 text-xs font-medium text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B2545]">
                {editingCategoryId ? 'Edit Service Category' : 'Add Service Category'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCategoryModalOpen(false);
                  setModalError('');
                  setModalSuccess('');
                }}
                aria-label="Close"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Solar Inverter Maintenance"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
                <textarea
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Min Cost (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={catMin}
                    onChange={(e) => setCatMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Max Cost (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={catMax}
                    onChange={(e) => setCatMax(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Icon</label>
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="droplets">Plumbing</option>
                    <option value="zap">Electrical</option>
                    <option value="sparkles">Cleaning</option>
                    <option value="wind">AC / Cooling</option>
                    <option value="wrench">Repairs</option>
                    <option value="paintbrush">Painting</option>
                    <option value="hammer">Carpentry</option>
                    <option value="shield">General</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catActive}
                      onChange={(e) => setCatActive(e.target.checked)}
                      className="accent-[#0B2545]"
                    />
                    <span>Active Category</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#B8863B] text-white text-xs font-semibold"
                >
                  {editingCategoryId ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
