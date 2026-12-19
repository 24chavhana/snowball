import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  TrainFront,
  Plane,
  Hotel,
  Bus,
  Car,
  MapPin,
  Lock,
  Sparkles,
  Plus,
  Share2,
  ChevronDown,
  ChevronUp,
  Send,
  AlertTriangle,
  Check,
  Route,
} from 'lucide-react';
import {
  formatCurrency,
  formatDelayLabel,
  formatTimeStr12h,
  generateSimulatedOptions,
  type Evaluated,
  type Mode,
} from '@snowball/engine';
import { RadialRing } from '../components/RadialRing';
import { useSnowball } from '../lib/store';
import { askCopilotApi, getSavedPlanApi, isBackendConfigured, notifyFamilyApi, planRescueApi } from '../lib/api';

function modeIcon(mode: Mode) {
  switch (mode) {
    case 'train':
      return TrainFront;
    case 'flight':
      return Plane;
    case 'hotel':
      return Hotel;
    case 'bus':
      return Bus;
    case 'cab':
      return Car;
    default:
      return Route;
  }
}

const COPILOT_CHIPS = [
  'Why not the flight?',
  'What if I leave 20 minutes later?',
  'Is this plan risky?',
];

export const RecoveryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    journey,
    disruption,
    options,
    hasJourney,
    plan,
    engineSource,
    setJourney,
    setDisruption,
    setOptions,
    setEngineSource,
    addUserOption,
    loadDemo,
  } = useSnowball();

  const [sharePlanId, setSharePlanId] = useState<string | null>(null);

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [expandedMathId, setExpandedMathId] = useState<string | null>(null);
  const [showAddAlt, setShowAddAlt] = useState(false);
  const [altMode, setAltMode] = useState<Mode>('cab');
  const [altLabel, setAltLabel] = useState('');
  const [altFare, setAltFare] = useState('');
  const [altArrives, setAltArrives] = useState('');

  const [copilotText, setCopilotText] = useState<string>('');
  const [copilotSource, setCopilotSource] = useState<'bedrock' | 'template'>('template');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [shareMsg, setShareMsg] = useState('');

  const effectiveOptions = useMemo(
    () => (options.length > 0 ? options : generateSimulatedOptions(journey, disruption, 2026)),
    [options, journey, disruption],
  );

  useEffect(() => {
    if (plan) {
      setCopilotText(plan.explanation);
      setCopilotSource('template');
    }
  }, [plan]);

  // Load shared plan if ?planId= is present in URL
  const queryPlanId = searchParams.get('planId');
  useEffect(() => {
    if (!queryPlanId || !isBackendConfigured()) return;
    let active = true;
    void getSavedPlanApi(queryPlanId).then((saved) => {
      if (!active || !saved) return;
      setJourney(saved.journey);
      setDisruption(saved.disruption);
      if (Array.isArray(saved.options)) setOptions(saved.options);
      setSharePlanId(queryPlanId);
      setEngineSource('aws');
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryPlanId]);

  // Sync with AWS Lambda /plan when backend URL is configured
  useEffect(() => {
    if (!hasJourney || !isBackendConfigured()) return;
    let active = true;
    void planRescueApi(journey, disruption, effectiveOptions).then((res) => {
      if (!active) return;
      setEngineSource(res.source);
      if (res.planId) setSharePlanId(res.planId);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasJourney, journey, disruption, effectiveOptions.length]);

  if (!hasJourney || !plan) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-16">
        <div className="glass-card p-10 text-center space-y-4">
          <Route className="w-10 h-10 text-mint mx-auto opacity-85" />
          <h1 className="font-display font-bold text-3xl">Nothing to recover yet</h1>
          <p className="text-sm text-snowDim max-w-md mx-auto">
            Build your itinerary on Plan or load the demo journey to rank feasible replacements.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/plan" className="btn-primary px-6 py-2.5 text-sm">
              Plan a journey
            </Link>
            <button type="button" onClick={loadDemo} className="btn-ghost px-6 py-2.5 text-sm">
              Load demo journey
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currency = journey.budget.currency || 'INR';
  const delayMin = disruption.delayMin ?? 0;
  const delayHoursLabel =
    delayMin <= 0 ? '0h' : delayMin % 60 === 0 ? `+${delayMin / 60}h` : `+${Math.round(delayMin)}m`;

  const trainLeg = journey.legs.find((l) => l.mode !== 'hotel');
  const nextLeg = journey.legs.filter((l) => l.mode !== 'hotel')[1];
  const hotelLeg = journey.legs.find((l) => l.mode === 'hotel');
  const primaryMoment = plan.activeMoment ?? journey.moments[0];

  const handleAskCopilot = async (q: string) => {
    if (!q.trim()) return;
    setCopilotLoading(true);
    const res = await askCopilotApi(journey, disruption, plan, q, effectiveOptions);
    setCopilotText(res.answer);
    setCopilotSource(res.source);
    setCopilotLoading(false);
    setCopilotQuestion('');
  };

  const handleAddAlternative = (e: React.FormEvent) => {
    e.preventDefault();
    const fareNum = Number(altFare);
    if (!altArrives || isNaN(fareNum) || fareNum < 0) return;
    addUserOption({
      mode: altMode,
      label: altLabel.trim() || `My ${altMode}`,
      fare: fareNum,
      arrives: altArrives,
    });
    setAltLabel('');
    setAltFare('');
    setAltArrives('');
    setShowAddAlt(false);
  };

  const handleNotifyFamily = async () => {
    const rec = plan.recommended;
    const shareLink = sharePlanId
      ? `${window.location.origin}/#/recovery?planId=${encodeURIComponent(sharePlanId)}`
      : '';
    const baseSummary = rec
      ? `Snowball update (simulated data): ${rec.label} arrives ${formatTimeStr12h(rec.arrives)} (${formatCurrency(rec.fare, currency)}). Event deadline ${formatTimeStr12h(primaryMoment?.deadline)} protected.`
      : `Snowball update (simulated data): Trip disrupted by ${formatDelayLabel(delayMin)}. No route fits current constraints yet.`;
    const summary = shareLink ? `${baseSummary} View plan: ${shareLink}` : baseSummary;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Snowball recovery update', text: summary });
        setShareMsg('Shared!');
        return;
      } catch {
        // user cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(summary);
      setShareMsg('Copied summary to clipboard');
    } catch {
      const snsRes = await notifyFamilyApi('', summary);
      setShareMsg(snsRes.message);
    }
    window.setTimeout(() => setShareMsg(''), 2800);
  };

  const renderMath = (opt: Evaluated) => {
    const deadlineLabel = formatTimeStr12h(primaryMoment?.deadline);
    const transferMin = primaryMoment?.transferMin ?? 0;
    const fareOk = opt.fare <= journey.budget.limit;
    const timeOk = opt.bufferMin >= 0;
    return (
      <div className="mt-2.5 rounded-xl bg-[#070E28]/80 border border-white/10 p-3 text-[11px] space-y-1 text-snowDim font-mono">
        <div>
          Time: {formatTimeStr12h(opt.arrives)} + {transferMin}m transfer ={' '}
          {formatTimeStr12h(opt.arrivalAtMoment)} {timeOk ? '≤' : '>'} {deadlineLabel}{' '}
          <span className={timeOk ? 'text-mint' : 'text-coral'}>
            ({timeOk ? `${opt.bufferMin}m spare` : `${opt.lateByMin}m late`})
          </span>
        </div>
        <div>
          Budget: {formatCurrency(opt.fare, currency)} {fareOk ? '≤' : '>'}{' '}
          {formatCurrency(journey.budget.limit, currency)}{' '}
          <span className={fareOk ? 'text-mint' : 'text-coral'}>
            ({fareOk ? 'within limit' : `over by ${formatCurrency(opt.overBy ?? 0, currency)}`})
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN: Your Journey + Extra Travel Budget Ring */}
        <div className="lg:col-span-3 flex flex-col gap-5">
          <div className="glass-card p-6 flex-1 space-y-5">
            <div>
              <span className="eyebrow">Your journey</span>
              <h1 className="font-display font-bold text-2xl mt-1">Your journey</h1>
              <p className="text-xs text-snowDim mt-0.5">Deadline and budget applied</p>
            </div>

            <div className="relative pl-10 space-y-5">
              <div
                className="absolute left-[15px] top-4 bottom-4 w-[2px]"
                style={{
                  background: 'linear-gradient(180deg, #FF6B7C 0%, #F6B95B 62%, #5EEAD4 100%)',
                }}
                aria-hidden="true"
              />

              {/* Source leg */}
              <div className="relative flex items-center justify-between gap-2">
                <span className="absolute -left-10 w-8 h-8 rounded-full bg-coral/20 border border-coral/60 flex items-center justify-center shadow-[0_0_12px_rgba(255,107,124,0.45)]">
                  <TrainFront className="w-4 h-4 text-[#FFADB6]" />
                </span>
                <div>
                  <div className="font-display font-semibold text-sm">
                    {trainLeg ? `${trainLeg.mode[0].toUpperCase() + trainLeg.mode.slice(1)} arrives` : 'Leg 1 arrives'}
                  </div>
                  <div className="text-[11px] text-snowDim">
                    {delayMin > 0 ? `On time → ${formatDelayLabel(delayMin)}` : 'On time'}
                  </div>
                </div>
                {delayMin > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-coral/20 border border-coral/40 text-[#FFADB6] shrink-0">
                    {delayHoursLabel}
                  </span>
                )}
              </div>

              {/* Connecting leg */}
              {nextLeg && (
                <div className="relative flex items-center justify-between gap-2">
                  <span className="absolute -left-10 w-8 h-8 rounded-full bg-coral/20 border border-coral/60 flex items-center justify-center">
                    <Plane className="w-4 h-4 text-[#FFADB6]" />
                  </span>
                  <div>
                    <div className="font-display font-semibold text-sm">
                      Connecting {nextLeg.mode}
                    </div>
                    <div className="text-[11px] text-snowDim">
                      {plan.ripple.brokenLegIds.includes(nextLeg.id)
                        ? 'Leaves before you arrive'
                        : 'Still reachable'}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 border ${
                      plan.ripple.brokenLegIds.includes(nextLeg.id)
                        ? 'bg-coral/20 border-coral/40 text-[#FFADB6]'
                        : 'bg-mint/15 border-mint/40 text-mint'
                    }`}
                  >
                    {plan.ripple.brokenLegIds.includes(nextLeg.id) ? 'Missed' : 'OK'}
                  </span>
                </div>
              )}

              {/* Hotel leg */}
              {hotelLeg && (
                <div className="relative flex items-center justify-between gap-2">
                  <span className="absolute -left-10 w-8 h-8 rounded-full bg-amber/20 border border-amber/60 flex items-center justify-center">
                    <Hotel className="w-4 h-4 text-[#FCD48B]" />
                  </span>
                  <div>
                    <div className="font-display font-semibold text-sm">Hotel check-in</div>
                    <div className="text-[11px] text-snowDim">Optional · can wait</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber/20 border border-amber/40 text-[#FCD48B] shrink-0">
                    {plan.ripple.affectedLegIds.includes(hotelLeg.id) ? 'Deferred' : 'On time'}
                  </span>
                </div>
              )}

              {/* Moment Lock deadline */}
              {primaryMoment && (
                <div className="relative flex items-center justify-between gap-2">
                  <span className="absolute -left-10 w-8 h-8 rounded-full bg-auroraTeal/25 border border-mint/70 flex items-center justify-center shadow-[0_0_14px_rgba(94,234,212,0.45)]">
                    <MapPin className="w-4 h-4 text-mint" />
                  </span>
                  <div>
                    <div className="font-display font-semibold text-sm flex items-center gap-1">
                      {primaryMoment.name || 'Your event'}
                      {primaryMoment.locked && <Lock className="w-3 h-3 text-mint" />}
                    </div>
                    <div className="text-[11px] text-snowDim">Hard deadline</div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 border ${
                      plan.recommended
                        ? 'bg-auroraTeal/22 border-mint/45 text-mint'
                        : 'bg-coral/20 border-coral/40 text-[#FFADB6]'
                    }`}
                  >
                    {plan.recommended ? 'Saved' : 'At risk'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Budget Ring Card */}
          <div className="glass-card p-6 flex items-center gap-4">
            <RadialRing
              value={plan.budgetUsed}
              max={Math.max(1, journey.budget.limit)}
              size={112}
              strokeWidth={10}
              color="#5EEAD4"
              glow="rgba(94,234,212,0.45)"
            >
              <span className="font-display font-bold text-sm text-snowText leading-tight">
                {formatCurrency(plan.budgetSpare, currency)}
              </span>
              <span className="text-[10px] text-snowDim">to spare</span>
            </RadialRing>
            <div>
              <span className="eyebrow text-[10px]">Extra travel budget</span>
              <div className="font-display font-bold text-xl mt-1">
                {formatCurrency(plan.budgetUsed, currency)}
              </div>
              <div className="text-xs text-snowDim">
                of {formatCurrency(journey.budget.limit, currency)} used
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Ripple Map + Fog Simulator + Recovery Copilot */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          {/* Ripple Map Card */}
          <div className="glass-card p-6 flex-1 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="eyebrow">Ripple map</span>
                <h2 className="font-display font-bold text-2xl mt-1">
                  {plan.ripple.impactCount > 0
                    ? `One delay, ${plan.ripple.impactCount} consequence${plan.ripple.impactCount === 1 ? '' : 's'}`
                    : 'All connections on track'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium">
                <span className="px-2.5 py-0.5 rounded-full bg-coral/18 border border-coral/40 text-[#FFADB6]">
                  Broken
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber/18 border border-amber/40 text-[#FCD48B]">
                  Affected
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-auroraTeal/20 border border-mint/45 text-mint">
                  Rescued
                </span>
              </div>
            </div>

            {/* Mobile stacked ripple flow (< sm) — zero horizontal overflow */}
            <div className="sm:hidden space-y-2.5">
              <div className="rounded-2xl border border-coral/55 bg-[#1C142B]/85 px-4 py-3">
                <div className="text-xs font-display font-semibold text-snowText">
                  {trainLeg ? `${trainLeg.mode[0].toUpperCase() + trainLeg.mode.slice(1)} · Leg 1` : 'Leg 1'}
                </div>
                <div className="text-[11px] text-[#FFADB6]">
                  {delayMin > 0 ? `Delayed ${formatDelayLabel(delayMin).replace(' late', '')}` : 'On time'}
                </div>
              </div>
              {nextLeg && (
                <div className="rounded-2xl border border-coral/45 bg-[#1C142B]/85 px-4 py-3">
                  <div className="text-xs font-display font-semibold text-snowText">
                    {nextLeg.mode[0].toUpperCase() + nextLeg.mode.slice(1)} · Leg 2
                  </div>
                  <div className="text-[11px] text-[#FFADB6]">
                    {plan.ripple.brokenLegIds.includes(nextLeg.id) ? 'Missed' : 'Clear'}
                  </div>
                </div>
              )}
              {hotelLeg && (
                <div className="rounded-2xl border border-amber/50 bg-[#1F1C2A]/85 px-4 py-3">
                  <div className="text-xs font-display font-semibold text-snowText">Your stay</div>
                  <div className="text-[11px] text-[#FCD48B]">
                    {plan.ripple.affectedLegIds.includes(hotelLeg.id) ? 'Check-in deferred' : 'Optional'}
                  </div>
                </div>
              )}
              <div className="rounded-2xl border border-mint/60 bg-[#0A252E]/88 px-4 py-3">
                <div className="text-xs font-display font-semibold text-snowText">
                  {plan.recommended ? `Alt route · ${plan.recommended.label}` : 'No match'}
                </div>
                <div className="text-[11px] text-mint">
                  {plan.recommended ? 'Best feasible route' : 'Needs adjustment'}
                </div>
              </div>
              <div className="rounded-2xl border border-mint/65 bg-gradient-to-br from-[#0B2E38] to-[#1A2A55] px-4 py-3">
                <div className="text-[10px] font-semibold tracking-[0.12em] uppercase text-mint flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" /> Deadline
                </div>
                <div className="text-sm font-display font-bold text-snowText mt-0.5">
                  {primaryMoment?.name || 'Your event'}
                </div>
              </div>
            </div>

            {/* Desktop interactive SVG flow diagram */}
            <div className="hidden sm:flex flex-1 items-center relative py-2">
              <svg viewBox="0 0 640 240" className="w-full h-auto" role="img" aria-label="Ripple dependency diagram">
                {/* Connecting dashed paths */}
                <path
                  d="M150 120 C 195 120, 200 48, 250 48"
                  fill="none"
                  stroke="#FF6B7C"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  opacity="0.85"
                />
                <path
                  d="M150 120 L 250 120"
                  fill="none"
                  stroke="#F6B95B"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  opacity="0.85"
                />
                <path
                  d="M150 120 C 195 120, 200 192, 250 192"
                  fill="none"
                  stroke="#5EEAD4"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />

                {/* Outgoing paths to Deadline */}
                <path
                  d="M398 48 C 445 48, 445 120, 488 120"
                  fill="none"
                  stroke="#FF6B7C"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  opacity="0.65"
                />
                <path
                  d="M398 120 L 488 120"
                  fill="none"
                  stroke="#F6B95B"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  opacity="0.65"
                />
                <path
                  d="M398 192 C 445 192, 445 120, 488 120"
                  fill="none"
                  stroke="#5EEAD4"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />

                {/* Node: Leg 1 */}
                <foreignObject x="10" y="88" width="140" height="64">
                  <div className="h-full rounded-2xl border border-coral/55 bg-[#1C142B]/85 px-3 py-2 flex flex-col justify-center shadow-[0_0_20px_rgba(255,107,124,0.2)]">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {trainLeg ? `${trainLeg.mode[0].toUpperCase() + trainLeg.mode.slice(1)} · Leg 1` : 'Leg 1'}
                    </div>
                    <div className="text-[11px] text-[#FFADB6]">
                      {delayMin > 0 ? `Delayed ${formatDelayLabel(delayMin).replace(' late', '')}` : 'On time'}
                    </div>
                  </div>
                </foreignObject>

                {/* Node: Leg 2 (Missed) */}
                <foreignObject x="250" y="16" width="148" height="64">
                  <div className="h-full rounded-2xl border border-coral/45 bg-[#1C142B]/85 px-3 py-2 flex flex-col justify-center">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {nextLeg ? `${nextLeg.mode[0].toUpperCase() + nextLeg.mode.slice(1)} · Leg 2` : 'Connection'}
                    </div>
                    <div className="text-[11px] text-[#FFADB6]">
                      {nextLeg && plan.ripple.brokenLegIds.includes(nextLeg.id) ? 'Missed' : 'Clear'}
                    </div>
                  </div>
                </foreignObject>

                {/* Node: Stay */}
                <foreignObject x="250" y="88" width="148" height="64">
                  <div className="h-full rounded-2xl border border-amber/50 bg-[#1F1C2A]/85 px-3 py-2 flex flex-col justify-center">
                    <div className="text-xs font-display font-semibold text-snowText">Your stay</div>
                    <div className="text-[11px] text-[#FCD48B]">
                      {hotelLeg && plan.ripple.affectedLegIds.includes(hotelLeg.id)
                        ? 'Check-in deferred'
                        : 'Optional'}
                    </div>
                  </div>
                </foreignObject>

                {/* Node: Alt route */}
                <foreignObject x="250" y="160" width="148" height="64">
                  <div className="h-full rounded-2xl border border-mint/60 bg-[#0A252E]/88 px-3 py-2 flex flex-col justify-center shadow-[0_0_22px_rgba(94,234,212,0.22)]">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {plan.recommended ? 'Alt route' : 'No match'}
                    </div>
                    <div className="text-[11px] text-mint truncate">
                      {plan.recommended ? 'Best feasible route' : 'Needs adjustment'}
                    </div>
                  </div>
                </foreignObject>

                {/* Node: Moment Lock Deadline */}
                <foreignObject x="488" y="82" width="144" height="76">
                  <div className="h-full rounded-2xl border border-mint/65 bg-gradient-to-br from-[#0B2E38] to-[#1A2A55] px-3.5 py-2 flex flex-col justify-center shadow-[0_0_24px_rgba(94,234,212,0.24)]">
                    <div className="text-[10px] font-semibold tracking-[0.12em] uppercase text-mint flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> Deadline
                    </div>
                    <div className="text-sm font-display font-bold text-snowText truncate mt-0.5">
                      {primaryMoment?.name || 'Your event'}
                    </div>
                  </div>
                </foreignObject>
              </svg>
            </div>

            {plan.sacrificedMoments.length > 0 && (
              <div className="rounded-xl bg-amber/12 border border-amber/35 px-3.5 py-2 text-xs text-[#FCD48B] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Moment Lock protected <strong>{primaryMoment?.name}</strong> first;{' '}
                  {plan.sacrificedMoments.map((m) => `${m.name} (+${m.lateByMin}m late)`).join(', ')}{' '}
                  is sacrificed.
                </span>
              </div>
            )}
          </div>

          {/* Bottom center 2-up: Fog Simulator + Recovery Copilot */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-5 glass-card p-5 space-y-3">
              <span className="eyebrow">Fog simulator</span>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-bold text-3xl text-snowText">
                  {delayHoursLabel}
                </span>
                <span className="text-xs text-snowDim">train delay</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={30}
                value={delayMin}
                aria-label="Replay fog delay"
                onChange={(e) =>
                  setDisruption({ ...disruption, cancelled: false, delayMin: Number(e.target.value) })
                }
                className="snow-slider w-full"
              />
              <div className="flex justify-between text-[11px] text-snowMute">
                <span>0h</span>
                <span>2h</span>
                <span>4h</span>
                <span>6h</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-0.5">
                <span className="text-snowDim">Slide to replay</span>
                <Link to="/radar?tab=whatif" className="text-mint hover:underline">
                  Open What-If Lab →
                </Link>
              </div>
            </div>

            {/* Recovery Copilot ("Why this plan") */}
            <div className="sm:col-span-7 glass-card p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-ice">
                  <Sparkles className="w-3.5 h-3.5 text-peri" />
                  <span className="eyebrow text-ice">Why this plan</span>
                </div>
                <p
                  className="text-xs text-snowText/90 leading-relaxed min-h-[54px]"
                  aria-live="polite"
                >
                  {copilotLoading ? 'Checking verified plan details…' : copilotText}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {COPILOT_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void handleAskCopilot(chip)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-medium border border-white/12 bg-white/6 hover:bg-mint/15 hover:border-mint/40 text-snowDim hover:text-snowText transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAskCopilot(copilotQuestion);
                  }}
                >
                  <input
                    type="text"
                    className="glass-input flex-1 px-2.5 py-1 text-[11px] min-w-0"
                    placeholder="Ask about this plan…"
                    value={copilotQuestion}
                    onChange={(e) => setCopilotQuestion(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="w-7 h-7 rounded-full bg-mint/20 border border-mint/45 text-mint flex items-center justify-center shrink-0 hover:bg-mint/30"
                    aria-label="Ask Recovery Copilot"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>
                <div className="text-[10px] text-snowMute">
                  {copilotSource === 'bedrock'
                    ? 'Explained by Bedrock · numbers checked by the recovery engine'
                    : 'Checked by the recovery engine (Bedrock template fallback)'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Ranked Recovery Options + Changes to make */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Recovery options · ranked</span>
            <button
              type="button"
              onClick={() => setShowAddAlt((v) => !v)}
              className="text-[11px] text-mint hover:underline inline-flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" /> Add alt
            </button>
          </div>

          {showAddAlt && (
            <form onSubmit={handleAddAlternative} className="glass-card p-4 space-y-2.5 text-xs">
              <div className="font-display font-semibold text-sm">Add your own alternative</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="glass-input px-2 py-1.5"
                  value={altMode}
                  onChange={(e) => setAltMode(e.target.value as Mode)}
                >
                  <option value="cab" className="bg-night">Cab</option>
                  <option value="train" className="bg-night">Train</option>
                  <option value="bus" className="bg-night">Bus</option>
                  <option value="flight" className="bg-night">Flight</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="Fare"
                  className="glass-input px-2 py-1.5"
                  value={altFare}
                  onChange={(e) => setAltFare(e.target.value)}
                  required
                />
              </div>
              <input
                type="text"
                placeholder="Label (e.g. Shared cab)"
                className="glass-input w-full px-2 py-1.5"
                value={altLabel}
                onChange={(e) => setAltLabel(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label="Alternative arrival time"
                  className="glass-input flex-1 px-2 py-1.5"
                  value={altArrives}
                  onChange={(e) => setAltArrives(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary px-4 py-1.5 text-xs">
                  Add
                </button>
              </div>
            </form>
          )}

          {!plan.recommended && plan.closestMiss && (
            <div className="glass-card glass-glow-coral p-4 space-y-2 text-xs">
              <div className="font-display font-semibold text-sm text-[#FFADB6]">
                No route fits both constraints
              </div>
              <p className="text-snowDim leading-relaxed">
                Closest miss: <strong>{plan.closestMiss.option.label}</strong>.
                {plan.closestMiss.raiseBudgetBy
                  ? ` Raise budget by ${formatCurrency(plan.closestMiss.raiseBudgetBy, currency)}`
                  : ''}
                {plan.closestMiss.raiseBudgetBy && plan.closestMiss.moveDeadlineByMin ? ' or ' : ''}
                {plan.closestMiss.moveDeadlineByMin
                  ? ` move deadline by ${plan.closestMiss.moveDeadlineByMin} min.`
                  : '.'}
              </p>
            </div>
          )}

          {plan.evaluated.map((opt) => {
            const Icon = modeIcon(opt.mode);
            const isRec = plan.recommended?.id === opt.id;
            const expanded = expandedMathId === opt.id;

            return (
              <div
                key={opt.id}
                className={`glass-card p-5 space-y-2.5 ${isRec ? 'glass-glow-mint' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  {isRec ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-mint to-peri text-[#06122B]">
                      Recommended
                    </span>
                  ) : (
                    <div className="flex items-center gap-2 font-display font-semibold text-sm">
                      <Icon className="w-4 h-4 text-ice" />
                      <span>{opt.label}</span>
                    </div>
                  )}
                  <span className="font-display font-bold text-base text-snowText">
                    {formatCurrency(opt.fare, currency)}
                  </span>
                </div>

                {isRec && (
                  <div className="flex items-center gap-2 font-display font-bold text-base">
                    <Icon className="w-4 h-4 text-mint" />
                    <span>{opt.label}</span>
                  </div>
                )}

                <div className="text-xs text-snowDim">
                  Arrive {formatTimeStr12h(opt.arrives)} → Event {formatTimeStr12h(opt.arrivalAtMoment)}
                </div>

                {isRec ? (
                  <>
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                      <span className="px-2.5 py-0.5 rounded-full bg-auroraTeal/22 border border-mint/45 text-mint">
                        Within budget
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber/20 border border-amber/40 text-[#FCD48B]">
                        {opt.bufferMin === 0 ? 'Tight · no spare buffer' : `${opt.bufferMin} min buffer`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: opt.bufferMin === 0 ? '100%' : `${Math.min(100, 55 + opt.bufferMin)}%`,
                          background: 'linear-gradient(90deg, #5EEAD4 0%, #F6B95B 100%)',
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {opt.overBy && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-coral/20 border border-coral/40 text-[#FFADB6]">
                        Over budget by {formatCurrency(opt.overBy, currency)}
                      </span>
                    )}
                    {opt.lateByMin && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-coral/20 border border-coral/40 text-[#FFADB6]">
                        Too late by {opt.lateByMin} minutes
                      </span>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-snowDim leading-relaxed">{opt.tradeOff}</p>

                <button
                  type="button"
                  onClick={() => setExpandedMathId(expanded ? null : opt.id)}
                  className="text-[11px] text-ice/80 hover:text-mint inline-flex items-center gap-1"
                >
                  {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  Show the maths
                </button>
                {expanded && renderMath(opt)}
              </div>
            );
          })}

          {/* Changes to make checklist */}
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base">Changes to make</h3>
              <button
                type="button"
                onClick={() => void handleNotifyFamily()}
                className="btn-primary px-3.5 py-1.5 text-[11px] inline-flex items-center gap-1"
              >
                <Share2 className="w-3 h-3" /> Notify family
              </button>
            </div>
            {shareMsg && <p className="text-[11px] text-mint">{shareMsg}</p>}
            <ul className="space-y-2.5">
              {plan.changesToMake.map((item) => {
                const done = Boolean(checkedIds[item.id]);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="flex items-center gap-2.5 text-left text-xs w-full group"
                    >
                      <span
                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-mint border-mint text-[#06122B]'
                            : 'border-mint/55 bg-transparent group-hover:bg-mint/10'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" />}
                      </span>
                      <span className={done ? 'line-through text-snowMute' : 'text-snowText'}>
                        {item.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Footer service attribution strip matching PDF p4 */}
      <div className="glass-card !rounded-full px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-snowDim">
          Simulated transport data · Never books or cancels for you
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {['Amplify', 'API Gateway', 'Lambda', 'DynamoDB', 'Bedrock', 'Textract', 'S3'].map(
            (svc) => (
              <span
                key={svc}
                className="px-2.5 py-0.5 rounded-full bg-white/7 border border-white/12 text-[11px] text-snowText/90"
              >
                {svc}
              </span>
            ),
          )}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] border ${
              engineSource === 'aws'
                ? 'bg-auroraTeal/20 border-mint/45 text-mint'
                : 'bg-amber/12 border-amber/35 text-[#FCD48B]'
            }`}
          >
            {engineSource === 'aws' ? 'Engine: AWS Lambda' : 'Engine: local fallback'}
          </span>
        </div>
      </div>
    </div>
  );
};
