import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from '../server/app.ts';
import { isValidSupabaseUrl } from '../server/supabaseAdmin.ts';
import {
  adminCategorySchema,
  adminVerifyProviderSchema,
  bookingReviewSchema,
  createBookingSchema,
  generateBookingReference,
  isValidProviderTransition,
  providerRespondBookingSchema,
  updateProviderProfileSchema,
} from '../server/validation.ts';

test('isValidSupabaseUrl rejects empty, non-URL, and placeholder strings', () => {
  assert.equal(isValidSupabaseUrl(''), false);
  assert.equal(isValidSupabaseUrl('MY_SUPABASE_URL'), false);
  assert.equal(isValidSupabaseUrl('https://MY_SUPABASE_URL.supabase.co'), false);
  assert.equal(isValidSupabaseUrl('ftp://example.supabase.co'), false);
  assert.equal(isValidSupabaseUrl('https://abcdefg.supabase.co'), true);
});

test('Booking reference number matches DST-YYYYMMDD-HEX format and is unique', () => {
  const ref1 = generateBookingReference(new Date('2026-12-03T10:00:00Z'));
  const ref2 = generateBookingReference(new Date('2026-12-03T10:00:00Z'));
  assert.match(ref1, /^DST-20261203-[0-9A-F]{6}$/);
  assert.match(ref2, /^DST-20261203-[0-9A-F]{6}$/);
  assert.notEqual(ref1, ref2);
});

test('Booking status transition rules enforce valid workflow', () => {
  assert.equal(isValidProviderTransition('pending', 'accepted'), true);
  assert.equal(isValidProviderTransition('pending', 'declined'), true);
  assert.equal(isValidProviderTransition('accepted', 'in_progress'), true);
  assert.equal(isValidProviderTransition('accepted', 'completed'), true);
  assert.equal(isValidProviderTransition('in_progress', 'completed'), true);

  // Disallowed transitions
  assert.equal(isValidProviderTransition('pending', 'completed'), false);
  assert.equal(isValidProviderTransition('pending', 'in_progress'), false);
  assert.equal(isValidProviderTransition('declined', 'accepted'), false);
  assert.equal(isValidProviderTransition('cancelled', 'in_progress'), false);
  assert.equal(isValidProviderTransition('completed', 'pending'), false);
});

test('Empty or incomplete booking form is rejected by validation schema', () => {
  const emptyRes = createBookingSchema.safeParse({});
  assert.equal(emptyRes.success, false);

  const validRes = createBookingSchema.safeParse({
    provider_id: '11111111-1111-4111-8111-111111111111',
    category_id: '22222222-2222-4222-8222-222222222222',
    issue_description: 'Kitchen sink pipe is leaking under the cabinet.',
    service_address: 'House 14, Street 3, Farid Town, Sahiwal',
    preferred_date: '2026-12-10',
    preferred_time: '09:00 AM - 11:00 AM',
  });
  assert.equal(validRes.success, true);
});

test('Provider profile validation enforces CNIC format, skills, categories, and service areas', () => {
  const badCnic = updateProviderProfileSchema.safeParse({
    cnic_number: '12345',
    skills: ['Pipe Fitting'],
    category_ids: ['22222222-2222-4222-8222-222222222222'],
    experience_years: 4,
    service_areas: ['Farid Town'],
    availability_status: 'available',
    availability_schedule: 'Mon-Sat 9am-7pm',
    estimated_rate_pkr: 1200,
  });
  assert.equal(badCnic.success, false);

  const goodProvider = updateProviderProfileSchema.safeParse({
    cnic_number: '36502-1234567-1',
    skills: ['Pipe Fitting', 'Water Motor Repair'],
    category_ids: ['22222222-2222-4222-8222-222222222222'],
    experience_years: 4,
    service_areas: ['Farid Town', 'Civil Lines'],
    availability_status: 'available',
    availability_schedule: 'Mon-Sat 9am-7pm',
    estimated_rate_pkr: 1200,
    bio: 'Certified residential plumber.',
  });
  assert.equal(goodProvider.success, true);
});

test('Provider respond, review, admin verification, and category schemas validate accurately', () => {
  assert.equal(
    providerRespondBookingSchema.safeParse({
      action: 'accept',
      quoted_amount_pkr: 1800,
      provider_note: 'Will bring replacement valve',
    }).success,
    true
  );
  assert.equal(
    providerRespondBookingSchema.safeParse({
      action: 'decline',
      decline_reason: '',
    }).success,
    false
  );
  assert.equal(bookingReviewSchema.safeParse({ rating: 5, review: 'Great work' }).success, true);
  assert.equal(bookingReviewSchema.safeParse({ rating: 7 }).success, false);
  assert.equal(
    adminVerifyProviderSchema.safeParse({ verification_status: 'approved' }).success,
    true
  );
  assert.equal(
    adminCategorySchema.safeParse({
      name: 'Solar Inverter Repair',
      description: 'Inverter diagnostics, battery wiring and panel cleaning.',
      estimated_cost_min: 1500,
      estimated_cost_max: 7000,
      icon_key: 'zap',
      is_active: true,
    }).success,
    true
  );
});

test('Supabase schema SQL enables RLS on all tables and blocks public admin registration', () => {
  const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const tables = [
    'public.profiles',
    'public.service_categories',
    'public.provider_profiles',
    'public.provider_private_records',
    'public.bookings',
    'public.booking_messages',
  ];
  for (const tbl of tables) {
    assert.ok(
      sql.includes(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing RLS enablement for ${tbl}`
    );
  }

  assert.ok(sql.includes("v_safe_role := 'customer'"), 'Must force non-provider public roles to customer');
  assert.ok(
    sql.includes("NEW.raw_user_meta_data ->> 'name'"),
    'Must support Google OAuth display name fallback in handle_new_user'
  );
  assert.ok(
    sql.includes("'pending'"),
    'Must default new service provider verification_status to pending'
  );
});

test('Express API serves public config safely and protects authenticated/admin/OAuth routes', async () => {
  const app = createApiApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthBody.ok, true);

    const cfgRes = await fetch(`${baseUrl}/api/public-config`);
    assert.equal(cfgRes.status, 200);
    const cfgBody = (await cfgRes.json()) as Record<string, unknown>;
    assert.equal('serviceRoleKey' in cfgBody, false);
    assert.equal('SUPABASE_SERVICE_ROLE_KEY' in cfgBody, false);

    const catRes = await fetch(`${baseUrl}/api/categories`);
    assert.equal(catRes.status, 200);
    const catBody = (await catRes.json()) as { categories: Array<{ name: string }> };
    assert.ok(catBody.categories.length >= 7);

    // Protected routes reject unauthenticated access
    const meRes = await fetch(`${baseUrl}/api/me`);
    assert.ok([401, 503].includes(meRes.status));

    const oauthOnboardRes = await fetch(`${baseUrl}/api/auth/oauth-onboard-provider`, {
      method: 'POST',
    });
    assert.ok([401, 503].includes(oauthOnboardRes.status));

    const adminRes = await fetch(`${baseUrl}/api/admin/overview`);
    assert.ok([401, 503].includes(adminRes.status));

    const adminResetRes = await fetch(
      `${baseUrl}/api/admin/users/11111111-1111-4111-8111-111111111111/reset-password`,
      { method: 'POST' }
    );
    assert.ok([401, 503].includes(adminResetRes.status));

    const createBookingRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.ok([401, 503].includes(createBookingRes.status));
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});
