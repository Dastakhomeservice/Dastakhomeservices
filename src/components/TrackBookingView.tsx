import { AlertCircle, CheckCircle2, Loader2, Search, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../lib/api';
import type { BookingRecord, BookingStatus, UserProfile } from '../types/dastak';
import { BookingStatusTag } from './StatusBadge';

interface TrackBookingViewProps {
  initialReference?: string;
  profile: UserProfile | null;
  onRequireAuth: () => void;
}

const TIMELINE_STEPS: Array<{ status: BookingStatus; label: string }> = [
  { status: 'pending', label: 'Request Submitted' },
  { status: 'accepted', label: 'Provider Accepted' },
  { status: 'in_progress', label: 'Work In Progress' },
  { status: 'completed', label: 'Job Completed' },
];

export function TrackBookingView({
  initialReference = '',
  profile,
  onRequireAuth,
}: TrackBookingViewProps) {
  const [referenceInput, setReferenceInput] = useState(initialReference);
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const lookupReference = async (ref: string) => {
    const clean = ref.trim().toUpperCase();
    if (!clean) {
      setErrorMsg('Please enter a booking reference number (e.g. DST-20261203-A1B2C3).');
      return;
    }
    if (!profile) {
      setErrorMsg('Please sign in to view booking tracking details.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        `/api/bookings/track/${encodeURIComponent(clean)}`,
        {},
        true
      );
      setBooking(res.booking);
    } catch (err) {
      setBooking(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to locate booking.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialReference && profile) {
      setReferenceInput(initialReference);
      void lookupReference(initialReference);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReference, profile?.id]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupReference(referenceInput);
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!booking || !messageText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await apiFetch<{ message: NonNullable<BookingRecord['messages']>[number] }>(
        `/api/bookings/${booking.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ message: messageText.trim() }),
        },
        true
      );
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              messages: [...(prev.messages || []), res.message],
            }
          : prev
      );
      setMessageText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const currentStepIndex = booking
    ? TIMELINE_STEPS.findIndex((s) => s.status === booking.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2545]">
          Track Service Booking
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter your unique DASTAK booking reference number to check live job progress, provider quotation, and updates.
        </p>
      </div>

      {!profile && (
        <div className="mb-6 p-4 rounded-xl bg-[#FDF6E7] border border-[#E5C992] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#0B2545]">
            For customer privacy and security, sign in with the account linked to your booking reference.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Sign In
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 mb-8"
      >
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={referenceInput}
            onChange={(e) => setReferenceInput(e.target.value.toUpperCase())}
            placeholder="Enter Reference Number (e.g. DST-20261203-A1B2C3)"
            className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Track Reference</span>
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {booking && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="bg-[#0B2545] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#F5C469]">Booking Reference Number</p>
              <h2 className="font-mono-tabular text-xl font-bold mt-0.5">
                {booking.reference_number}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {booking.category?.name || 'Home Service'} · Scheduled {booking.preferred_date} ({booking.preferred_time})
              </p>
            </div>
            <BookingStatusTag status={booking.status} />
          </div>

          <div className="p-6 space-y-6">
            {/* Progress Timeline */}
            {booking.status === 'declined' || booking.status === 'cancelled' ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-900">
                <p className="font-semibold">
                  This booking was {booking.status === 'declined' ? 'declined by the service provider' : 'cancelled'}.
                </p>
                {booking.decline_reason && (
                  <p className="mt-1 text-xs text-rose-800">Reason: {booking.decline_reason}</p>
                )}
              </div>
            ) : (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-3">Service Progress</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {TIMELINE_STEPS.map((step, index) => {
                    const reached = currentStepIndex >= index;
                    return (
                      <div
                        key={step.status}
                        className={`p-3 rounded-lg border text-xs ${
                          reached
                            ? 'bg-[#FDF6E7] border-[#B8863B] text-[#0B2545]'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              reached ? 'text-[#B8863B]' : 'text-slate-300'
                            }`}
                          />
                          <span>{step.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200 text-sm">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">Customer &amp; Location</p>
                <p className="font-semibold text-[#0B2545]">
                  {booking.customer?.full_name || 'Customer'}
                </p>
                <p className="text-slate-600 font-mono-tabular text-xs">
                  {booking.customer?.phone}
                </p>
                <p className="text-slate-700">{booking.service_address}</p>
                <p className="text-xs text-slate-500 pt-1">Issue Description:</p>
                <p className="text-slate-700">{booking.issue_description}</p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">Assigned Provider &amp; Quote</p>
                <p className="font-semibold text-[#0B2545]">
                  {booking.provider?.full_name || 'Provider'}
                </p>
                <p className="text-slate-600 font-mono-tabular text-xs">
                  {booking.provider?.phone}
                </p>
                {booking.quoted_amount_pkr !== null && (
                  <p className="text-sm font-semibold font-mono-tabular text-emerald-700 pt-1">
                    Provider Quote: PKR {booking.quoted_amount_pkr.toLocaleString()}
                  </p>
                )}
                {booking.provider_note && (
                  <p className="text-xs text-slate-600">Note: {booking.provider_note}</p>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-500 mb-3">Booking Updates &amp; Messages</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto mb-3">
                {(booking.messages || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No messages recorded for this booking yet.</p>
                ) : (
                  (booking.messages || []).map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="font-semibold text-[#0B2545]">
                          {m.sender_name || m.sender_role} ({m.sender_role})
                        </span>
                        <span className="font-mono-tabular">
                          {new Date(m.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-800">{m.message}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Write an update or question about this booking..."
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !messageText.trim()}
                  className="px-4 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
