import { CheckCircle2, MapPin, Recycle, ScanLine, ShieldCheck, Truck } from 'lucide-react';

export function HeroVisual() {
  return (
    <div className="relative w-full max-w-xl mx-auto lg:ml-auto">
      {/* Subtle ambient backdrop */}
      <div
        aria-hidden="true"
        className="absolute -inset-4 rounded-3xl bg-emerald-500/10 blur-2xl"
      />

      <div className="relative rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
        {/* Top window bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="ml-2 text-xs font-semibold text-slate-600">
              EcoSort AI Operations Console
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Platform Preview
          </span>
        </div>

        {/* Main preview body */}
        <div className="p-5 space-y-4">
          {/* AI Waste Scan Card */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ScanLine className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    AI Waste Classification
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    Mixed Recyclables &amp; PET Plastics
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-white border border-emerald-200 rounded-lg px-2.5 py-1">
                96.4% Match
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                <span className="text-slate-500 block">Stream</span>
                <span className="font-semibold text-slate-900">Dry Recyclable</span>
              </div>
              <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                <span className="text-slate-500 block">Priority</span>
                <span className="font-semibold text-amber-600">High</span>
              </div>
              <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                <span className="text-slate-500 block">Zone</span>
                <span className="font-semibold text-slate-900">Ward 14</span>
              </div>
            </div>
          </div>

          {/* Smart City Ward Grid + Dispatch */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  Smart City Grid
                </span>
                <span className="text-[11px] font-medium text-slate-500">Illustrative</span>
              </div>
              {/* Clean geometric city block vector */}
              <svg
                viewBox="0 0 200 92"
                className="w-full h-22 rounded-lg bg-slate-50 border border-slate-100"
                aria-hidden="true"
              >
                <path d="M0 30 H200 M0 62 H200 M55 0 V92 M135 0 V92" stroke="#e2e8f0" strokeWidth="2" />
                <rect x="14" y="10" width="28" height="14" rx="3" fill="#d1fae5" />
                <rect x="68" y="38" width="52" height="16" rx="3" fill="#ecfdf5" stroke="#a7f3d0" />
                <rect x="148" y="68" width="38" height="16" rx="3" fill="#d1fae5" />
                <circle cx="55" cy="30" r="5" fill="#059669" />
                <circle cx="135" cy="62" r="5" fill="#0f172a" />
                <circle cx="135" cy="30" r="4" fill="#f59e0b" />
              </svg>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 bg-white flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-emerald-600" />
                  Crew Dispatch
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Assigned
                </span>
              </div>
              <div className="my-2 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Sanitation Unit</span>
                  <span className="font-semibold text-slate-900">Team Alpha-04</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-600 h-full w-3/4 rounded-full" />
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                <span className="inline-flex items-center gap-1">
                  <Recycle className="h-3 w-3 text-emerald-600" />
                  MRF Routing Ready
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-slate-600" />
                  Verified
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
