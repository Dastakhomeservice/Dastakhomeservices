import crypto from 'node:crypto';
import { z } from 'zod';
import type { BookingStatus } from '../src/types/dastak.ts';

export const ALLOWED_PUBLIC_ROLES = ['customer', 'provider'] as const;

export const ALLOWED_PROVIDER_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['accepted', 'declined'],
  accepted: ['in_progress', 'completed'],
  in_progress: ['completed'],
  declined: [],
  completed: [],
  cancelled: [],
};

export function isValidProviderTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_PROVIDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function generateBookingReference(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DST-${yyyy}${mm}${dd}-${suffix}`;
}

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  phone: z
    .string()
    .trim()
    .min(7, 'Enter a valid mobile number')
    .max(25, 'Mobile number is too long')
    .regex(/^[+0-9\s()-]{7,25}$/, 'Mobile number contains invalid characters'),
  address: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(80),
});

export const updateProviderProfileSchema = z.object({
  cnic_number: z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{7}-?\d{1}$/, 'CNIC must be 13 digits (e.g. 36502-1234567-1)')
    .optional(),
  skills: z.array(z.string().trim().min(1).max(60)).min(1, 'Select or enter at least one skill').max(20),
  category_ids: z.array(z.string().uuid('Invalid category ID')).min(1, 'Select at least one service category'),
  experience_years: z.coerce.number().int().min(0).max(60),
  service_areas: z.array(z.string().trim().min(2).max(80)).min(1, 'Enter at least one service area').max(20),
  availability_status: z.enum(['available', 'busy', 'unavailable']),
  availability_schedule: z.string().trim().min(3).max(160),
  estimated_rate_pkr: z.coerce.number().int().min(100, 'Minimum estimated rate is PKR 100').max(500000),
  bio: z.string().trim().max(800).optional().default(''),
});

export const createBookingSchema = z.object({
  provider_id: z.string().uuid('Please select a valid service provider'),
  category_id: z.string().uuid('Please select a valid service category'),
  issue_description: z
    .string()
    .trim()
    .min(10, 'Please describe your issue in at least 10 characters')
    .max(1500),
  service_address: z
    .string()
    .trim()
    .min(6, 'Please enter your complete service address')
    .max(350),
  preferred_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Preferred date must be YYYY-MM-DD'),
  preferred_time: z.string().trim().min(2, 'Preferred time slot is required').max(60),
});

export const providerRespondBookingSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('accept'),
    quoted_amount_pkr: z.coerce.number().int().min(0).max(1000000).nullable().optional(),
    provider_note: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('decline'),
    decline_reason: z.string().trim().min(3, 'Please provide a brief reason for declining').max(500),
  }),
]);

export const providerStatusUpdateSchema = z.object({
  status: z.enum(['in_progress', 'completed']),
  provider_note: z.string().trim().max(500).optional(),
});

export const bookingReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  review: z.string().trim().max(800).optional().default(''),
});

export const bookingMessageSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1000),
});

export const adminVerifyProviderSchema = z.object({
  verification_status: z.enum(['approved', 'rejected']),
  verification_note: z.string().trim().max(500).optional().default(''),
});

export const adminUpdateUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(25).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  account_status: z.enum(['active', 'suspended']).optional(),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(400),
  estimated_cost_min: z.coerce.number().int().min(0).max(500000),
  estimated_cost_max: z.coerce.number().int().min(0).max(1000000),
  icon_key: z
    .enum(['droplets', 'zap', 'sparkles', 'wind', 'wrench', 'paintbrush', 'hammer', 'shield'])
    .default('wrench'),
  is_active: z.boolean().default(true),
});

export const adminUpdateBookingSchema = z.object({
  status: z.enum(['pending', 'accepted', 'declined', 'in_progress', 'completed', 'cancelled']),
  provider_note: z.string().trim().max(500).optional(),
});

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
