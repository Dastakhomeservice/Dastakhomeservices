import { X } from 'lucide-react';

export function SetupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="bg-[#0B2545] text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 id="setup-modal-title" className="font-display text-lg font-bold">
            Supabase &amp; Deployment Setup Instructions
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#13315C]"
            aria-label="Close setup instructions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-700">
          <div>
            <h3 className="font-semibold text-[#0B2545] mb-1">
              Step 1: Run PostgreSQL Schema &amp; RLS Policies
            </h3>
            <p className="text-xs text-slate-600">
              In your Supabase Dashboard → SQL Editor, run the complete contents of{' '}
              <code className="font-mono-tabular bg-slate-100 px-1.5 py-0.5 rounded">
                supabase/schema.sql
              </code>
              .
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#0B2545] mb-1">
              Step 2: Configure Environment Variables
            </h3>
            <p className="text-xs text-slate-600 mb-2">
              Add these variables in Google AI Studio Secrets (or Netlify Site Environment Variables):
            </p>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono-tabular overflow-x-auto">
{`SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-public-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-secret-service-role-key
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key`}
            </pre>
          </div>

          <div>
            <h3 className="font-semibold text-[#0B2545] mb-1">
              Step 3: Manually Configure the Administrator Account
            </h3>
            <p className="text-xs text-slate-600 mb-2">
              Create your Admin user in Supabase Authentication → Users, then promote their role via SQL Editor:
            </p>
            <pre className="p-3 rounded-lg bg-[#0B2545] text-slate-100 text-xs font-mono-tabular overflow-x-auto">
{`UPDATE public.profiles
SET role = 'admin', account_status = 'active'
WHERE email = 'admin@example.com';`}
            </pre>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
