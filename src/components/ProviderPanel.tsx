import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  Settings,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type {
  AvailabilityStatus,
  BookingRecord,
  ProviderProfile,
  ServiceCategory,
  UserProfile,
} from '../types/dastak';
import { BookingStatusTag, VerificationStatusTag } from './StatusBadge';

const PHONE_REGEX = /^[+0-9\s()-]{7,25}$/;
const CNIC_REGEX = /^\d{5}-?\d{7}-?\d{1}$/;

interface ProviderPanelProps {
  categories: ServiceCategory[];
  onTrackReference: (ref: string) => void;
}

type ProviderTab = 'incoming' | 'jobs' | 'skills' | 'profile';

export function ProviderPanel({ categories, onTrackReference }: ProviderPanelProps) {
  const { profile, providerProfile, cnicNumber, refreshAccount } = useAuth();
  const [tab, setTab] = useState<ProviderTab>('incoming');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Respond modal/inline state
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseAction, setResponseAction] = useState<'accept' | 'decline'>('accept');
  const [quoteAmount, setQuoteAmount] = useState('');
  const [providerNote, setProviderNote] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Skills & availability form
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>(providerProfile?.category_ids || []);
  const [skillsText, setSkillsText] = useState((providerProfile?.skills || []).join(', '));
  const [experienceYears, setExperienceYears] = useState(
    String(providerProfile?.experience_years ?? 0)
  );
  const [areasText, setAreasText] = useState((providerProfile?.service_areas || []).join(', '));
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>(
    providerProfile?.availability_status || 'available'
  );
  const [availabilitySchedule, setAvailabilitySchedule] = useState(
    providerProfile?.availability_schedule || 'Mon - Sat, 9:00 AM - 7:00 PM'
  );
  const [estimatedRate, setEstimatedRate] = useState(
    String(providerProfile?.estimated_rate_pkr ?? 1000)
  );
  const [bio, setBio] = useState(providerProfile?.bio || '');
  const [cnic, setCnic] = useState(cnicNumber || '');
  const [savingSkills, setSavingSkills] = useState(false);

  // Account profile form
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [city, setCity] = useState(profile?.city || 'Sahiwal');
  const [address, setAddress] = useState(profile?.address || '');
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    if (providerProfile) {
      setSelectedCatIds(providerProfile.category_ids || []);
      setSkillsText((providerProfile.skills || []).join(', '));
      setExperienceYears(String(providerProfile.experience_years ?? 0));
      setAreasText((providerProfile.service_areas || []).join(', '));
      setAvailabilityStatus(providerProfile.availability_status || 'available');
      setAvailabilitySchedule(providerProfile.availability_schedule || '');
      setEstimatedRate(String(providerProfile.estimated_rate_pkr ?? 1000));
      setBio(providerProfile.bio || '');
    }
    setCnic(cnicNumber || '');
  }, [providerProfile, cnicNumber]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPhone(profile.phone);
      setCity(profile.city);
      setAddress(profile.address);
    }
  }, [profile]);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ bookings: BookingRecord[] }>('/api/bookings/my', {}, true);
      setBookings(res.bookings || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load incoming bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const incomingBookings = bookings.filter((b) => b.status === 'pending');
  const activeAndPastBookings = bookings.filter((b) => b.status !== 'pending');

  const isApproved = providerProfile?.verification_status === 'approved';
  const needsOnboardingDetails =
    !cnicNumber.trim() ||
    !providerProfile?.category_ids?.length ||
    !providerProfile?.skills?.length ||
    !providerProfile?.service_areas?.length;

  const handleRespondSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!respondingId) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (responseAction === 'decline' && declineReason.trim().length < 3) {
      setErrorMsg('Please enter a brief reason for declining this request.');
      return;
    }

    setSubmittingAction(true);
    try {
      const body =
        responseAction === 'accept'
          ? {
              action: 'accept',
              quoted_amount_pkr: quoteAmount.trim() ? Number(quoteAmount) : null,
              provider_note: providerNote.trim(),
            }
          : {
              action: 'decline',
              decline_reason: declineReason.trim(),
            };

      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/provider/bookings/${respondingId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
        true
      );

      setBookings((prev) => prev.map((b) => (b.id === respondingId ? res.booking : b)));
      setRespondingId(null);
      setQuoteAmount('');
      setProviderNote('');
      setDeclineReason('');
      setSuccessMsg(
        `Booking ${res.booking.reference_number} marked as ${res.booking.status}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to respond to booking.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleStatusUpdate = async (bookingId: string, nextStatus: 'in_progress' | 'completed') => {
    setErrorMsg('');
    setSuccessMsg('');
    setSubmittingAction(true);
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/provider/bookings/${bookingId}/status`,
        {
          method: 'POST',
          body: JSON.stringify({ status: nextStatus }),
        },
        true
      );
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      setSuccessMsg(
        `Booking ${res.booking.reference_number} updated to ${
          nextStatus === 'in_progress' ? 'In Progress' : 'Completed'
        }.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update job status.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveSkills = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const areas = areasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const validCatIds = selectedCatIds.filter((id) => !id.startsWith('preview-'));

    if (validCatIds.length === 0) {
      setErrorMsg('Select at least one service category.');
      return;
    }
    if (skills.length === 0) {
      setErrorMsg('Enter at least one skill.');
      return;
    }
    if (areas.length === 0) {
      setErrorMsg('Enter at least one service area.');
      return;
    }
    if (cnic.trim() && !CNIC_REGEX.test(cnic.trim())) {
      setErrorMsg('CNIC must be 13 digits (e.g. 36502-1234567-1).');
      return;
    }

    setSavingSkills(true);
    try {
      await apiFetch<{ providerProfile: ProviderProfile }>(
        '/api/provider/profile',
        {
          method: 'PUT',
          body: JSON.stringify({
            cnic_number: cnic.trim() || undefined,
            category_ids: validCatIds,
            skills,
            experience_years: Number(experienceYears) || 0,
            service_areas: areas,
            availability_status: availabilityStatus,
            availability_schedule: availabilitySchedule.trim(),
            estimated_rate_pkr: Number(estimatedRate) || 1000,
            bio: bio.trim(),
          }),
        },
        true
      );
      await refreshAccount();
      setSuccessMsg('Service skills, areas, and availability updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save provider settings.');
    } finally {
      setSavingSkills(false);
    }
  };

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }
    if (!PHONE_REGEX.test(phone.trim())) {
      setErrorMsg('Please enter a valid mobile number (e.g. 0300-1234567).');
      return;
    }
    if (city.trim().length < 2) {
      setErrorMsg('City name must be at least 2 characters.');
      return;
    }
    setSavingAccount(true);
    try {
      await apiFetch<{ profile: UserProfile }>(
        '/api/me/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: fullName.trim(),
            phone: phone.trim(),
            city: city.trim(),
            address: address.trim(),
          }),
        },
        true
      );
      await refreshAccount();
      setSuccessMsg('Account profile saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update account profile.');
    } finally {
      setSavingAccount(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#B8863B]">Service Provider Portal</p>
          <h1 className="font-display text-2xl font-bold text-[#0B2545]">
            {profile?.full_name}
          </h1>
        </div>
        {providerProfile && (
          <VerificationStatusTag status={providerProfile.verification_status} />
        )}
      </div>

      {/* Verification Status Notice */}
      {providerProfile?.verification_status === 'pending' && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Account Pending Administrator Approval</p>
              <p className="text-xs text-amber-800 mt-1">
                All new Service Provider accounts remain pending until reviewed by the Admin. While pending, your profile is hidden from Customer searches and cannot receive bookings.
                {needsOnboardingDetails
                  ? ' Please add your CNIC number, service categories, skills, and service areas so Admin can verify your account.'
                  : ' You can update your skills and CNIC details anytime below.'}
              </p>
            </div>
          </div>
          {needsOnboardingDetails && tab !== 'skills' && (
            <button
              type="button"
              onClick={() => setTab('skills')}
              className="px-3.5 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Complete CNIC &amp; Skills
            </button>
          )}
        </div>
      )}

      {providerProfile?.verification_status === 'rejected' && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">Verification Declined by Administrator</p>
            <p className="text-xs text-rose-800 mt-1">
              {providerProfile.verification_note
                ? `Admin Note: ${providerProfile.verification_note}`
                : 'Please review your CNIC, skills, and service details and contact the administrator.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-1.5">
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'incoming'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ClipboardList className="w-4 h-4" />
              <span>Incoming Requests</span>
            </span>
            <span className="font-mono-tabular text-xs">{incomingBookings.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'jobs'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Briefcase className="w-4 h-4" />
              <span>Active &amp; Past Jobs</span>
            </span>
            <span className="font-mono-tabular text-xs">{activeAndPastBookings.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('skills')}
            className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'skills'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Skills &amp; Availability</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'profile'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Account Profile</span>
          </button>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-5">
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

          {tab === 'skills' ? (
            <form
              onSubmit={handleSaveSkills}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
            >
              <h2 className="font-display text-lg font-bold text-[#0B2545]">
                Service Skills, Areas &amp; Availability
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Availability Status
                  </label>
                  <select
                    value={availabilityStatus}
                    onChange={(e) => setAvailabilityStatus(e.target.value as AvailabilityStatus)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="available">Available Now</option>
                    <option value="busy">Busy / Limited</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Experience (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Est. Visit Rate (PKR)
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={estimatedRate}
                    onChange={(e) => setEstimatedRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Service Categories
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map((cat) => {
                    const checked = selectedCatIds.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className={`flex items-center gap-2 px-3 py-2 text-xs rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545] font-medium'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedCatIds((prev) =>
                              prev.includes(cat.id)
                                ? prev.filter((id) => id !== cat.id)
                                : [...prev, cat.id]
                            )
                          }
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Service Areas (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={areasText}
                    onChange={(e) => setAreasText(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Schedule Hours
                  </label>
                  <input
                    type="text"
                    value={availabilitySchedule}
                    onChange={(e) => setAvailabilitySchedule(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    CNIC Number (Admin Verification Only)
                  </label>
                  <input
                    type="text"
                    value={cnic}
                    onChange={(e) => setCnic(e.target.value)}
                    placeholder="36502-1234567-1"
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Professional Summary
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <button
                type="submit"
                disabled={savingSkills}
                className="px-5 py-2.5 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                {savingSkills && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Provider Settings</span>
              </button>
            </form>
          ) : tab === 'profile' ? (
            <form
              onSubmit={handleSaveAccount}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#0B2545]">Account Contact Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={profile?.email || ''}
                    disabled
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <button
                type="submit"
                disabled={savingAccount}
                className="px-5 py-2.5 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                {savingAccount && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </form>
          ) : loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading jobs...
            </div>
          ) : (
            <div className="space-y-4">
              {(tab === 'incoming' ? incomingBookings : activeAndPastBookings).length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
                  <ClipboardList className="w-9 h-9 text-slate-400 mx-auto mb-3" />
                  <h3 className="font-display text-base font-bold text-[#0B2545]">
                    {tab === 'incoming' ? 'No Incoming Booking Requests' : 'No Active or Past Jobs'}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    {isApproved
                      ? 'New customer requests matching your service areas will appear here.'
                      : 'Requests will appear once your provider account is approved by the Administrator.'}
                  </p>
                </div>
              ) : (
                (tab === 'incoming' ? incomingBookings : activeAndPastBookings).map((booking) => (
                  <div
                    key={booking.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono-tabular font-semibold text-[#0B2545]">
                            {booking.reference_number}
                          </span>
                          {' · '}
                          {booking.category?.name || 'Service'}
                          {' · '}
                          {booking.preferred_date} ({booking.preferred_time})
                        </p>
                        <h3 className="font-display text-base font-bold text-[#0B2545] mt-1">
                          Customer: {booking.customer?.full_name || 'Customer'} ({booking.customer?.phone})
                        </h3>
                      </div>
                      <BookingStatusTag status={booking.status} />
                    </div>

                    <p className="text-sm text-slate-700">{booking.issue_description}</p>
                    <p className="text-xs text-slate-600">Service Address: {booking.service_address}</p>

                    {booking.quoted_amount_pkr !== null && (
                      <p className="text-xs font-semibold font-mono-tabular text-emerald-700">
                        Quoted Amount: PKR {booking.quoted_amount_pkr.toLocaleString()}
                      </p>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                      {booking.status === 'pending' && isApproved && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRespondingId(booking.id);
                              setResponseAction('accept');
                              setQuoteAmount(String(providerProfile?.estimated_rate_pkr || ''));
                              setProviderNote('');
                            }}
                            className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            Accept Request
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRespondingId(booking.id);
                              setResponseAction('decline');
                              setDeclineReason('');
                            }}
                            className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                          >
                            Decline Request
                          </button>
                        </>
                      )}

                      {booking.status === 'accepted' && (
                        <>
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => void handleStatusUpdate(booking.id, 'in_progress')}
                            className="px-4 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold"
                          >
                            Mark In Progress
                          </button>
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => void handleStatusUpdate(booking.id, 'completed')}
                            className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            Mark Completed
                          </button>
                        </>
                      )}

                      {booking.status === 'in_progress' && (
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() => void handleStatusUpdate(booking.id, 'completed')}
                          className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                        >
                          Mark Job Completed
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onTrackReference(booking.reference_number)}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:border-[#B8863B] text-xs font-semibold"
                      >
                        View Details &amp; Messages
                      </button>
                    </div>

                    {respondingId === booking.id && (
                      <form
                        onSubmit={handleRespondSubmit}
                        className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <h4 className="text-xs font-bold text-[#0B2545]">
                          {responseAction === 'accept'
                            ? 'Confirm Appointment & Optional PKR Quotation'
                            : 'Decline Service Request'}
                        </h4>

                        {responseAction === 'accept' ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Estimated Quotation (PKR, optional)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={quoteAmount}
                                onChange={(e) => setQuoteAmount(e.target.value)}
                                placeholder="e.g. 1500"
                                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Note to Customer (optional)
                              </label>
                              <input
                                type="text"
                                value={providerNote}
                                onChange={(e) => setProviderNote(e.target.value)}
                                placeholder="Arrival confirmation or tools note..."
                                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Reason for Declining *
                            </label>
                            <input
                              type="text"
                              value={declineReason}
                              onChange={(e) => setDeclineReason(e.target.value)}
                              placeholder="e.g. Outside service area or schedule fully booked"
                              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                              required
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={submittingAction}
                            className={`px-4 py-2 rounded-lg text-white text-xs font-semibold ${
                              responseAction === 'accept'
                                ? 'bg-emerald-700 hover:bg-emerald-800'
                                : 'bg-rose-700 hover:bg-rose-800'
                            }`}
                          >
                            {submittingAction
                              ? 'Updating...'
                              : responseAction === 'accept'
                              ? 'Confirm Acceptance'
                              : 'Confirm Decline'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRespondingId(null)}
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
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
