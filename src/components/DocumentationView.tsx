import { FileText, Server } from 'lucide-react';
import { useState } from 'react';

export function DocumentationView() {
  const [section, setSection] = useState<'project' | 'setup'>('project');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2545]">
            DASTAK Project Documentation &amp; Setup
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Original Software Engineering specification preserved alongside Supabase and Netlify deployment instructions.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSection('project')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              section === 'project' ? 'bg-[#0B2545] text-white' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>DASTAK Documentation</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('setup')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              section === 'setup' ? 'bg-[#0B2545] text-white' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>Supabase &amp; Deployment</span>
          </button>
        </div>
      </div>

      {section === 'project' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-8">
          {/* Header & Original Academic Attribution */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-6 border-b border-slate-200">
            <img
              src="/assets/dastak-logo.png"
              alt="DASTAK Logo — Barani Institute Sahiwal"
              className="w-24 h-24 rounded-full border border-slate-200 bg-white p-1 object-contain shrink-0"
            />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[#0B2545]">
                DASTAK — Home Service Management System
              </h2>
              <p className="text-xs text-slate-600">
                Presented by: <strong>Muhammad Abubakar</strong> · Registration #: <span className="font-mono-tabular">25-Arid-5902</span> · Class: BSCS (Computer Science)
              </p>
              <p className="text-xs text-slate-600">
                Presented to: <strong>Ms. Tehreem Bilal</strong> · Subject: Software Engineering · Barani Institute Sahiwal
              </p>
              <div className="pt-2">
                <a
                  href="/assets/aistudio/badking_e2a858e2.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8863B] hover:underline"
                >
                  View Original Uploaded Documentation PDF →
                </a>
              </div>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-[#0B2545]">1. Abstract</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Dastak gives families a platform where they can find service providers within their household. Users can find verified service providers. Service providers can accept jobs and manage reservations. Administrators can verify accounts and handle any issues.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-[#0B2545]">2. Problem Statement &amp; Introduction</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Customers often find it hard to find trustworthy home service providers, compare services, and manage appointments. Providers also have issues managing customer requests and keeping track of appointments. Dastak brings valuable services to your door with a systematic booking process across 3 main roles: Customers, Service Providers, and an Administrator.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0B2545]">3. Functional &amp; Non-Functional Requirements</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="font-semibold text-[#0B2545]">Functional Requirements</h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 text-xs">
                  <li>User Registration and Login for Customers and Service Providers.</li>
                  <li>Service Searching across Plumbing, Electrics, Cleaning, AC Maintenance, Appliance Repairs, Painting, and Carpentry.</li>
                  <li>Service Provider Details including skills, experience, contact info, and service areas.</li>
                  <li>Service Booking with issue description, address, preferred date/time, and unique reference number.</li>
                  <li>Booking Management for providers to accept/decline and update job statuses (Pending, Accepted, Declined, In Progress, Completed, Cancelled).</li>
                  <li>Administrator Management for customer accounts, provider verification, service categories, and booking records.</li>
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="font-semibold text-[#0B2545]">Non-Functional Requirements</h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 text-xs">
                  <li>User-Friendly Interface with clear labels and logical navigation.</li>
                  <li>Performance with responsive database queries and smooth page transitions.</li>
                  <li>Security protecting personal data, passwords, and role-restricted Admin routes.</li>
                  <li>Reliability maintaining accurate customer, provider, and booking records.</li>
                  <li>Compatibility across Google Chrome, Microsoft Edge, and Mozilla Firefox.</li>
                  <li>Responsive Design adapting cleanly across desktop, tablet, and mobile screens.</li>
                </ul>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-[#0B2545]">4. DASTAK Test Cases Coverage</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              The platform implements validation and workflow rules matching all 11 documented test cases: Customer Registration (TC-01), Customer Login (TC-02), Invalid Password rejection (TC-03), Empty Login Fields validation (TC-04), Invalid Email validation (TC-05), Duplicate User Registration prevention (TC-06), View Available Services (TC-07), Service Booking with reference number (TC-08), Empty Booking Form validation (TC-09), User Logout redirect (TC-10), and Admin Login with Invalid Password rejection (TC-11).
            </p>
          </section>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 text-sm text-slate-700">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B2545] mb-2">
              1. Supabase PostgreSQL &amp; Row Level Security Setup
            </h2>
            <p className="leading-relaxed">
              Execute the SQL script at <code className="font-mono-tabular bg-slate-100 px-1.5 py-0.5 rounded">supabase/schema.sql</code> in your Supabase SQL Editor. This creates the tables, triggers preventing public Admin registration, pending status defaults for Service Providers, and strict Row Level Security policies.
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-[#0B2545] mb-2">
              2. Manual Administrator Account Setup
            </h2>
            <p className="leading-relaxed mb-2">
              Admin accounts cannot be created through the public registration form. To create an Admin user:
            </p>
            <ol className="list-decimal pl-5 space-y-1 text-xs">
              <li>Create the user inside Supabase Dashboard → Authentication → Users (check Auto Confirm).</li>
              <li>Run in Supabase SQL Editor:</li>
            </ol>
            <pre className="mt-2 p-3 rounded-lg bg-[#0B2545] text-slate-100 text-xs font-mono-tabular overflow-x-auto">
{`UPDATE public.profiles
SET role = 'admin', account_status = 'active'
WHERE email = 'your-admin@example.com';`}
            </pre>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-[#0B2545] mb-2">
              3. Environment Variables (AI Studio &amp; Netlify)
            </h2>
            <p className="text-xs leading-relaxed mb-2">
              Never expose <code className="font-mono-tabular">SUPABASE_SERVICE_ROLE_KEY</code> with a <code className="font-mono-tabular">VITE_</code> prefix. Configure:
            </p>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono-tabular overflow-x-auto">
{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key`}
            </pre>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-[#0B2545] mb-2">
              4. Google Sign-In (Customers &amp; Service Providers)
            </h2>
            <p className="text-xs leading-relaxed">
              Enable the <strong>Google</strong> provider under <strong>Supabase Dashboard → Authentication → Providers</strong> with your Google OAuth Client ID and Secret, and add your app URL (e.g. <code className="font-mono-tabular">http://localhost:3000</code> and your production Netlify / Cloud Run URL) to <strong>URL Configuration → Redirect URLs</strong>. Administrator sign-in remains restricted to email and password only.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
