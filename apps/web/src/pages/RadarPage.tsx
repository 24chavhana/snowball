import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Play, Pause, ArrowRight, FlaskConical, Radar, Save, Trash2, Cloud } from 'lucide-react';
import {
  buildGraph,
  formatCurrency,
  formatDuration,
  generateSimulatedOptions,
  rescue,
  sweep,
  traceRipple,
} from '@snowball/engine';
import { RadialRing } from '../components/RadialRing';
import { CountUp } from '../components/CountUp';
import { useSnowball } from '../lib/store';
import { runWhatIfApi } from '../lib/api';

function formatSliderBadge(min: number): string {
  if (min <= 0) return '0h';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (m === 0) return `+${h}h`;
  if (h === 0) return `+${m}m`;
  return `+${h}h ${m}m`;
}

export const RadarPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    journey,
    disruption,
    options,
    hasJourney,
    savedScenarios,
    setDisruption,
    saveScenario,
    removeScenario,
    loadDemo,
    setEngineSource,
  } = useSnowball();

  const [mode, setMode] = useState<'live' | 'whatif'>(
    searchParams.get('tab') === 'whatif' ? 'whatif' : 'live',
  );
  const [playing, setPlaying] = useState(false);

  const transportLegs = useMemo(
    () => journey.legs.filter((l) => l.mode !== 'hotel'),
    [journey.legs],
  );
  const [whatIfLegId, setWhatIfLegId] = useState<string>(disruption.legId || transportLegs[0]?.id || 'l1');
  const [whatIfDelay, setWhatIfDelay] = useState<number>(disruption.delayMin ?? 120);
  const [whatIfCancel, setWhatIfCancel] = useState<boolean>(false);
  const [awsSweepMsg, setAwsSweepMsg] = useState<string>('');
  const [awsBusy, setAwsBusy] = useState(false);

  useEffect(() => {
    if (transportLegs.length > 0 && !transportLegs.some((l) => l.id === whatIfLegId)) {
      setWhatIfLegId(transportLegs[0].id);
    }
  }, [transportLegs, whatIfLegId]);

  const delayMin = disruption.delayMin ?? 0;

  // Auto-play slider replay
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setDisruption({
        ...disruption,
        cancelled: false,
        delayMin: delayMin >= 360 ? 0 : delayMin + 30,
      });
    }, 650);
    return () => window.clearInterval(id);
  }, [playing, delayMin, disruption, setDisruption]);

  const effectiveOptions = useMemo(
    () => (options.length > 0 ? options : generateSimulatedOptions(journey, disruption, 2026)),
    [options, journey, disruption],
  );

  const ripple = useMemo(() => {
    if (!hasJourney) return null;
    return traceRipple(buildGraph(journey), disruption);
  }, [hasJourney, journey, disruption]);

  const sweepResult = useMemo(() => {
    if (!hasJourney) return null;
    return sweep(journey, whatIfLegId, effectiveOptions, 360, 30);
  }, [hasJourney, journey, whatIfLegId, effectiveOptions]);

  const whatIfPlan = useMemo(() => {
    if (!hasJourney) return null;
    return rescue(
      journey,
      { legId: whatIfLegId, delayMin: whatIfDelay, cancelled: whatIfCancel },
      effectiveOptions,
    );
  }, [hasJourney, journey, whatIfLegId, whatIfDelay, whatIfCancel, effectiveOptions]);

  if (!hasJourney || !ripple) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-16">
        <div className="glass-card p-10 text-center space-y-4">
          <Radar className="w-10 h-10 text-mint mx-auto opacity-85" />
          <h1 className="font-display font-bold text-3xl">Nothing to trace yet</h1>
          <p className="text-sm text-snowDim max-w-md mx-auto">
            Add your connected bookings on the Plan page, or load the simulated demo journey to see
            how fog ripples across every leg.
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

  const firstLeg = transportLegs[0];
  const secondLeg = transportLegs[1];
  const originLabel = firstLeg?.from?.trim() || 'Origin';
  const hubLabel = firstLeg?.to?.trim() || secondLeg?.from?.trim() || 'Transfer hub';
  const destLabel = secondLeg?.to?.trim() || journey.legs.find((l) => l.mode === 'hotel')?.city?.trim() || 'Destination';
  const momentName = journey.moments[0]?.name?.trim() || 'Your event';
  const hasBreak = ripple.brokenLegIds.length > 0 || ripple.atRiskMomentIds.length > 0;

  const handleSaveScenario = () => {
    if (!whatIfPlan) return;
    const legLabel = transportLegs.find((l) => l.id === whatIfLegId)?.mode ?? 'leg';
    const label = whatIfCancel
      ? `Cancel ${legLabel}`
      : `${legLabel} +${formatDuration(whatIfDelay)}`;
    saveScenario({
      scenario: {
        id: `${whatIfLegId}-${whatIfCancel ? 'cancel' : whatIfDelay}`,
        label,
        disruption: { legId: whatIfLegId, delayMin: whatIfDelay, cancelled: whatIfCancel },
      },
      consequencesCount: whatIfPlan.ripple.impactCount,
      bestRoute: whatIfPlan.recommended?.label ?? null,
      extraFare: whatIfPlan.recommended?.fare ?? null,
      bufferMin: whatIfPlan.recommended?.bufferMin ?? null,
      feasible: Boolean(whatIfPlan.recommended),
    });
  };

  const handleRunOnAws = async () => {
    setAwsBusy(true);
    setAwsSweepMsg('');
    const { source } = await runWhatIfApi(journey, whatIfLegId, effectiveOptions, []);
    setEngineSource(source);
    setAwsSweepMsg(
      source === 'aws'
        ? 'Verified via AWS Lambda /whatif'
        : 'Backend offline — verified via local deterministic engine',
    );
    setAwsBusy(false);
  };

  return (
    <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 pt-6 pb-16">
      {/* Mode toggle bar above grid */}
      <div className="flex justify-center mb-5">
        <div
          className="inline-flex items-center p-1 rounded-full glass-card-subtle border border-white/15"
          role="tablist"
          aria-label="Radar mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'live'}
            onClick={() => setMode('live')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-all ${
              mode === 'live'
                ? 'bg-gradient-to-r from-mint to-peri text-[#06122B] font-semibold'
                : 'text-snowDim hover:text-snowText'
            }`}
          >
            <Radar className="w-3.5 h-3.5" /> Live fog
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'whatif'}
            onClick={() => setMode('whatif')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-all ${
              mode === 'whatif'
                ? 'bg-gradient-to-r from-mint to-peri text-[#06122B] font-semibold'
                : 'text-snowDim hover:text-snowText'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" /> What-If Lab
          </button>
        </div>
      </div>

      {mode === 'live' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: Consequence cards */}
          <div className="lg:col-span-3 glass-card p-6 space-y-4">
            <div>
              <span className="eyebrow">Fog radar</span>
              <h1 className="font-display font-bold text-2xl mt-1">What the fog touches</h1>
              <p className="text-xs text-snowDim mt-1.5 leading-relaxed">
                A simulated delay on your transfer, traced through every connected booking.
              </p>
            </div>

            <div className="space-y-3" aria-live="polite">
              {ripple.consequences.length === 0 ? (
                <div className="rounded-2xl border border-mint/35 bg-auroraTeal/12 p-4 text-xs text-mint">
                  No active delay. Slide the timeline below to see how fog ripples through your plan.
                </div>
              ) : (
                ripple.consequences.map((c, idx) => {
                  const isAffected = c.kind === 'affected';
                  const pill =
                    c.kind === 'source'
                      ? 'Source'
                      : c.kind === 'broken'
                      ? 'Broken'
                      : c.kind === 'affected'
                      ? 'Affected'
                      : 'At risk';
                  return (
                    <div
                      key={`${c.kind}-${c.legId ?? c.momentId ?? idx}`}
                      className={`rounded-2xl p-4 border transition-colors ${
                        isAffected
                          ? 'bg-amber/10 border-amber/35'
                          : 'bg-coral/10 border-coral/35'
                      }`}
                    >
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          isAffected
                            ? 'bg-amber/22 text-[#FCD48B]'
                            : 'bg-coral/22 text-[#FFB1BA]'
                        }`}
                      >
                        {idx + 1} · {pill}
                      </span>
                      <div className="font-display font-semibold text-sm text-snowText mt-2">
                        {c.title}
                      </div>
                      <div className="text-xs text-snowDim mt-0.5 leading-relaxed">{c.detail}</div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* CENTER: Custom SVG Fog Map + Play Slider */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="relative flex-1 min-h-[380px] sm:min-h-[440px] flex items-center justify-center overflow-hidden rounded-[28px]">
              {/* Fog bloom centered at transfer hub */}
              <div
                className="pointer-events-none absolute w-80 h-60 rounded-full transition-opacity duration-500"
                style={{
                  right: '14%',
                  top: '14%',
                  background:
                    'radial-gradient(ellipse, rgba(225,240,255,0.42) 0%, rgba(180,210,255,0.12) 48%, transparent 72%)',
                  filter: 'blur(34px)',
                  opacity: Math.min(1, 0.25 + delayMin / 360),
                }}
                aria-hidden="true"
              />

              <svg
                viewBox="0 0 600 400"
                className="w-full h-full max-w-[600px]"
                role="img"
                aria-label={`Route map from ${originLabel} through ${hubLabel} to ${destLabel}`}
              >
                <defs>
                  <filter id="glowMint" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="glowCoral" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Faint drifting wind curves */}
                <path
                  d="M40 250 Q 220 220, 560 155"
                  fill="none"
                  stroke="rgba(207,232,255,0.16)"
                  strokeWidth="1.5"
                />
                <path
                  d="M70 305 Q 290 255, 570 205"
                  fill="none"
                  stroke="rgba(207,232,255,0.11)"
                  strokeWidth="1.2"
                />

                {/* Journey so far (mint curve from Origin to Transfer Hub) */}
                <path
                  d="M312 315 C 310 230, 326 160, 382 95"
                  fill="none"
                  stroke="#5EEAD4"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  filter="url(#glowMint)"
                />

                {/* Broken connection (dashed coral curve from Hub to Destination) */}
                <path
                  d="M382 95 L 188 182"
                  fill="none"
                  stroke={hasBreak ? '#FF6B7C' : '#9DA8FF'}
                  strokeWidth="3"
                  strokeDasharray={hasBreak ? '6 8' : 'none'}
                  strokeLinecap="round"
                  opacity="0.95"
                />

                {/* Pulsing coral ring at hub */}
                {hasBreak && (
                  <>
                    <circle
                      cx="382"
                      cy="95"
                      r="22"
                      fill="none"
                      stroke="#FF6B7C"
                      strokeWidth="1.5"
                      opacity="0.55"
                    />
                    <circle
                      cx="382"
                      cy="95"
                      r="34"
                      fill="none"
                      stroke="#FF6B7C"
                      strokeWidth="1"
                      opacity="0.3"
                    />
                  </>
                )}

                {/* Origin dot */}
                <circle cx="312" cy="315" r="10" fill="#12B8A6" stroke="#E8FFF9" strokeWidth="3" filter="url(#glowMint)" />
                {/* Transfer Hub dot */}
                <circle
                  cx="382"
                  cy="95"
                  r="10"
                  fill={hasBreak ? '#FF6B7C' : '#5EEAD4'}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  filter="url(#glowCoral)"
                />
                {/* Destination dot */}
                <circle cx="188" cy="182" r="10" fill="#7D8CFF" stroke="#FFFFFF" strokeWidth="3" />

                {/* Floating HTML-like SVG labels */}
                {/* Hub label */}
                <foreignObject x="408" y="42" width="175" height="62">
                  <div className="rounded-2xl border border-coral/40 bg-[#0A1333]/80 backdrop-blur-md px-3.5 py-2">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {hubLabel}
                    </div>
                    <div className="text-[11px] text-[#FFA0AA]">
                      {delayMin > 0 ? 'Fog · low visibility' : 'Clear visibility'}
                    </div>
                  </div>
                </foreignObject>

                {/* Destination label */}
                <foreignObject x="28" y="152" width="142" height="62">
                  <div className="rounded-2xl border border-white/15 bg-[#0A1333]/80 backdrop-blur-md px-3.5 py-2">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {destLabel}
                    </div>
                    <div className="text-[11px] text-snowDim truncate">{momentName}</div>
                  </div>
                </foreignObject>

                {/* Origin label */}
                <foreignObject x="336" y="286" width="136" height="60">
                  <div className="rounded-2xl border border-white/15 bg-[#0A1333]/80 backdrop-blur-md px-3.5 py-2">
                    <div className="text-xs font-display font-semibold text-snowText truncate">
                      {originLabel}
                    </div>
                    <div className="text-[11px] text-snowDim">Start</div>
                  </div>
                </foreignObject>
              </svg>
            </div>

            {/* Bottom Play + Delay Slider */}
            <div className="glass-card !rounded-full px-4 py-3 flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="w-10 h-10 rounded-full bg-gradient-to-br from-mint to-peri text-[#06122B] flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(94,234,212,0.35)]"
                aria-label={playing ? 'Pause delay replay' : 'Play delay replay'}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <input
                type="range"
                min={0}
                max={360}
                step={15}
                value={delayMin}
                aria-label="Simulated delay in minutes"
                onChange={(e) => {
                  setPlaying(false);
                  setDisruption({
                    ...disruption,
                    cancelled: false,
                    delayMin: Number(e.target.value),
                  });
                }}
                className="snow-slider flex-1"
              />

              <span className="font-display font-bold text-lg text-snowText min-w-[54px] text-right">
                {formatSliderBadge(delayMin)}
              </span>
            </div>
          </div>

          {/* RIGHT: Impact ring + Map Key */}
          <div className="lg:col-span-3 flex flex-col gap-5">
            <div className="glass-card p-6 flex-1 flex flex-col items-center justify-center text-center space-y-4">
              <span className="eyebrow">Impact</span>

              <RadialRing
                value={ripple.impactCount}
                max={4}
                size={146}
                strokeWidth={11}
                color={hasBreak ? '#FF6B7C' : '#5EEAD4'}
                glow={hasBreak ? 'rgba(255,107,124,0.55)' : 'rgba(94,234,212,0.5)'}
              >
                <CountUp
                  target={ripple.impactCount}
                  className="font-display font-bold text-4xl text-snowText leading-none"
                />
                <span className="text-xs text-snowDim mt-1">
                  consequence{ripple.impactCount === 1 ? '' : 's'}
                </span>
              </RadialRing>

              <div>
                <h2 className="font-display font-bold text-xl">
                  {hasBreak ? 'One delay, whole trip at risk' : 'Trip safe'}
                </h2>
                <p className="text-xs text-snowDim mt-1.5 leading-relaxed">
                  {hasBreak
                    ? 'Replacement routes will be checked against your budget and your deadline.'
                    : 'Your current delay fits inside your transfer buffer.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate('/recovery')}
                className="btn-primary w-full py-3 text-sm inline-flex items-center justify-center gap-2"
              >
                Recover my journey <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="glass-card p-5 space-y-3">
              <span className="eyebrow">Map key</span>
              <ul className="space-y-2.5 text-xs text-snowDim">
                <li className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-coral shadow-[0_0_10px_rgba(255,107,124,0.75)] shrink-0" />
                  <span>Fog delay source</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-6 border-t-2 border-dotted border-coral shrink-0" />
                  <span>Connection that breaks</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-6 h-1 rounded-full bg-mint shadow-[0_0_8px_rgba(94,234,212,0.7)] shrink-0" />
                  <span>Journey so far</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-5 h-3 rounded-full bg-ice/55 blur-[2px] shrink-0" />
                  <span>Simulated fog layer</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        /* WHAT-IF LAB MODE */
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* LEFT: Controls */}
            <div className="lg:col-span-4 glass-card p-6 space-y-4">
              <div>
                <span className="eyebrow text-mint">What-If Lab</span>
                <h1 className="font-display font-bold text-2xl mt-1">
                  Try a delay before you travel
                </h1>
                <p className="text-xs text-snowDim mt-1 leading-relaxed">
                  Test hypothetical disruptions without modifying your saved itinerary.
                </p>
              </div>

              <label className="block">
                <span className="text-[11px] text-snowDim block mb-1">Which leg to delay</span>
                <select
                  className="glass-input w-full px-3 py-2 text-sm capitalize"
                  value={whatIfLegId}
                  onChange={(e) => setWhatIfLegId(e.target.value)}
                >
                  {transportLegs.map((leg) => (
                    <option key={leg.id} value={leg.id} className="bg-night text-snowText">
                      {leg.mode} {leg.from && leg.to ? `(${leg.from} → ${leg.to})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-snowDim">Delay amount</span>
                  <span className="font-display font-semibold text-mint">
                    {whatIfCancel ? 'Cancelled' : formatDuration(whatIfDelay)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={30}
                  disabled={whatIfCancel}
                  value={whatIfDelay}
                  onChange={(e) => setWhatIfDelay(Number(e.target.value))}
                  className="snow-slider w-full"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[30, 60, 120, 240, 360].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setWhatIfCancel(false);
                        setWhatIfDelay(m);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                        !whatIfCancel && whatIfDelay === m
                          ? 'bg-mint/20 border-mint/50 text-mint'
                          : 'bg-white/5 border-white/10 text-snowDim hover:text-snowText'
                      }`}
                    >
                      {formatDuration(m)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={whatIfCancel}
                  onChange={(e) => setWhatIfCancel(e.target.checked)}
                  className="accent-coral w-4 h-4 rounded"
                />
                <span className="text-xs text-snowDim">Cancel this leg entirely</span>
              </label>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="btn-primary flex-1 py-2.5 text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Save scenario
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunOnAws()}
                  disabled={awsBusy}
                  className="btn-ghost px-3.5 py-2.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5 text-peri" />
                  {awsBusy ? 'Running…' : 'Run on AWS'}
                </button>
              </div>
              {awsSweepMsg && <p className="text-[11px] text-mint">{awsSweepMsg}</p>}
            </div>

            {/* CENTER: Delay sweep strip 0–6h */}
            <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between gap-4">
              <div>
                <span className="eyebrow">Delay sweep · 0h to 6h</span>
                <h2 className="font-display font-bold text-xl mt-1">
                  {sweepResult?.firstBreakMin !== null && sweepResult?.firstBreakMin !== undefined
                    ? `Plan breaks after ${formatDuration(sweepResult.firstBreakMin)} of delay on the ${
                        transportLegs.find((l) => l.id === whatIfLegId)?.mode ?? 'leg'
                      }`
                    : 'No breaking point found within 6 hours'}
                </h2>
                <p className="text-xs text-snowDim mt-1">
                  Each step simulates an extra 30 minutes of fog delay using the deterministic engine.
                </p>
              </div>

              <div className="grid grid-cols-13 gap-1.5" style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}>
                {sweepResult?.steps.map((s) => {
                  const color =
                    s.outcome === 'safe'
                      ? 'bg-mint/75 border-mint'
                      : s.outcome === 'affected'
                      ? 'bg-amber/75 border-amber'
                      : 'bg-coral/75 border-coral';
                  const active = !whatIfCancel && s.delayMin === whatIfDelay;
                  return (
                    <button
                      key={s.delayMin}
                      type="button"
                      onClick={() => {
                        setWhatIfCancel(false);
                        setWhatIfDelay(s.delayMin);
                      }}
                      title={`${formatDuration(s.delayMin)}: ${s.outcome} (${s.impactCount} consequences)`}
                      className={`h-16 rounded-lg border transition-transform ${color} ${
                        active ? 'ring-2 ring-white scale-105' : 'opacity-85 hover:opacity-100'
                      }`}
                      aria-label={`Delay ${formatDuration(s.delayMin)} is ${s.outcome}`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-snowDim">
                <span>0h</span>
                <span>2h</span>
                <span>4h</span>
                <span>6h</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-snowDim pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-mint" /> Safe
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber" /> Hotel affected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-coral" /> Connection breaks
                </span>
              </div>
            </div>

            {/* RIGHT: Safe margin */}
            <div className="lg:col-span-3 glass-card glass-glow-mint p-6 flex flex-col items-center justify-center text-center space-y-3">
              <span className="eyebrow text-mint">Safe margin</span>
              <div className="font-display font-bold text-4xl text-snowText">
                {formatDuration(sweepResult?.safeMarginMin ?? 0)}
              </div>
              <p className="text-xs text-snowDim leading-relaxed">
                Maximum delay this leg can absorb before a downstream connection or event breaks.
              </p>
              {whatIfPlan && (
                <div className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 text-xs space-y-1 text-left">
                  <div className="flex justify-between">
                    <span className="text-snowDim">Consequences</span>
                    <span className="font-semibold">{whatIfPlan.ripple.impactCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-snowDim">Best route</span>
                    <span className="font-semibold text-mint truncate max-w-[130px]">
                      {whatIfPlan.recommended?.label ?? 'None fits'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-snowDim">Extra fare</span>
                    <span className="font-semibold">
                      {whatIfPlan.recommended
                        ? formatCurrency(whatIfPlan.recommended.fare, journey.budget.currency)
                        : '—'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Saved scenarios comparison table */}
          {savedScenarios.length > 0 && (
            <div className="glass-card p-5 overflow-x-auto">
              <div className="flex items-center justify-between mb-3">
                <span className="eyebrow">Saved what-if scenarios ({savedScenarios.length}/5)</span>
              </div>
              <table className="w-full text-xs text-left min-w-[540px]">
                <thead className="text-snowDim border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Scenario</th>
                    <th className="py-2 pr-3 font-medium">Consequences</th>
                    <th className="py-2 pr-3 font-medium">Best route</th>
                    <th className="py-2 pr-3 font-medium">Extra fare</th>
                    <th className="py-2 pr-3 font-medium">Buffer</th>
                    <th className="py-2 text-right font-medium">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {savedScenarios.map((s) => (
                    <tr key={s.scenario.id}>
                      <td className="py-2.5 pr-3 font-medium text-snowText capitalize">
                        {s.scenario.label}
                      </td>
                      <td className="py-2.5 pr-3">{s.consequencesCount}</td>
                      <td className="py-2.5 pr-3 text-mint">{s.bestRoute ?? 'None fits'}</td>
                      <td className="py-2.5 pr-3">
                        {s.extraFare !== null
                          ? formatCurrency(s.extraFare, journey.budget.currency)
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {s.bufferMin !== null ? `${s.bufferMin} min` : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeScenario(s.scenario.id)}
                          className="text-snowMute hover:text-coral"
                          aria-label={`Remove ${s.scenario.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
