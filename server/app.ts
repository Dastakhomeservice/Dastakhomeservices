import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DOCUMENTED_DEFAULT_CATEGORIES,
  type AdminProviderRecord,
  type BookingRecord,
  type BookingStatus,
  type PublicProvider,
  type UserProfile,
  type UserRole,
} from '../src/types/dastak.ts';
import {
  getPublicSupabaseEnv,
  getSupabaseAdmin,
  isServerSupabaseConfigured,
} from './supabaseAdmin.ts';
import {
  adminCategorySchema,
  adminUpdateBookingSchema,
  adminUpdateUserSchema,
  adminVerifyProviderSchema,
  bookingMessageSchema,
  bookingReviewSchema,
  createBookingSchema,
  generateBookingReference,
  isValidProviderTransition,
  providerRespondBookingSchema,
  providerStatusUpdateSchema,
  slugifyCategory,
  updateProfileSchema,
  updateProviderProfileSchema,
} from './validation.ts';

const ADMIN_ALLOWED_EMAILS = new Set([
  'mirzabubakarakram@gmail.com',
  'akasmr39@gmail.com',
]);

interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    profile: UserProfile;
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!isServerSupabaseConfigured()) {
    res.status(503).json({
      error: 'Supabase is not configured on the server. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.',
    });
    return;
  }

  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !userData?.user) {
      res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
      return;
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .single();

    if (profileError || !profile) {
      res.status(403).json({ error: 'User profile not found. Please contact support.' });
      return;
    }

    if (
      profile.role === 'admin' &&
      !ADMIN_ALLOWED_EMAILS.has(String(userData.user.email || '').trim().toLowerCase())
    ) {
      res.status(403).json({ error: 'This email address is not authorized for the DASTAK Administrator portal.' });
      return;
    }

    if (profile.account_status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
      return;
    }

    req.authUser = {
      id: userData.user.id,
      email: userData.user.email || profile.email,
      profile: profile as UserProfile,
    };
    next();
  } catch (err) {
    console.error('Auth verification failed:', err);
    res.status(500).json({ error: 'Failed to verify authentication session.' });
  }
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const role = req.authUser?.profile.role;
    if (!role || !roles.includes(role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

async function enrichBookings(rawBookings: Array<Record<string, unknown>>): Promise<BookingRecord[]> {
  if (rawBookings.length === 0) return [];
  const supabaseAdmin = getSupabaseAdmin();

  const profileIds = Array.from(
    new Set(
      rawBookings.flatMap((b) => [String(b.customer_id), String(b.provider_id)]).filter(Boolean)
    )
  );
  const categoryIds = Array.from(
    new Set(rawBookings.map((b) => String(b.category_id)).filter(Boolean))
  );
  const bookingIds = rawBookings.map((b) => String(b.id));

  const [profilesRes, categoriesRes, messagesRes] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, full_name, phone, email, city').in('id', profileIds),
    supabaseAdmin.from('service_categories').select('id, name, slug').in('id', categoryIds),
    supabaseAdmin
      .from('booking_messages')
      .select('id, booking_id, sender_id, sender_role, message, created_at')
      .in('booking_id', bookingIds)
      .order('created_at', { ascending: true }),
  ]);

  const profileMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));
  const categoryMap = new Map((categoriesRes.data || []).map((c) => [c.id, c]));
  const messagesByBooking = new Map<string, Array<Record<string, unknown>>>();

  for (const msg of messagesRes.data || []) {
    const list = messagesByBooking.get(msg.booking_id) || [];
    const sender = profileMap.get(msg.sender_id);
    list.push({
      ...msg,
      sender_name: sender?.full_name || msg.sender_role,
    });
    messagesByBooking.set(msg.booking_id, list);
  }

  return rawBookings.map((b) => ({
    ...(b as unknown as BookingRecord),
    customer: (profileMap.get(String(b.customer_id)) as BookingRecord['customer']) || null,
    provider: (profileMap.get(String(b.provider_id)) as BookingRecord['provider']) || null,
    category: (categoryMap.get(String(b.category_id)) as BookingRecord['category']) || null,
    messages: (messagesByBooking.get(String(b.id)) as BookingRecord['messages']) || [],
  }));
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const router = express.Router();

  // --------------------------------------------------------------------------
  // Public Health & Configuration
  // --------------------------------------------------------------------------
  router.get('/health', (_req, res) => {
    const pub = getPublicSupabaseEnv();
    res.json({
      ok: true,
      supabaseConfigured: pub.configured,
      serverAdminConfigured: isServerSupabaseConfigured(),
    });
  });

  router.get('/public-config', (_req, res) => {
    const pub = getPublicSupabaseEnv();
    res.json({
      supabaseUrl: pub.supabaseUrl,
      supabaseAnonKey: pub.supabaseAnonKey,
      configured: pub.configured,
      serverReady: isServerSupabaseConfigured(),
    });
  });

  // --------------------------------------------------------------------------
  // Public Service Categories & Verified Provider Search
  // --------------------------------------------------------------------------
  router.get('/categories', async (_req, res) => {
    if (!isServerSupabaseConfigured()) {
      res.json({
        categories: DOCUMENTED_DEFAULT_CATEGORIES,
        isPreview: true,
      });
      return;
    }

    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data, error } = await supabaseAdmin
        .from('service_categories')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) throw error;
      res.json({ categories: data || [], isPreview: false });
    } catch (err) {
      console.error('Error loading categories:', err);
      res.status(500).json({ error: 'Unable to load service categories.' });
    }
  });

  router.get('/providers', async (req, res) => {
    if (!isServerSupabaseConfigured()) {
      res.json({ providers: [], isPreview: true });
      return;
    }

    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : '';
    const area = typeof req.query.area === 'string' ? req.query.area.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const availability =
      typeof req.query.availability === 'string' ? req.query.availability.trim() : '';

    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data: providersData, error: provError } = await supabaseAdmin
        .from('provider_profiles')
        .select(
          'id, skills, category_ids, experience_years, service_areas, availability_status, availability_schedule, estimated_rate_pkr, bio, verification_status'
        )
        .eq('verification_status', 'approved');

      if (provError) throw provError;
      if (!providersData || providersData.length === 0) {
        res.json({ providers: [], isPreview: false });
        return;
      }

      const providerIds = providersData.map((p) => p.id);
      const [profilesRes, bookingsRes] = await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('id, full_name, phone, city, account_status')
          .in('id', providerIds)
          .eq('account_status', 'active'),
        supabaseAdmin
          .from('bookings')
          .select('provider_id, status, customer_rating')
          .in('provider_id', providerIds),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      const profileMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));

      const statsMap = new Map<string, { sum: number; count: number; completed: number }>();
      for (const b of bookingsRes.data || []) {
        const entry = statsMap.get(b.provider_id) || { sum: 0, count: 0, completed: 0 };
        if (b.status === 'completed') entry.completed += 1;
        if (typeof b.customer_rating === 'number') {
          entry.sum += b.customer_rating;
          entry.count += 1;
        }
        statsMap.set(b.provider_id, entry);
      }

      const combined: PublicProvider[] = [];
      for (const p of providersData) {
        const base = profileMap.get(p.id);
        if (!base) continue;

        if (categoryId && isUuid(categoryId) && !(p.category_ids || []).includes(categoryId)) {
          continue;
        }
        if (availability && p.availability_status !== availability) {
          continue;
        }
        if (area) {
          const areaMatch =
            (p.service_areas || []).some((a: string) => a.toLowerCase().includes(area)) ||
            (base.city || '').toLowerCase().includes(area);
          if (!areaMatch) continue;
        }
        if (q) {
          const textBlob = [
            base.full_name,
            base.city,
            p.bio,
            ...(p.skills || []),
            ...(p.service_areas || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!textBlob.includes(q)) continue;
        }

        const st = statsMap.get(p.id);
        combined.push({
          id: p.id,
          full_name: base.full_name,
          phone: base.phone,
          city: base.city,
          skills: p.skills || [],
          category_ids: p.category_ids || [],
          experience_years: p.experience_years,
          service_areas: p.service_areas || [],
          availability_status: p.availability_status,
          availability_schedule: p.availability_schedule,
          estimated_rate_pkr: p.estimated_rate_pkr,
          bio: p.bio,
          verification_status: p.verification_status,
          average_rating: st && st.count > 0 ? Number((st.sum / st.count).toFixed(1)) : null,
          review_count: st ? st.count : 0,
          completed_jobs: st ? st.completed : 0,
        });
      }

      res.json({ providers: combined, isPreview: false });
    } catch (err) {
      console.error('Error searching providers:', err);
      res.status(500).json({ error: 'Unable to search service providers.' });
    }
  });

  // --------------------------------------------------------------------------
  // Authenticated User Profile & Account
  // --------------------------------------------------------------------------
  router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    try {
      const supabaseAdmin = getSupabaseAdmin();
      let providerProfile = null;
      let cnicNumber = '';

      if (authUser.profile.role === 'provider') {
        const [ppRes, privRes] = await Promise.all([
          supabaseAdmin.from('provider_profiles').select('*').eq('id', authUser.id).maybeSingle(),
          supabaseAdmin
            .from('provider_private_records')
            .select('cnic_number')
            .eq('provider_id', authUser.id)
            .maybeSingle(),
        ]);
        providerProfile = ppRes.data || null;
        cnicNumber = privRes.data?.cnic_number || '';
      }

      res.json({
        profile: authUser.profile,
        providerProfile,
        cnicNumber,
      });
    } catch (err) {
      console.error('Error loading user session:', err);
      res.status(500).json({ error: 'Unable to load account details.' });
    }
  });

  router.patch('/me/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' });
      return;
    }

    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .update({
          full_name: parsed.data.full_name,
          phone: parsed.data.phone,
          address: parsed.data.address,
          city: parsed.data.city,
        })
        .eq('id', req.authUser!.id)
        .select('*')
        .single();

      if (error) throw error;
      res.json({ profile: data });
    } catch (err) {
      console.error('Profile update failed:', err);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  router.post('/auth/oauth-onboard-provider', requireAuth, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    if (authUser.profile.role === 'admin') {
      res.status(403).json({ error: 'Administrator accounts cannot be converted to Service Providers.' });
      return;
    }

    try {
      const supabaseAdmin = getSupabaseAdmin();

      if (authUser.profile.role === 'provider') {
        const { data: pp } = await supabaseAdmin
          .from('provider_profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();
        res.json({ profile: authUser.profile, providerProfile: pp || null });
        return;
      }

      const { count, error: countErr } = await supabaseAdmin
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', authUser.id);

      if (countErr) throw countErr;
      if ((count || 0) > 0) {
        res.status(409).json({
          error: 'This Google account is already registered as a Customer with booking history.',
        });
        return;
      }

      const { data: updatedProfile, error: profErr } = await supabaseAdmin
        .from('profiles')
        .update({ role: 'provider' })
        .eq('id', authUser.id)
        .select('*')
        .single();
      if (profErr) throw profErr;

      const { data: createdProvider, error: ppErr } = await supabaseAdmin
        .from('provider_profiles')
        .upsert(
          {
            id: authUser.id,
            verification_status: 'pending',
            availability_status: 'available',
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();
      if (ppErr) throw ppErr;

      await supabaseAdmin
        .from('provider_private_records')
        .upsert({ provider_id: authUser.id, cnic_number: '' }, { onConflict: 'provider_id' });

      res.json({ profile: updatedProfile, providerProfile: createdProvider });
    } catch (err) {
      console.error('OAuth provider onboarding error:', err);
      res.status(500).json({ error: 'Unable to complete Service Provider setup.' });
    }
  });

  // --------------------------------------------------------------------------
  // Service Provider Profile & Verification Status
  // --------------------------------------------------------------------------
  router.put(
    '/provider/profile',
    requireAuth,
    requireRole('provider'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = updateProviderProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid provider profile' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const providerId = req.authUser!.id;

        const { data: updated, error: updateErr } = await supabaseAdmin
          .from('provider_profiles')
          .upsert(
            {
              id: providerId,
              skills: parsed.data.skills,
              category_ids: parsed.data.category_ids,
              experience_years: parsed.data.experience_years,
              service_areas: parsed.data.service_areas,
              availability_status: parsed.data.availability_status,
              availability_schedule: parsed.data.availability_schedule,
              estimated_rate_pkr: parsed.data.estimated_rate_pkr,
              bio: parsed.data.bio,
            },
            { onConflict: 'id' }
          )
          .select('*')
          .single();

        if (updateErr) throw updateErr;

        if (parsed.data.cnic_number) {
          const { error: privErr } = await supabaseAdmin.from('provider_private_records').upsert(
            {
              provider_id: providerId,
              cnic_number: parsed.data.cnic_number,
            },
            { onConflict: 'provider_id' }
          );
          if (privErr) throw privErr;
        }

        res.json({ providerProfile: updated });
      } catch (err) {
        console.error('Provider profile update failed:', err);
        res.status(500).json({ error: 'Unable to update service provider profile.' });
      }
    }
  );

  // --------------------------------------------------------------------------
  // Bookings (Customer, Provider, Shared Tracking & Messaging)
  // --------------------------------------------------------------------------
  router.post(
    '/bookings',
    requireAuth,
    requireRole('customer'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = createBookingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking details' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const customerId = req.authUser!.id;

        // Verify provider is active & admin-approved
        const [provProfileRes, provUserRes, catRes] = await Promise.all([
          supabaseAdmin
            .from('provider_profiles')
            .select('id, verification_status, availability_status')
            .eq('id', parsed.data.provider_id)
            .maybeSingle(),
          supabaseAdmin
            .from('profiles')
            .select('id, account_status')
            .eq('id', parsed.data.provider_id)
            .maybeSingle(),
          supabaseAdmin
            .from('service_categories')
            .select('id, is_active')
            .eq('id', parsed.data.category_id)
            .maybeSingle(),
        ]);

        if (!provProfileRes.data || !provUserRes.data) {
          res.status(404).json({ error: 'Selected service provider does not exist.' });
          return;
        }
        if (
          provProfileRes.data.verification_status !== 'approved' ||
          provUserRes.data.account_status !== 'active'
        ) {
          res
            .status(400)
            .json({ error: 'Selected service provider is not verified or active for bookings.' });
          return;
        }
        if (!catRes.data || !catRes.data.is_active) {
          res.status(400).json({ error: 'Selected service category is unavailable.' });
          return;
        }

        const referenceNumber = generateBookingReference();

        const { data: created, error: insertErr } = await supabaseAdmin
          .from('bookings')
          .insert({
            reference_number: referenceNumber,
            customer_id: customerId,
            provider_id: parsed.data.provider_id,
            category_id: parsed.data.category_id,
            issue_description: parsed.data.issue_description,
            service_address: parsed.data.service_address,
            preferred_date: parsed.data.preferred_date,
            preferred_time: parsed.data.preferred_time,
            status: 'pending',
          })
          .select('*')
          .single();

        if (insertErr) throw insertErr;

        const [enriched] = await enrichBookings([created]);
        res.status(201).json({ booking: enriched });
      } catch (err) {
        console.error('Create booking error:', err);
        res.status(500).json({ error: 'Unable to submit booking request.' });
      }
    }
  );

  router.get('/bookings/my', requireAuth, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    try {
      const supabaseAdmin = getSupabaseAdmin();
      let query = supabaseAdmin.from('bookings').select('*').order('created_at', { ascending: false });

      if (authUser.profile.role === 'customer') {
        query = query.eq('customer_id', authUser.id);
      } else if (authUser.profile.role === 'provider') {
        query = query.eq('provider_id', authUser.id);
      }

      const { data, error } = await query;
      if (error) throw error;

      const enriched = await enrichBookings(data || []);
      res.json({ bookings: enriched });
    } catch (err) {
      console.error('Fetch bookings error:', err);
      res.status(500).json({ error: 'Unable to load bookings.' });
    }
  });

  router.get('/bookings/track/:referenceNumber', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ref = String(req.params.referenceNumber || '').trim().toUpperCase();
    if (!ref) {
      res.status(400).json({ error: 'Booking reference number is required.' });
      return;
    }

    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data, error } = await supabaseAdmin
        .from('bookings')
        .select('*')
        .eq('reference_number', ref)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        res.status(404).json({ error: `No booking found with reference number ${ref}.` });
        return;
      }

      const authUser = req.authUser!;
      const isParticipant =
        data.customer_id === authUser.id ||
        data.provider_id === authUser.id ||
        authUser.profile.role === 'admin';

      if (!isParticipant) {
        res.status(403).json({ error: 'You are not authorized to view this booking reference.' });
        return;
      }

      const [enriched] = await enrichBookings([data]);
      res.json({ booking: enriched });
    } catch (err) {
      console.error('Track booking error:', err);
      res.status(500).json({ error: 'Unable to track booking.' });
    }
  });

  router.post(
    '/bookings/:id/cancel',
    requireAuth,
    requireRole('customer'),
    async (req: AuthenticatedRequest, res) => {
      const bookingId = String(req.params.id || '');
      if (!isUuid(bookingId)) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data: booking, error: fetchErr } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .eq('id', bookingId)
          .single();

        if (fetchErr || !booking) {
          res.status(404).json({ error: 'Booking not found.' });
          return;
        }
        if (booking.customer_id !== req.authUser!.id) {
          res.status(403).json({ error: 'You can only cancel your own bookings.' });
          return;
        }
        if (!['pending', 'accepted'].includes(booking.status)) {
          res.status(400).json({ error: 'Only pending or accepted bookings can be cancelled.' });
          return;
        }

        const { data: updated, error: updateErr } = await supabaseAdmin
          .from('bookings')
          .update({ status: 'cancelled' })
          .eq('id', bookingId)
          .select('*')
          .single();

        if (updateErr) throw updateErr;
        const [enriched] = await enrichBookings([updated]);
        res.json({ booking: enriched });
      } catch (err) {
        console.error('Cancel booking error:', err);
        res.status(500).json({ error: 'Unable to cancel booking.' });
      }
    }
  );

  router.post(
    '/bookings/:id/review',
    requireAuth,
    requireRole('customer'),
    async (req: AuthenticatedRequest, res) => {
      const bookingId = String(req.params.id || '');
      if (!isUuid(bookingId)) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      const parsed = bookingReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid rating' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data: booking, error: fetchErr } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .eq('id', bookingId)
          .single();

        if (fetchErr || !booking) {
          res.status(404).json({ error: 'Booking not found.' });
          return;
        }
        if (booking.customer_id !== req.authUser!.id) {
          res.status(403).json({ error: 'You can only review your own bookings.' });
          return;
        }
        if (booking.status !== 'completed') {
          res.status(400).json({ error: 'You can submit a review once the job is completed.' });
          return;
        }

        const { data: updated, error: updateErr } = await supabaseAdmin
          .from('bookings')
          .update({
            customer_rating: parsed.data.rating,
            customer_review: parsed.data.review,
          })
          .eq('id', bookingId)
          .select('*')
          .single();

        if (updateErr) throw updateErr;
        const [enriched] = await enrichBookings([updated]);
        res.json({ booking: enriched });
      } catch (err) {
        console.error('Submit review error:', err);
        res.status(500).json({ error: 'Unable to save review.' });
      }
    }
  );

  router.post(
    '/provider/bookings/:id/respond',
    requireAuth,
    requireRole('provider'),
    async (req: AuthenticatedRequest, res) => {
      const bookingId = String(req.params.id || '');
      if (!isUuid(bookingId)) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      const parsed = providerRespondBookingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid response data' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const providerId = req.authUser!.id;

        const { data: provProfile } = await supabaseAdmin
          .from('provider_profiles')
          .select('verification_status')
          .eq('id', providerId)
          .single();

        if (!provProfile || provProfile.verification_status !== 'approved') {
          res.status(403).json({ error: 'Your provider account must be verified by Admin first.' });
          return;
        }

        const { data: booking } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .eq('id', bookingId)
          .single();

        if (!booking || booking.provider_id !== providerId) {
          res.status(404).json({ error: 'Booking request not found.' });
          return;
        }

        const nextStatus: BookingStatus = parsed.data.action === 'accept' ? 'accepted' : 'declined';
        if (!isValidProviderTransition(booking.status as BookingStatus, nextStatus)) {
          res.status(400).json({ error: `Cannot ${parsed.data.action} a booking in "${booking.status}" status.` });
          return;
        }

        const patch =
          parsed.data.action === 'accept'
            ? {
                status: 'accepted',
                quoted_amount_pkr: parsed.data.quoted_amount_pkr ?? null,
                provider_note: parsed.data.provider_note || null,
              }
            : {
                status: 'declined',
                decline_reason: parsed.data.decline_reason,
              };

        const { data: updated, error: updateErr } = await supabaseAdmin
          .from('bookings')
          .update(patch)
          .eq('id', bookingId)
          .select('*')
          .single();

        if (updateErr) throw updateErr;
        const [enriched] = await enrichBookings([updated]);
        res.json({ booking: enriched });
      } catch (err) {
        console.error('Provider respond error:', err);
        res.status(500).json({ error: 'Unable to update booking response.' });
      }
    }
  );

  router.post(
    '/provider/bookings/:id/status',
    requireAuth,
    requireRole('provider'),
    async (req: AuthenticatedRequest, res) => {
      const bookingId = String(req.params.id || '');
      if (!isUuid(bookingId)) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      const parsed = providerStatusUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status update' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const providerId = req.authUser!.id;

        const { data: provProfile } = await supabaseAdmin
          .from('provider_profiles')
          .select('verification_status')
          .eq('id', providerId)
          .single();

        if (!provProfile || provProfile.verification_status !== 'approved') {
          res.status(403).json({ error: 'Your provider account must be verified by Admin first.' });
          return;
        }

        const { data: booking } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .eq('id', bookingId)
          .single();

        if (!booking || booking.provider_id !== providerId) {
          res.status(404).json({ error: 'Booking not found.' });
          return;
        }

        if (!isValidProviderTransition(booking.status as BookingStatus, parsed.data.status)) {
          res.status(400).json({
            error: `Invalid status transition from "${booking.status}" to "${parsed.data.status}".`,
          });
          return;
        }

        const patch: Record<string, unknown> = { status: parsed.data.status };
        if (parsed.data.provider_note !== undefined) {
          patch.provider_note = parsed.data.provider_note;
        }

        const { data: updated, error: updateErr } = await supabaseAdmin
          .from('bookings')
          .update(patch)
          .eq('id', bookingId)
          .select('*')
          .single();

        if (updateErr) throw updateErr;
        const [enriched] = await enrichBookings([updated]);
        res.json({ booking: enriched });
      } catch (err) {
        console.error('Provider status update error:', err);
        res.status(500).json({ error: 'Unable to update job status.' });
      }
    }
  );

  router.post('/bookings/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const bookingId = String(req.params.id || '');
    if (!isUuid(bookingId)) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }

    const parsed = bookingMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message' });
      return;
    }

    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data: booking } = await supabaseAdmin
        .from('bookings')
        .select('id, customer_id, provider_id')
        .eq('id', bookingId)
        .single();

      if (!booking) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const authUser = req.authUser!;
      const allowed =
        booking.customer_id === authUser.id ||
        booking.provider_id === authUser.id ||
        authUser.profile.role === 'admin';

      if (!allowed) {
        res.status(403).json({ error: 'You cannot send messages on this booking.' });
        return;
      }

      const { data: msg, error: msgErr } = await supabaseAdmin
        .from('booking_messages')
        .insert({
          booking_id: bookingId,
          sender_id: authUser.id,
          sender_role: authUser.profile.role,
          message: parsed.data.message,
        })
        .select('*')
        .single();

      if (msgErr) throw msgErr;
      res.status(201).json({
        message: {
          ...msg,
          sender_name: authUser.profile.full_name,
        },
      });
    } catch (err) {
      console.error('Send message error:', err);
      res.status(500).json({ error: 'Unable to send booking message.' });
    }
  });

  // --------------------------------------------------------------------------
  // Admin Management Routes (Strictly Role = 'admin')
  // --------------------------------------------------------------------------
  router.get(
    '/admin/overview',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res) => {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const [profilesRes, providersRes, categoriesRes, bookingsRes] = await Promise.all([
          supabaseAdmin.from('profiles').select('role'),
          supabaseAdmin.from('provider_profiles').select('verification_status'),
          supabaseAdmin.from('service_categories').select('is_active'),
          supabaseAdmin.from('bookings').select('status'),
        ]);

        const profiles = profilesRes.data || [];
        const providers = providersRes.data || [];
        const categories = categoriesRes.data || [];
        const bookings = bookingsRes.data || [];

        res.json({
          overview: {
            totalCustomers: profiles.filter((p) => p.role === 'customer').length,
            totalProviders: providers.length,
            pendingProviders: providers.filter((p) => p.verification_status === 'pending').length,
            approvedProviders: providers.filter((p) => p.verification_status === 'approved').length,
            rejectedProviders: providers.filter((p) => p.verification_status === 'rejected').length,
            activeCategories: categories.filter((c) => c.is_active).length,
            totalBookings: bookings.length,
            pendingBookings: bookings.filter((b) => b.status === 'pending').length,
            inProgressBookings: bookings.filter(
              (b) => b.status === 'accepted' || b.status === 'in_progress'
            ).length,
            completedBookings: bookings.filter((b) => b.status === 'completed').length,
          },
        });
      } catch (err) {
        console.error('Admin overview error:', err);
        res.status(500).json({ error: 'Unable to load admin overview.' });
      }
    }
  );

  router.get(
    '/admin/providers',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res) => {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const [ppRes, profRes, privRes, bookingsRes] = await Promise.all([
          supabaseAdmin.from('provider_profiles').select('*').order('created_at', { ascending: false }),
          supabaseAdmin.from('profiles').select('*').eq('role', 'provider'),
          supabaseAdmin.from('provider_private_records').select('provider_id, cnic_number'),
          supabaseAdmin.from('bookings').select('provider_id, status, customer_rating'),
        ]);

        const profMap = new Map((profRes.data || []).map((p) => [p.id, p]));
        const privMap = new Map((privRes.data || []).map((r) => [r.provider_id, r.cnic_number]));

        const statsMap = new Map<string, { sum: number; count: number; completed: number }>();
        for (const b of bookingsRes.data || []) {
          const entry = statsMap.get(b.provider_id) || { sum: 0, count: 0, completed: 0 };
          if (b.status === 'completed') entry.completed += 1;
          if (typeof b.customer_rating === 'number') {
            entry.sum += b.customer_rating;
            entry.count += 1;
          }
          statsMap.set(b.provider_id, entry);
        }

        const providers: AdminProviderRecord[] = [];
        for (const pp of ppRes.data || []) {
          const base = profMap.get(pp.id);
          if (!base) continue;
          const st = statsMap.get(pp.id);
          providers.push({
            id: pp.id,
            full_name: base.full_name,
            email: base.email,
            phone: base.phone,
            address: base.address,
            city: base.city,
            account_status: base.account_status,
            cnic_number: privMap.get(pp.id) || '',
            skills: pp.skills || [],
            category_ids: pp.category_ids || [],
            experience_years: pp.experience_years,
            service_areas: pp.service_areas || [],
            availability_status: pp.availability_status,
            availability_schedule: pp.availability_schedule,
            estimated_rate_pkr: pp.estimated_rate_pkr,
            bio: pp.bio,
            verification_status: pp.verification_status,
            verification_note: pp.verification_note,
            verified_at: pp.verified_at,
            created_at: base.created_at,
            average_rating: st && st.count > 0 ? Number((st.sum / st.count).toFixed(1)) : null,
            review_count: st ? st.count : 0,
            completed_jobs: st ? st.completed : 0,
          });
        }

        res.json({ providers });
      } catch (err) {
        console.error('Admin load providers error:', err);
        res.status(500).json({ error: 'Unable to load providers.' });
      }
    }
  );

  router.post(
    '/admin/providers/:id/verify',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const providerId = String(req.params.id || '');
      if (!isUuid(providerId)) {
        res.status(400).json({ error: 'Invalid provider ID.' });
        return;
      }

      const parsed = adminVerifyProviderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification input' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('provider_profiles')
          .update({
            verification_status: parsed.data.verification_status,
            verification_note: parsed.data.verification_note || null,
            verified_by: req.authUser!.id,
            verified_at: new Date().toISOString(),
          })
          .eq('id', providerId)
          .select('*')
          .single();

        if (error) throw error;
        res.json({ providerProfile: data });
      } catch (err) {
        console.error('Verify provider error:', err);
        res.status(500).json({ error: 'Unable to update provider verification.' });
      }
    }
  );

  router.patch(
    '/admin/providers/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const providerId = String(req.params.id || '');
      if (!isUuid(providerId)) {
        res.status(400).json({ error: 'Invalid provider ID.' });
        return;
      }

      const parsed = adminUpdateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid provider update' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('profiles')
          .update(parsed.data)
          .eq('id', providerId)
          .eq('role', 'provider')
          .select('*')
          .single();

        if (error) throw error;
        res.json({ profile: data });
      } catch (err) {
        console.error('Admin update provider error:', err);
        res.status(500).json({ error: 'Unable to update provider record.' });
      }
    }
  );

  router.get(
    '/admin/customers',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res) => {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('role', 'customer')
          .order('created_at', { ascending: false });

        if (error) throw error;
        res.json({ customers: data || [] });
      } catch (err) {
        console.error('Admin load customers error:', err);
        res.status(500).json({ error: 'Unable to load customers.' });
      }
    }
  );

  router.patch(
    '/admin/customers/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const customerId = String(req.params.id || '');
      if (!isUuid(customerId)) {
        res.status(400).json({ error: 'Invalid customer ID.' });
        return;
      }

      const parsed = adminUpdateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customer update' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('profiles')
          .update(parsed.data)
          .eq('id', customerId)
          .eq('role', 'customer')
          .select('*')
          .single();

        if (error) throw error;
        res.json({ customer: data });
      } catch (err) {
        console.error('Admin update customer error:', err);
        res.status(500).json({ error: 'Unable to update customer profile.' });
      }
    }
  );

  router.get(
    '/admin/categories',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res) => {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('service_categories')
          .select('*')
          .order('name', { ascending: true });

        if (error) throw error;
        res.json({ categories: data || [] });
      } catch (err) {
        console.error('Admin categories error:', err);
        res.status(500).json({ error: 'Unable to load service categories.' });
      }
    }
  );

  router.post(
    '/admin/categories',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = adminCategorySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data' });
        return;
      }

      if (parsed.data.estimated_cost_max < parsed.data.estimated_cost_min) {
        res.status(400).json({ error: 'Maximum estimated cost cannot be lower than minimum cost.' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const slug = slugifyCategory(parsed.data.name);
        const { data, error } = await supabaseAdmin
          .from('service_categories')
          .insert({
            slug,
            name: parsed.data.name,
            description: parsed.data.description,
            estimated_cost_min: parsed.data.estimated_cost_min,
            estimated_cost_max: parsed.data.estimated_cost_max,
            icon_key: parsed.data.icon_key,
            is_active: parsed.data.is_active,
          })
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            res.status(409).json({ error: 'A service category with this name already exists.' });
            return;
          }
          throw error;
        }
        res.status(201).json({ category: data });
      } catch (err) {
        console.error('Create category error:', err);
        res.status(500).json({ error: 'Unable to create service category.' });
      }
    }
  );

  router.patch(
    '/admin/categories/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const categoryId = String(req.params.id || '');
      if (!isUuid(categoryId)) {
        res.status(400).json({ error: 'Invalid category ID.' });
        return;
      }

      const parsed = adminCategorySchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category update' });
        return;
      }

      if (
        parsed.data.estimated_cost_min !== undefined &&
        parsed.data.estimated_cost_max !== undefined &&
        parsed.data.estimated_cost_max < parsed.data.estimated_cost_min
      ) {
        res.status(400).json({ error: 'Maximum estimated cost cannot be lower than minimum cost.' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const patch: Record<string, unknown> = { ...parsed.data };
        if (parsed.data.name) {
          patch.slug = slugifyCategory(parsed.data.name);
        }

        const { data, error } = await supabaseAdmin
          .from('service_categories')
          .update(patch)
          .eq('id', categoryId)
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            res.status(409).json({ error: 'A service category with this name already exists.' });
            return;
          }
          throw error;
        }
        res.json({ category: data });
      } catch (err) {
        console.error('Update category error:', err);
        res.status(500).json({ error: 'Unable to update service category.' });
      }
    }
  );

  router.get(
    '/admin/bookings',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res) => {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        const enriched = await enrichBookings(data || []);
        res.json({ bookings: enriched });
      } catch (err) {
        console.error('Admin bookings error:', err);
        res.status(500).json({ error: 'Unable to load bookings.' });
      }
    }
  );

  router.patch(
    '/admin/bookings/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const bookingId = String(req.params.id || '');
      if (!isUuid(bookingId)) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      const parsed = adminUpdateBookingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking update' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin
          .from('bookings')
          .update(parsed.data)
          .eq('id', bookingId)
          .select('*')
          .single();

        if (error) throw error;
        const [enriched] = await enrichBookings([data]);
        res.json({ booking: enriched });
      } catch (err) {
        console.error('Admin update booking error:', err);
        res.status(500).json({ error: 'Unable to update booking record.' });
      }
    }
  );

  router.post(
    '/admin/users/:id/reset-password',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      const userId = String(req.params.id || '');
      if (!isUuid(userId)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data: userProfile, error: userErr } = await supabaseAdmin
          .from('profiles')
          .select('id, email, full_name, role')
          .eq('id', userId)
          .single();

        if (userErr || !userProfile) {
          res.status(404).json({ error: 'User account not found.' });
          return;
        }

        const appUrl = (process.env.APP_URL || '').trim();
        let redirectTo: string | undefined;
        if (appUrl) {
          try {
            const parsedUrl = new URL(appUrl);
            if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
              redirectTo = parsedUrl.origin;
            }
          } catch {
            redirectTo = undefined;
          }
        }

        const { error: resetErr } = await supabaseAdmin.auth.resetPasswordForEmail(
          userProfile.email,
          redirectTo ? { redirectTo } : undefined
        );

        if (resetErr) throw resetErr;
        res.json({
          message: `Password reset email sent to ${userProfile.email}.`,
        });
      } catch (err) {
        console.error('Admin reset password error:', err);
        res.status(500).json({ error: 'Unable to send password reset email.' });
      }
    }
  );

  app.use('/api', router);
  app.use('/.netlify/functions/api', router);

  return app;
}
