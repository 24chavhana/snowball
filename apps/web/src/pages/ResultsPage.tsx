import React, { useEffect, useState } from 'react';
import { CheckCircle2, Terminal } from 'lucide-react';

interface BatchResults {
  seed: number;
  scenariosRun: number;
  feasibilityRate: number;
  avgExtraFare: number;
  deadlinesProtected: number;
  baseline: {
    feasibilityRate: number;
    deadlinesProtected: number;
  };
  ticketParsing: {
    samples: number;
    fieldsCorrect: number;
    fieldsTotal: number;
  };
  generatedAt: string;
  engineVersion: string;
}

const FEATURES = [
  'Journey DNA',
  'Ripple Engine',
  'Rescue Mode',
  'Moment Lock',
  'What-If Lab',
  'Smart Ticket Import',
  'Recovery Copilot',
];

export const ResultsPage: React.FC = () => {
  const [batch, setBatch] = useState<BatchResults | null>(null);

  useEffect(() => {
    fetch('/batch-results.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.scenariosRun === 'number') setBatch(data);
      })
      .catch(() => setBatch(null));
  }, []);

  return (
    <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-6">
      <div>
        <span className="eyebrow">Evaluation</span>
        <h1 className="font-display font-bold text-3xl sm:text-4xl mt-1.5">
          Proof, not promises
        </h1>
        <p className="text-sm text-snowDim mt-1.5 max-w-2xl">
          The same demo journey, run through a basic delay alert and through the Snowball recovery
          engine.
        </p>
      </div>

      {/* 3-card comparison row matching PDF p5 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Baseline */}
        <div className="glass-card glass-glow-coral p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-xl">Delay alert only</h2>
              <p className="text-xs text-snowDim mt-1">
                Tells you the train is late. Nothing more.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-coral/20 border border-coral/40 text-[#FFADB6] shrink-0">
              Baseline
            </span>
          </div>

          <div className="space-y-3 mt-1">
            <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-3.5">
              <div className="text-[11px] text-snowDim">Feasibility rate</div>
              <div className="font-display font-semibold text-sm text-[#FFADB6] mt-0.5">
                No alternatives offered
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-3.5">
              <div className="text-[11px] text-snowDim">Recovery cost</div>
              <div className="font-display font-semibold text-sm text-[#FFADB6] mt-0.5">
                Not calculated
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-3.5">
              <div className="text-[11px] text-snowDim">Deadline protection</div>
              <div className="font-display font-semibold text-sm text-[#FFADB6] mt-0.5">
                Not checked
              </div>
            </div>
          </div>
        </div>

        {/* SVG Bars: Three routes, one budget line */}
        <div className="glass-card p-6 flex flex-col justify-between gap-4">
          <div>
            <span className="eyebrow">Extra fare vs budget</span>
            <h2 className="font-display font-bold text-xl mt-1">
              Three routes, one budget line
            </h2>
          </div>

          <svg
            viewBox="0 0 380 185"
            className="w-full h-auto"
            role="img"
            aria-label="Bar chart comparing Flight Rs 4500 over budget, Train Rs 1800 fits, and Bus Rs 900 too late against a Rs 2000 budget line"
          >
            {/* Budget line at Rs 2,000 */}
            <line
              x1="150"
              y1="26"
              x2="150"
              y2="168"
              stroke="#F6B95B"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <text x="158" y="22" fill="#FCD48B" fontSize="11" fontWeight="600">
              Budget Rs 2,000
            </text>

            {/* Flight bar */}
            <text x="4" y="49" fill="#F2F5FF" fontSize="12" fontWeight="500">
              Flight
            </text>
            <text x="220" y="49" fill="#FF9FA9" fontSize="11" fontWeight="500">
              Rs 4,500 · over budget
            </text>
            <rect x="4" y="57" width="335" height="12" rx="6" fill="url(#barCoral)" />

            {/* Train bar */}
            <text x="4" y="96" fill="#F2F5FF" fontSize="12" fontWeight="500">
              Train
            </text>
            <text x="275" y="96" fill="#5EEAD4" fontSize="11" fontWeight="600">
              Rs 1,800 · fits
            </text>
            <rect x="4" y="104" width="134" height="12" rx="6" fill="url(#barMint)" />

            {/* Bus bar */}
            <text x="4" y="143" fill="#F2F5FF" fontSize="12" fontWeight="500">
              Bus
            </text>
            <text x="260" y="143" fill="#FCD48B" fontSize="11" fontWeight="500">
              Rs 900 · too late
            </text>
            <rect x="4" y="151" width="67" height="12" rx="6" fill="#F6B95B" />

            <defs>
              <linearGradient id="barCoral" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FF6B7C" />
                <stop offset="100%" stopColor="#FF9AA5" />
              </linearGradient>
              <linearGradient id="barMint" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#5EEAD4" />
                <stop offset="100%" stopColor="#9DA8FF" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Snowball Recovery Engine */}
        <div className="glass-card glass-glow-mint p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-xl">Snowball</h2>
              <p className="text-xs text-snowDim mt-1">
                Rebuilds the plan around your deadline.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gradient-to-r from-mint to-peri text-[#06122B] shrink-0">
              Recovery engine
            </span>
          </div>

          <div className="space-y-3 mt-1">
            <div className="rounded-2xl bg-auroraTeal/12 border border-mint/30 p-3.5">
              <div className="text-[11px] text-snowDim">Feasibility rate</div>
              <div className="font-display font-semibold text-sm text-mint mt-0.5">
                1 of 3 routes feasible
              </div>
            </div>
            <div className="rounded-2xl bg-auroraTeal/12 border border-mint/30 p-3.5">
              <div className="text-[11px] text-snowDim">Recovery cost</div>
              <div className="font-display font-semibold text-sm text-mint mt-0.5">
                Rs 1,800 extra fare
              </div>
            </div>
            <div className="rounded-2xl bg-auroraTeal/12 border border-mint/30 p-3.5">
              <div className="text-[11px] text-snowDim">Deadline protection</div>
              <div className="font-display font-semibold text-sm text-mint mt-0.5">
                Event deadline kept, with no spare buffer
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Batch Test Results Card */}
      <div className="glass-card border-dashed border-white/25 p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="eyebrow">Batch test results</span>
            <h2 className="font-display font-bold text-2xl mt-1">
              Reproducible scenarios, reported as measured
            </h2>
          </div>

          {batch ? (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-auroraTeal/20 border border-mint/50 text-mint">
              Measured · seed {batch.seed}
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber/15 border border-amber/40 text-[#FCD48B]">
              Fill in after the test run
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-4">
            <div className="text-xs text-snowDim">Scenarios run</div>
            <div className="font-display font-bold text-3xl mt-1 text-snowText">
              {batch ? batch.scenariosRun : '[N]'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-4">
            <div className="text-xs text-snowDim">Feasibility rate</div>
            <div className="font-display font-bold text-3xl mt-1 text-mint">
              {batch ? `${batch.feasibilityRate.toFixed(1)}%` : '[measured]'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-4">
            <div className="text-xs text-snowDim">Average extra fare</div>
            <div className="font-display font-bold text-3xl mt-1 text-snowText">
              {batch ? `Rs ${Math.round(batch.avgExtraFare).toLocaleString('en-IN')}` : '[measured]'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-4">
            <div className="text-xs text-snowDim">Deadlines protected</div>
            <div className="font-display font-bold text-3xl mt-1 text-mint">
              {batch ? `${batch.deadlinesProtected.toFixed(1)}%` : '[measured]'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-snowDim">
          <span>
            Based on a clearly labelled simulated transport dataset. No live bookings and no
            guaranteed arrivals.
            {batch && (
              <>
                {' '}
                Ticket parser accuracy: {batch.ticketParsing.fieldsCorrect}/
                {batch.ticketParsing.fieldsTotal} fields across {batch.ticketParsing.samples} synthetic tickets.
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ice/90 bg-white/5 border border-white/12 px-3 py-1 rounded-full">
            <Terminal className="w-3 h-3 text-mint" /> Reproduce: npm run batch
          </span>
        </div>
      </div>

      {/* NEW: Feature coverage row */}
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-3">
        <span className="eyebrow">Feature coverage</span>
        <div className="flex flex-wrap items-center gap-2">
          {FEATURES.map((f) => (
            <span
              key={f}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-white/6 border border-white/12 text-snowText"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-mint" />
              {f}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
