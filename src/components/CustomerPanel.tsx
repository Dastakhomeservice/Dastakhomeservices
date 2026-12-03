import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  History,
  Loader2,
  Search,
  Star,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { BookingRecord, UserProfile } from '../types/dastak';
import { BookingStatusTag } from './StatusBadge';

const PHONE_REGEX = /^[+0-9\s()-]{7,25}$/;

interface CustomerPanelProps {
  onBrowseServices: () => void;
  onTrackReference: (ref: string) => void;
}

type CustomerTab = 'active' | 'history' | 'profile';

export function CustomerPanel({ onBrowseServices, onTrackReference }: CustomerPanelProps) {
  const { profile, refreshAccount } = useAuth();
  const [tab, setTab] = useState<CustomerTab>('active');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Profile Form
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [city, setCity] = useState(profile?.city || 'Sahiwal');
  const [address, setAddress] = useState(profile?.address || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Review state
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Cancelling state
  const [cancellingId, setCancellingId] = useState<string | null>(null);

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
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const activeBookings = bookings.filter((b) =>
    ['pending', 'accepted', 'in_progress'].includes(b.status)
  );
  const historyBookings = bookings.filter((b) =>
    ['completed', 'declined', 'cancelled'].includes(b.status)
  );

  const handleCancelBooking = async (bookingId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setCancellingId(bookingId);
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/bookings/${bookingId}/cancel`,
        { method: 'POST' },
        true
      );
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      setSuccessMsg(`Booking ${res.booking.reference_number} has been cancelled.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewBookingId) return;
    setSubmittingReview(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/bookings/${reviewBookingId}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ rating, review: reviewText.trim() }),
        },
        true
      );
      setBookings((prev) => prev.map((b) => (b.id === reviewBookingId ? res.booking : b)));
      setReviewBookingId(null);
      setReviewText('');
      setSuccessMsg('Thank you! Your service rating has been saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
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
    setSavingProfile(true);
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
      setSuccessMsg('Your customer profile has been updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#B8863B]">Customer Portal</p>
          <h1 className="font-display text-2xl font-bold text-[#0B2545]">
            Welcome, {profile?.full_name}
          </h1>
        </div>
        <button
          type="button"
          onClick={onBrowseServices}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] text-white text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Search className="w-4 h-4" />
          <span>Book New Service</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-1.5">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'active'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ClipboardList className="w-4 h-4" />
              <span>Active Bookings</span>
            </span>
            <span className="font-mono-tabular text-xs">{activeBookings.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              tab === 'history'
                ? 'bg-[#0B2545] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#B8863B]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <History className="w-4 h-4" />
              <span>Booking History</span>
            </span>
            <span className="font-mono-tabular text-xs">{historyBookings.length}</span>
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
            <span>My Profile</span>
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

          {tab === 'profile' ? (
            <form
              onSubmit={handleProfileSave}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#0B2545]">Customer Profile</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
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
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Service Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House #, Street, Sector / Town"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </form>
          ) : loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading your bookings...
            </div>
          ) : (
            <div className="space-y-4">
              {(tab === 'active' ? activeBookings : historyBookings).length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
                  <Calendar className="w-9 h-9 text-slate-400 mx-auto mb-3" />
                  <h3 className="font-display text-base font-bold text-[#0B2545]">
                    {tab === 'active' ? 'No Active Service Bookings' : 'No Past Booking History'}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 mb-4">
                    {tab === 'active'
                      ? 'Browse verified local providers and submit a service booking request to get started.'
                      : 'Completed, declined, or cancelled bookings will appear here for your records.'}
                  </p>
                  {tab === 'active' && (
                    <button
                      type="button"
                      onClick={onBrowseServices}
                      className="px-4 py-2 rounded-lg bg-[#B8863B] text-white text-xs font-semibold"
                    >
                      Browse Services
                    </button>
                  )}
                </div>
              ) : (
                (tab === 'active' ? activeBookings : historyBookings).map((booking) => (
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
                          Provider: {booking.provider?.full_name || 'Assigned Provider'}
                        </h3>
                      </div>
                      <BookingStatusTag status={booking.status} />
                    </div>

                    <p className="text-sm text-slate-700">{booking.issue_description}</p>
                    <p className="text-xs text-slate-500">
                      Address: {booking.service_address}
                      {booking.quoted_amount_pkr !== null && (
                        <>
                          {' · '}
                          <span className="font-semibold text-emerald-700 font-mono-tabular">
                            Quote: PKR {booking.quoted_amount_pkr.toLocaleString()}
                          </span>
                        </>
                      )}
                    </p>

                    {booking.provider_note && (
                      <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200">
                        Provider Note: {booking.provider_note}
                      </p>
                    )}

                    {booking.decline_reason && (
                      <p className="text-xs text-rose-800 bg-rose-50 p-2.5 rounded border border-rose-200">
                        Decline Reason: {booking.decline_reason}
                      </p>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onTrackReference(booking.reference_number)}
                        className="px-3.5 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold"
                      >
                        Track &amp; Messages
                      </button>

                      {(booking.status === 'pending' || booking.status === 'accepted') && (
                        <button
                          type="button"
                          disabled={cancellingId === booking.id}
                          onClick={() => void handleCancelBooking(booking.id)}
                          className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                        >
                          {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                        </button>
                      )}

                      {booking.status === 'completed' && !booking.customer_rating && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewBookingId(booking.id);
                            setRating(5);
                            setReviewText('');
                          }}
                          className="px-3.5 py-2 rounded-lg border border-[#B8863B] text-[#0B2545] hover:bg-[#FDF6E7] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Star className="w-3.5 h-3.5 text-[#B8863B]" />
                          <span>Rate Service (1–5)</span>
                        </button>
                      )}

                      {booking.customer_rating && (
                        <span className="text-xs text-slate-600 inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-[#B8863B] fill-[#B8863B]" />
                          Rated {booking.customer_rating}/5
                          {booking.customer_review ? ` — "${booking.customer_review}"` : ''}
                        </span>
                      )}
                    </div>

                    {reviewBookingId === booking.id && (
                      <form
                        onSubmit={handleReviewSubmit}
                        className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <div className="flex items-center gap-3">
                          <label className="text-xs font-semibold text-slate-700">Rating:</label>
                          <select
                            value={rating}
                            onChange={(e) => setRating(Number(e.target.value))}
                            className="px-2.5 py-1 text-xs rounded border border-slate-300 bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} Star{n > 1 ? 's' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          placeholder="Optional feedback about the service..."
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="px-3.5 py-1.5 rounded-lg bg-[#B8863B] text-white text-xs font-semibold"
                          >
                            {submittingReview ? 'Saving...' : 'Submit Review'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewBookingId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600"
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
