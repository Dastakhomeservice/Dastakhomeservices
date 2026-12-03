export type UserRole = 'customer' | 'provider' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export type AvailabilityStatus = 'available' | 'busy' | 'unavailable';
export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  address: string;
  city: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  estimated_cost_min: number;
  estimated_cost_max: number;
  icon_key: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProviderProfile {
  id: string;
  skills: string[];
  category_ids: string[];
  experience_years: number;
  service_areas: string[];
  availability_status: AvailabilityStatus;
  availability_schedule: string;
  estimated_rate_pkr: number;
  bio: string;
  verification_status: VerificationStatus;
  verification_note: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PublicProvider {
  id: string;
  full_name: string;
  phone: string;
  city: string;
  skills: string[];
  category_ids: string[];
  experience_years: number;
  service_areas: string[];
  availability_status: AvailabilityStatus;
  availability_schedule: string;
  estimated_rate_pkr: number;
  bio: string;
  verification_status: VerificationStatus;
  average_rating: number | null;
  review_count: number;
  completed_jobs: number;
}

export interface AdminProviderRecord extends PublicProvider {
  email: string;
  address: string;
  account_status: AccountStatus;
  cnic_number: string;
  verification_note: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface BookingMessage {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_role: UserRole;
  sender_name?: string;
  message: string;
  created_at: string;
}

export interface BookingRecord {
  id: string;
  reference_number: string;
  customer_id: string;
  provider_id: string;
  category_id: string;
  issue_description: string;
  service_address: string;
  preferred_date: string;
  preferred_time: string;
  status: BookingStatus;
  quoted_amount_pkr: number | null;
  provider_note: string | null;
  decline_reason: string | null;
  customer_rating: number | null;
  customer_review: string | null;
  created_at: string;
  updated_at: string;
  customer?: {
    id: string;
    full_name: string;
    phone: string;
    email?: string;
    city?: string;
  } | null;
  provider?: {
    id: string;
    full_name: string;
    phone: string;
    city?: string;
  } | null;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  messages?: BookingMessage[];
}

export interface AdminOverview {
  totalCustomers: number;
  totalProviders: number;
  pendingProviders: number;
  approvedProviders: number;
  rejectedProviders: number;
  activeCategories: number;
  totalBookings: number;
  pendingBookings: number;
  inProgressBookings: number;
  completedBookings: number;
}

export const DOCUMENTED_DEFAULT_CATEGORIES: ServiceCategory[] = [
  {
    id: 'preview-plumbing',
    slug: 'plumbing',
    name: 'Plumbing',
    description: 'Pipe leaks, tap installations, drainage clearing, water motor & bathroom fittings.',
    estimated_cost_min: 800,
    estimated_cost_max: 4500,
    icon_key: 'droplets',
    is_active: true,
  },
  {
    id: 'preview-electrics',
    slug: 'electrics',
    name: 'Electrics',
    description: 'Wiring repairs, circuit breakers, ceiling fans, switches, UPS & lighting installation.',
    estimated_cost_min: 700,
    estimated_cost_max: 5000,
    icon_key: 'zap',
    is_active: true,
  },
  {
    id: 'preview-cleaning',
    slug: 'cleaning',
    name: 'Cleaning',
    description: 'Deep home cleaning, kitchen degreasing, water tank & upholstery sanitization.',
    estimated_cost_min: 1500,
    estimated_cost_max: 8000,
    icon_key: 'sparkles',
    is_active: true,
  },
  {
    id: 'preview-ac-maintenance',
    slug: 'ac-maintenance',
    name: 'Air Conditioning Maintenance',
    description: 'Split and window AC servicing, gas refilling, cooling coil wash & installation.',
    estimated_cost_min: 1500,
    estimated_cost_max: 6500,
    icon_key: 'wind',
    is_active: true,
  },
  {
    id: 'preview-appliance-repairs',
    slug: 'appliance-repairs',
    name: 'Appliance Repairs',
    description: 'Refrigerators, washing machines, microwaves, dispensers & motor diagnostics.',
    estimated_cost_min: 1000,
    estimated_cost_max: 5500,
    icon_key: 'wrench',
    is_active: true,
  },
  {
    id: 'preview-painting',
    slug: 'painting',
    name: 'Painting',
    description: 'Interior and exterior wall painting, weatherproofing, putty preparation & touch-ups.',
    estimated_cost_min: 2500,
    estimated_cost_max: 15000,
    icon_key: 'paintbrush',
    is_active: true,
  },
  {
    id: 'preview-carpentry',
    slug: 'carpentry',
    name: 'Carpentry',
    description: 'Door locks, hinges, cabinet repairs, custom woodwork & furniture assembly.',
    estimated_cost_min: 900,
    estimated_cost_max: 6000,
    icon_key: 'hammer',
    is_active: true,
  },
];
