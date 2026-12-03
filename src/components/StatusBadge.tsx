import {
  CheckCircle2,
  Clock,
  Hammer,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { AccountStatus, AvailabilityStatus, BookingStatus, VerificationStatus } from '../types/dastak';

export function BookingStatusTag({ status }: { status: BookingStatus }) {
  const map: Record<
    BookingStatus,
    { label: string; classes: string; icon: typeof Clock }
  > = {
    pending: {
      label: 'Pending Review',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: Clock,
    },
    accepted: {
      label: 'Accepted',
      classes: 'bg-sky-50 text-sky-800 border-sky-200',
      icon: CheckCircle2,
    },
    in_progress: {
      label: 'In Progress',
      classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      icon: Hammer,
    },
    completed: {
      label: 'Completed',
      classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      icon: ShieldCheck,
    },
    declined: {
      label: 'Declined',
      classes: 'bg-rose-50 text-rose-800 border-rose-200',
      icon: XCircle,
    },
    cancelled: {
      label: 'Cancelled',
      classes: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: XCircle,
    },
  };

  const item = map[status] || map.pending;
  const Icon = item.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${item.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </span>
  );
}

export function VerificationStatusTag({ status }: { status: VerificationStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 whitespace-nowrap shrink-0">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Verified Provider</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border bg-rose-50 text-rose-800 border-rose-200 whitespace-nowrap shrink-0">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Verification Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border bg-amber-50 text-amber-800 border-amber-200 whitespace-nowrap shrink-0">
      <Loader2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Pending Verification</span>
    </span>
  );
}

export function AvailabilityText({ status }: { status: AvailabilityStatus }) {
  if (status === 'available') {
    return <span className="text-emerald-700 font-medium">Available Now</span>;
  }
  if (status === 'busy') {
    return <span className="text-amber-700 font-medium">Busy / Limited Slots</span>;
  }
  return <span className="text-slate-500 font-medium">Currently Unavailable</span>;
}

export function AccountStatusTag({ status }: { status: AccountStatus }) {
  if (status === 'suspended') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border bg-rose-50 text-rose-800 border-rose-200 whitespace-nowrap">
        Suspended
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 whitespace-nowrap">
      Active
    </span>
  );
}
