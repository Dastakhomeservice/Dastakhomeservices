import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Search,
  Star,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiFetch } from '../lib/api';
import type {
  BookingRecord,
  PublicProvider,
  ServiceCategory,
  UserProfile,
} from '../types/dastak';
import { CategoryIcon } from './CategoryIcon';
import { AvailabilityText, VerificationStatusTag } from './StatusBadge';

interface ServicesViewProps {
  categories: ServiceCategory[];
  initialCategoryId?: string;
  profile: UserProfile | null;
  supabaseConfigured: boolean;
  onRequireAuth: () => void;
  onTrackBooking: (ref: string) => void;
}

const TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
  '06:00 PM - 08:00 PM',
];

export function ServicesView({
  categories,
  initialCategoryId = '',
  profile,
  supabaseConfigured,
  onRequireAuth,
  onTrackBooking,
}: ServicesViewProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId);
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');

  const [providers, setProviders] = useState<PublicProvider[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Selected Provider Modal & Booking Form
  const [activeProvider, setActiveProvider] = useState<PublicProvider | null>(null);
  const [bookingCategoryId, setBookingCategoryId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [serviceAddress, setServiceAddress] = useState(profile?.address || '');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [createdBooking, setCreatedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    setSelectedCategoryId(initialCategoryId);
  }, [initialCategoryId]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const fetchProviders = async () => {
    setLoadingProviders(true);
    setLoadError('');
    try {
      const params = new URLSearchParams();
      if (selectedCategoryId && !selectedCategoryId.startsWith('preview-')) {
        params.set('categoryId', selectedCategoryId);
      }
      if (areaFilter.trim()) params.set('area', areaFilter.trim());
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (availabilityFilter) params.set('availability', availabilityFilter);

      const data = await apiFetch<{ providers: PublicProvider[]; isPreview: boolean }>(
        `/api/providers?${params.toString()}`
      );
      setProviders(data.providers || []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load service providers.');
    } finally {
      setLoadingProviders(false);
    }
  };

  useEffect(() => {
    void fetchProviders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategoryId, availabilityFilter]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void fetchProviders();
  };

  const openProviderModal = (provider: PublicProvider) => {
    setActiveProvider(provider);
    setCreatedBooking(null);
    setBookingError('');
    setIssueDescription('');
    setServiceAddress(profile?.address || '');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    setPreferredDate(tomorrow);
    setPreferredTime(TIME_SLOTS[0]);

    const matchingCat =
      selectedCategoryId && provider.category_ids.includes(selectedCategoryId)
        ? selectedCategoryId
        : provider.category_ids[0] || categories[0]?.id || '';
    setBookingCategoryId(matchingCat);
  };

  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBookingError('');

    if (!activeProvider) return;
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (profile.role !== 'customer') {
      setBookingError('Only Customer accounts can submit service bookings.');
      return;
    }
    if (!bookingCategoryId) {
      setBookingError('Please select a service category.');
      return;
    }
    if (!issueDescription.trim() || issueDescription.trim().length < 10) {
      setBookingError('Please describe your issue in at least 10 characters.');
      return;
    }
    if (!serviceAddress.trim() || serviceAddress.trim().length < 6) {
      setBookingError('Please enter your complete service address.');
      return;
    }
    if (!preferredDate) {
      setBookingError('Please choose a preferred appointment date.');
      return;
    }
    if (!preferredTime) {
      setBookingError('Please select a preferred appointment time slot.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const res = await apiFetch<{ booking: BookingRecord }>(
        '/api/bookings',
        {
          method: 'POST',
          body: JSON.stringify({
            provider_id: activeProvider.id,
            category_id: bookingCategoryId,
            issue_description: issueDescription.trim(),
            service_address: serviceAddress.trim(),
            preferred_date: preferredDate,
            preferred_time: preferredTime,
          }),
        },
        true
      );
      setCreatedBooking(res.booking);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to submit booking request.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2545]">
          Browse Services &amp; Verified Providers
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Filter by service category, neighborhood area, or skill to find Admin-verified professionals ready to help.
        </p>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            selectedCategoryId === ''
              ? 'bg-[#0B2545] text-white border-[#0B2545]'
              : 'bg-white text-slate-700 border-slate-200 hover:border-[#B8863B]'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategoryId(cat.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              selectedCategoryId === cat.id
                ? 'bg-[#0B2545] text-white border-[#0B2545]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#B8863B]'
            }`}
          >
            <CategoryIcon iconKey={cat.icon_key} className="w-4 h-4" />
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {/* Selected Category Description Box */}
      {selectedCategory && (
        <div className="mb-6 p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-[#FDF6E7] text-[#0B2545] flex items-center justify-center shrink-0">
              <CategoryIcon iconKey={selectedCategory.icon_key} className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545]">
                {selectedCategory.name}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">{selectedCategory.description}</p>
            </div>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs text-slate-500">Estimated Service Range</p>
            <p className="text-sm font-semibold font-mono-tabular text-[#0B2545]">
              PKR {selectedCategory.estimated_cost_min.toLocaleString()} –{' '}
              {selectedCategory.estimated_cost_max.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Search & Filter Controls */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-xl border border-slate-200 p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3"
      >
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by provider name or skill (e.g. wiring, AC gas)..."
            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
          />
        </div>
        <div className="lg:col-span-3 relative">
          <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            placeholder="Service area / city..."
            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
          />
        </div>
        <div className="lg:col-span-2">
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
            aria-label="Filter by availability"
          >
            <option value="">All Availability</option>
            <option value="available">Available Now</option>
            <option value="busy">Busy / Limited</option>
          </select>
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Search Providers
          </button>
        </div>
      </form>

      {/* Providers List */}
      {loadError && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {loadingProviders ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-xl border border-slate-200 p-6 animate-pulse space-y-3"
            >
              <div className="h-5 bg-slate-200 rounded w-1/2" />
              <div className="h-4 bg-slate-100 rounded w-2/3" />
              <div className="h-16 bg-slate-100 rounded" />
              <div className="h-9 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : providers.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <User className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display text-lg font-semibold text-[#0B2545] mb-1">
            No Verified Providers Found
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {supabaseConfigured
              ? 'No Admin-approved service providers matched your current filters. Try clearing your area or keyword filter, or register and approve a provider in the Admin panel.'
              : 'Connect your Supabase database to search and book live Admin-verified service providers.'}
          </p>
          {(selectedCategoryId || searchQuery || areaFilter || availabilityFilter) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('');
                setSearchQuery('');
                setAreaFilter('');
                setAvailabilityFilter('');
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B2545] hover:border-[#B8863B]"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {providers.map((provider) => {
            const catNames = provider.category_ids
              .map((id) => categoryNameMap.get(id))
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={provider.id}
                className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between hover:border-[#B8863B] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-display text-lg font-bold text-[#0B2545]">
                      {provider.full_name}
                    </h3>
                    <VerificationStatusTag status={provider.verification_status} />
                  </div>

                  <p className="text-xs text-slate-500 mb-3">
                    {provider.city} · {provider.experience_years} yrs experience ·{' '}
                    <AvailabilityText status={provider.availability_status} />
                  </p>

                  {catNames && (
                    <p className="text-xs font-medium text-[#0B2545] mb-2">{catNames}</p>
                  )}

                  <p className="text-sm text-slate-600 line-clamp-2 mb-4">
                    {provider.bio || `Skilled in ${provider.skills.join(', ')}`}
                  </p>

                  <div className="text-xs text-slate-600 space-y-1.5 border-t border-slate-100 pt-3 mb-4">
                    <p>
                      <span className="font-semibold text-slate-700">Skills:</span>{' '}
                      {provider.skills.join(' · ')}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-700">Service Areas:</span>{' '}
                      {provider.service_areas.join(' · ')}
                    </p>
                    <p className="flex items-center justify-between pt-1">
                      <span className="font-mono-tabular font-semibold text-[#0B2545]">
                        Est. PKR {provider.estimated_rate_pkr.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600 tabular-nums">
                        <Star className="w-3.5 h-3.5 text-[#B8863B] fill-[#B8863B]" />
                        {provider.average_rating !== null
                          ? `${provider.average_rating} (${provider.review_count})`
                          : 'New'}
                        {' · '}
                        {provider.completed_jobs} jobs
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openProviderModal(provider)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] text-white text-sm font-semibold transition-colors"
                >
                  View Profile &amp; Book
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Provider Details & Service Booking Modal */}
      {activeProvider && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="provider-modal-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#0B2545] text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <div>
                <h2 id="provider-modal-title" className="font-display text-lg font-bold">
                  {activeProvider.full_name}
                </h2>
                <p className="text-xs text-[#F5C469]">
                  {activeProvider.city} · {activeProvider.experience_years} Years Experience
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveProvider(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#13315C]"
                aria-label="Close booking dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Provider Details Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-b border-slate-200 pb-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Contact &amp; Availability</p>
                  <p className="flex items-center gap-2 text-slate-800">
                    <Phone className="w-4 h-4 text-[#B8863B]" />
                    <span className="font-mono-tabular">{activeProvider.phone || 'Available on booking'}</span>
                  </p>
                  <p className="flex items-center gap-2 text-slate-700">
                    <Clock className="w-4 h-4 text-[#B8863B]" />
                    <span>{activeProvider.availability_schedule}</span>
                  </p>
                  <p className="text-xs">
                    Status: <AvailabilityText status={activeProvider.availability_status} />
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Skills &amp; Areas</p>
                  <p className="text-slate-800">{activeProvider.skills.join(', ')}</p>
                  <p className="text-xs text-slate-600">
                    Areas: {activeProvider.service_areas.join(', ')}
                  </p>
                  <p className="text-xs font-semibold font-mono-tabular text-[#0B2545]">
                    Estimated Visit Rate: PKR {activeProvider.estimated_rate_pkr.toLocaleString()}
                  </p>
                </div>
              </div>

              {createdBooking ? (
                <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display text-lg font-bold text-emerald-950">
                        Booking Request Submitted
                      </h3>
                      <p className="text-sm text-emerald-800 mt-1">
                        Your service request has been sent to {activeProvider.full_name}. Save your reference number below to track status updates.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">Booking Reference Number</p>
                      <p className="text-lg font-bold font-mono-tabular text-[#0B2545]">
                        {createdBooking.reference_number}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const ref = createdBooking.reference_number;
                        setActiveProvider(null);
                        onTrackBooking(ref);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Track Booking Status
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBookingSubmit} noValidate className="space-y-4">
                  <h3 className="font-display text-base font-bold text-[#0B2545]">
                    Request Service Appointment
                  </h3>

                  {!profile && (
                    <div className="p-3.5 rounded-lg bg-[#FDF6E7] border border-[#E5C992] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#0B2545]">
                        Please sign in with a Customer account to submit a booking request.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProvider(null);
                          onRequireAuth();
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        Sign In / Register
                      </button>
                    </div>
                  )}

                  {bookingError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="booking-category"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Service Category *
                    </label>
                    <select
                      id="booking-category"
                      value={bookingCategoryId}
                      onChange={(e) => setBookingCategoryId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                      required
                    >
                      <option value="">Select category...</option>
                      {categories
                        .filter(
                          (c) =>
                            activeProvider.category_ids.length === 0 ||
                            activeProvider.category_ids.includes(c.id)
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-issue"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Describe Your Issue *
                    </label>
                    <textarea
                      id="booking-issue"
                      rows={3}
                      value={issueDescription}
                      onChange={(e) => setIssueDescription(e.target.value)}
                      placeholder="Briefly describe the repair or maintenance task needed..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="booking-address"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Service Address *
                    </label>
                    <input
                      id="booking-address"
                      type="text"
                      value={serviceAddress}
                      onChange={(e) => setServiceAddress(e.target.value)}
                      placeholder="House #, Street, Sector / Town, City"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="booking-date"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Preferred Date *
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="booking-date"
                          type="date"
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="booking-time"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Preferred Time Slot *
                      </label>
                      <select
                        id="booking-time"
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B8863B]"
                        required
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveProvider(null)}
                      className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={bookingSubmitting}
                      className="px-6 py-2.5 rounded-lg bg-[#B8863B] hover:bg-[#9E702B] disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
                    >
                      {bookingSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{bookingSubmitting ? 'Submitting...' : 'Submit Booking Request'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
