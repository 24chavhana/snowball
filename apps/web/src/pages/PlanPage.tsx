import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrainFront,
  Plane,
  Hotel,
  Bus,
  Car,
  Route,
  MapPin,
  Lock,
  Unlock,
  Plus,
  Trash2,
  GripVertical,
  Upload,
  ArrowRight,
  AlertCircle,
  Check,
  Sparkles,
} from 'lucide-react';
import {
  buildGraph,
  formatCurrency,
  formatTimeStr12h,
  parseTicketText,
  parseTimeToMin,
  type Leg,
  type Mode,
  type Moment,
  type TicketCandidateLeg,
} from '@snowball/engine';
import { RadialRing } from '../components/RadialRing';
import { useSnowball } from '../lib/store';
import {
  isBackendConfigured,
  parseUploadedTicket,
  requestTicketUploadUrl,
} from '../lib/api';

const CURRENCIES = [
  { code: 'INR', label: 'INR ₹' },
  { code: 'USD', label: 'USD $' },
  { code: 'EUR', label: 'EUR €' },
  { code: 'GBP', label: 'GBP £' },
];

const SAMPLE_TICKET_LINES = [
  'IRCTC SHATABDI EXPRESS 12004',
  'From: Lucknow',
  'To: Delhi',
  'Date: 2026-12-20',
  'Departs: 06:10',
  'Arrives: 10:30',
  'PNR: 4829103847',
];

function legIcon(mode: Mode) {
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

function confDotColor(conf: number): string {
  if (conf >= 0.85) return 'bg-mint shadow-[0_0_8px_rgba(94,234,212,0.8)]';
  if (conf >= 0.65) return 'bg-amber shadow-[0_0_8px_rgba(246,185,91,0.75)]';
  return 'bg-coral shadow-[0_0_8px_rgba(255,107,124,0.75)]';
}

export const PlanPage: React.FC = () => {
  const navigate = useNavigate();
  const { journey, setJourney, setDisruption, loadDemo } = useSnowball();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [ticketState, setTicketState] = useState<'idle' | 'reading' | 'review' | 'error'>('idle');
  const [ticketError, setTicketError] = useState<string>('');
  const [ticketSourceNote, setTicketSourceNote] = useState<string>('');
  const [candidates, setCandidates] = useState<TicketCandidateLeg[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const graph = useMemo(() => buildGraph(journey), [journey]);

  const updateLeg = (id: string, patch: Partial<Leg>) => {
    setJourney({
      ...journey,
      legs: journey.legs.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });
  };

  const addExtraLeg = (mode: Mode) => {
    const newLeg: Leg = {
      id: `l-${Date.now()}`,
      mode,
      from: '',
      to: '',
      departs: '',
      arrives: '',
      bufferMin: 30,
    };
    const hotelIdx = journey.legs.findIndex((l) => l.mode === 'hotel');
    const nextLegs = [...journey.legs];
    if (hotelIdx >= 0) {
      nextLegs.splice(hotelIdx, 0, newLeg);
    } else {
      nextLegs.push(newLeg);
    }
    setJourney({ ...journey, legs: nextLegs });
  };

  const removeLeg = (id: string) => {
    if (journey.legs.length <= 1) return;
    setJourney({ ...journey, legs: journey.legs.filter((l) => l.id !== id) });
  };

  const reorderLegs = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const next = [...journey.legs];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setJourney({ ...journey, legs: next });
  };

  const updateMoment = (id: string, patch: Partial<Moment>) => {
    setJourney({
      ...journey,
      moments: journey.moments.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  };

  const addMoment = () => {
    if (journey.moments.length >= 3) return;
    setJourney({
      ...journey,
      moments: [
        ...journey.moments,
        {
          id: `m-${Date.now()}`,
          name: '',
          deadline: '',
          transferMin: 20,
          priority: journey.moments.length === 1 ? 'important' : 'flexible',
          locked: false,
        },
      ],
    });
  };

  const removeMoment = (id: string) => {
    if (journey.moments.length <= 1) return;
    setJourney({ ...journey, moments: journey.moments.filter((m) => m.id !== id) });
  };

  // Validation rules
  const validationHints = useMemo(() => {
    const hints: string[] = [];
    const transportLegs = journey.legs.filter((l) => l.mode !== 'hotel');
    const hasArrival = transportLegs.some((l) => Boolean(l.arrives?.trim()));
    if (!hasArrival) hints.push('Enter an arrival time on at least one leg.');

    for (const l of transportLegs) {
      const dep = parseTimeToMin(l.departs);
      const arr = parseTimeToMin(l.arrives);
      if (dep !== null && arr !== null && arr <= dep) {
        hints.push(`${l.mode[0].toUpperCase() + l.mode.slice(1)} arrival must be after departure.`);
      }
      if (l.bufferMin !== undefined && l.bufferMin < 0) {
        hints.push('Transfer buffer cannot be negative.');
      }
    }

    const primaryMoment = journey.moments[0];
    if (!primaryMoment?.deadline?.trim()) {
      hints.push('Set your event deadline ("Be there by").');
    } else {
      const deadlineMin = parseTimeToMin(primaryMoment.deadline);
      const lastArr = transportLegs
        .map((l) => parseTimeToMin(l.arrives))
        .filter((x): x is number => x !== null)
        .at(-1);
      if (deadlineMin !== null && lastArr !== undefined && deadlineMin <= lastArr) {
        hints.push('Event deadline should be after your planned arrival.');
      }
    }

    if (!journey.budget.limit || journey.budget.limit <= 0) {
      hints.push('Set an extra travel budget limit.');
    }

    return hints;
  }, [journey]);

  const isReady = validationHints.length === 0;

  // Ticket Import handler
  const handleFileSelected = async (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setTicketError('Upload a JPG, PNG, or PDF ticket (max 5 MB).');
      setTicketState('error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setTicketError('File is larger than 5 MB. Please upload a smaller ticket.');
      setTicketState('error');
      return;
    }

    setTicketError('');
    setTicketState('reading');

    if (!isBackendConfigured()) {
      setTicketState('error');
      setTicketError(
        'AWS Textract backend is not connected in local mode. Use "Try sample ticket" below or enter your booking manually.',
      );
      return;
    }

    try {
      const { uploadUrl, s3Key } = await requestTicketUploadUrl(file.name, file.type, file.size);
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error('Upload failed');
      const { candidates: found } = await parseUploadedTicket(s3Key);
      if (found.length === 0) {
        setTicketState('error');
        setTicketError("Couldn't read that ticket, please type it in.");
        return;
      }
      setCandidates(found);
      setTicketSourceNote('Extracted via Amazon Textract · S3 object auto-deleted');
      setTicketState('review');
    } catch {
      setTicketState('error');
      setTicketError("Couldn't read that ticket, please type it in.");
    }
  };

  const handleSampleTicket = () => {
    setTicketError('');
    setTicketState('reading');
    window.setTimeout(() => {
      const found = parseTicketText(SAMPLE_TICKET_LINES);
      setCandidates(found);
      setTicketSourceNote('Simulated OCR from bundled sample ticket (no personal data)');
      setTicketState('review');
    }, 650);
  };

  const updateCandidateField = (
    idx: number,
    key: 'from' | 'to' | 'departs' | 'arrives',
    value: string,
  ) => {
    setCandidates((prev) =>
      prev.map((c, i) =>
        i === idx
          ? { ...c, [key]: { value, confidence: c[key]?.confidence ?? 0.9 } }
          : c,
      ),
    );
  };

  const applyCandidates = () => {
    const first = candidates[0];
    if (!first) return;
    const matchIdx = journey.legs.findIndex((l) => l.mode === first.mode);
    if (matchIdx >= 0) {
      const leg = journey.legs[matchIdx];
      updateLeg(leg.id, {
        from: first.from?.value || leg.from,
        to: first.to?.value || leg.to,
        departs: first.departs?.value || leg.departs,
        arrives: first.arrives?.value || leg.arrives,
      });
    } else {
      addExtraLeg(first.mode);
    }
    setTicketState('idle');
    setCandidates([]);
  };

  const handleSimulate = () => {
    if (!isReady) return;
    const firstTransport = journey.legs.find((l) => l.mode !== 'hotel');
    if (firstTransport) {
      setDisruption({ legId: firstTransport.id, delayMin: 240 });
    }
    navigate('/radar');
  };

  const handleDemoClick = () => {
    loadDemo();
  };

  return (
    <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 pt-6 pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Title + Legs (Train, Flight, Hotel, + Add another leg) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="mb-2">
            <span className="eyebrow">Step 1 of 3</span>
            <h1 className="font-display font-bold text-3xl sm:text-[38px] leading-[1.08] mt-1.5">
              Tell us what must not be missed
            </h1>
            <p className="text-sm text-snowDim mt-2 leading-relaxed">
              Add your bookings once. We connect them, so one delay can be traced to every leg.
            </p>
          </div>

          {journey.legs.map((leg, idx) => {
            const Icon = legIcon(leg.mode);
            const isHotel = leg.mode === 'hotel';
            const isTrain = leg.mode === 'train';
            const isFlight = leg.mode === 'flight';
            const routeBadge =
              leg.from?.trim() && leg.to?.trim()
                ? `${leg.from.trim()} → ${leg.to.trim()}`
                : 'Add route';

            return (
              <div
                key={leg.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) reorderLegs(dragIdx, idx);
                  setDragIdx(null);
                }}
                className="glass-card p-5 space-y-3.5 transition-transform duration-150"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-snowMute cursor-grab active:cursor-grabbing"
                      title="Drag to reorder leg"
                      aria-hidden="true"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <Icon
                      className={`w-4 h-4 ${
                        isTrain ? 'text-mint' : isHotel ? 'text-amber' : 'text-peri'
                      }`}
                    />
                    <span className="font-display font-semibold text-base capitalize">
                      {leg.mode}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isTrain && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-amber/40 bg-amber/15 text-[#FCD48B]">
                        Fog-prone leg
                      </span>
                    )}
                    {isFlight && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-white/15 bg-white/8 text-ice">
                        {routeBadge}
                      </span>
                    )}
                    {isHotel && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-amber/40 bg-amber/15 text-[#FCD48B]">
                        Optional
                      </span>
                    )}
                    {!isTrain && !isFlight && !isHotel && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-white/15 bg-white/8 text-snowDim">
                        {routeBadge}
                      </span>
                    )}
                    {journey.legs.length > 1 && idx > 2 && (
                      <button
                        type="button"
                        onClick={() => removeLeg(leg.id)}
                        className="text-snowMute hover:text-coral transition-colors"
                        aria-label={`Remove ${leg.mode} leg`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isHotel ? (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-[11px] text-snowDim block mb-1">City</span>
                      <input
                        type="text"
                        className="glass-input w-full px-3 py-2 text-sm"
                        placeholder="City"
                        value={leg.city ?? ''}
                        onChange={(e) => updateLeg(leg.id, { city: e.target.value })}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-snowDim block mb-1">Check-in</span>
                      <input
                        type="time"
                        className="glass-input w-full px-3 py-2 text-sm"
                        value={leg.checkIn ?? ''}
                        onChange={(e) => updateLeg(leg.id, { checkIn: e.target.value })}
                      />
                    </label>
                  </div>
                ) : isTrain ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] text-snowDim block mb-1">From</span>
                      <input
                        type="text"
                        className="glass-input w-full px-3 py-2 text-sm"
                        placeholder="Origin"
                        value={leg.from ?? ''}
                        onChange={(e) => updateLeg(leg.id, { from: e.target.value })}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-snowDim block mb-1">To</span>
                      <input
                        type="text"
                        className="glass-input w-full px-3 py-2 text-sm"
                        placeholder="Destination"
                        value={leg.to ?? ''}
                        onChange={(e) => updateLeg(leg.id, { to: e.target.value })}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-snowDim block mb-1">Arrives</span>
                      <input
                        type="time"
                        className="glass-input w-full px-2.5 py-2 text-sm"
                        value={leg.arrives ?? ''}
                        onChange={(e) => updateLeg(leg.id, { arrives: e.target.value })}
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="text-[11px] text-snowDim block mb-1">From</span>
                        <input
                          type="text"
                          className="glass-input w-full px-3 py-2 text-sm"
                          placeholder="Origin"
                          value={leg.from ?? ''}
                          onChange={(e) => updateLeg(leg.id, { from: e.target.value })}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-snowDim block mb-1">To</span>
                        <input
                          type="text"
                          className="glass-input w-full px-3 py-2 text-sm"
                          placeholder="Destination"
                          value={leg.to ?? ''}
                          onChange={(e) => updateLeg(leg.id, { to: e.target.value })}
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <label className="block">
                        <span className="text-[11px] text-snowDim block mb-1">Departs</span>
                        <input
                          type="time"
                          className="glass-input w-full px-2.5 py-2 text-sm"
                          value={leg.departs ?? ''}
                          onChange={(e) => updateLeg(leg.id, { departs: e.target.value })}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-snowDim block mb-1">Arrives</span>
                        <input
                          type="time"
                          className="glass-input w-full px-2.5 py-2 text-sm"
                          value={leg.arrives ?? ''}
                          onChange={(e) => updateLeg(leg.id, { arrives: e.target.value })}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-snowDim block mb-1">Transfer buffer</span>
                        <input
                          type="number"
                          min={0}
                          className="glass-input w-full px-2.5 py-2 text-sm"
                          placeholder="Minutes"
                          value={leg.bufferMin ?? ''}
                          onChange={(e) =>
                            updateLeg(leg.id, {
                              bufferMin: e.target.value === '' ? undefined : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* NEW Journey DNA: Add another leg */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addExtraLeg('bus')}
              className="btn-ghost px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-mint" />
              Add another leg (Bus)
            </button>
            <button
              type="button"
              onClick={() => addExtraLeg('cab')}
              className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1"
            >
              <Car className="w-3.5 h-3.5 text-peri" /> Cab
            </button>
            <button
              type="button"
              onClick={() => addExtraLeg('other')}
              className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1"
            >
              <Route className="w-3.5 h-3.5 text-snowDim" /> Other
            </button>
          </div>
        </div>

        {/* CENTER COLUMN: Moment Lock + Budget Ring + Smart Ticket Import */}
        <div className="lg:col-span-4 space-y-5">
          {/* Moment Lock Card */}
          <div className="glass-card glass-glow-mint p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-mint">
                <MapPin className="w-4 h-4" />
                <span className="eyebrow text-mint">The moment that matters</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-auroraTeal/20 border border-mint/40 text-mint">
                Moment Lock
              </span>
            </div>

            {journey.moments.map((moment, idx) => (
              <div
                key={moment.id}
                className={idx > 0 ? 'pt-4 border-t border-white/10 space-y-3' : 'space-y-3'}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-xl">
                      {idx === 0 ? 'Your must-reach event' : `Moment ${idx + 1}`}
                    </h2>
                    <p className="text-xs text-snowDim mt-0.5">
                      {idx === 0
                        ? 'Hard deadline. Everything else bends around it.'
                        : 'Ranked behind locked higher-priority moments.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateMoment(moment.id, { locked: !moment.locked })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 border transition-colors ${
                        moment.locked
                          ? 'bg-mint/20 border-mint/50 text-mint'
                          : 'bg-white/5 border-white/15 text-snowDim'
                      }`}
                      aria-pressed={moment.locked}
                    >
                      {moment.locked ? (
                        <>
                          <Lock className="w-3 h-3" /> Locked
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3 h-3" /> Unlocked
                        </>
                      )}
                    </button>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => removeMoment(moment.id)}
                        className="text-snowMute hover:text-coral p-1"
                        aria-label="Remove moment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <label className="block">
                  <span className="text-[11px] text-snowDim block mb-1">Event name</span>
                  <input
                    type="text"
                    className="glass-input w-full px-3 py-2 text-sm"
                    placeholder="e.g. Reunion, wedding, interview"
                    value={moment.name}
                    onChange={(e) => updateMoment(moment.id, { name: e.target.value })}
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[11px] text-snowDim block mb-1">Be there by</span>
                    <input
                      type="time"
                      className="glass-input w-full px-3 py-2 text-sm"
                      value={moment.deadline}
                      onChange={(e) => updateMoment(moment.id, { deadline: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-snowDim block mb-1">Transfer to venue</span>
                    <input
                      type="number"
                      min={0}
                      className="glass-input w-full px-3 py-2 text-sm"
                      placeholder="Minutes"
                      value={moment.transferMin}
                      onChange={(e) =>
                        updateMoment(moment.id, { transferMin: Math.max(0, Number(e.target.value)) })
                      }
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Moment priority">
                    {(['must', 'important', 'flexible'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => updateMoment(moment.id, { priority: p })}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium capitalize transition-colors border ${
                          moment.priority === p
                            ? p === 'must'
                              ? 'bg-auroraTeal/25 border-mint/55 text-mint'
                              : p === 'important'
                              ? 'bg-amber/20 border-amber/50 text-[#FCD48B]'
                              : 'bg-peri/20 border-peri/45 text-ice'
                            : 'bg-white/5 border-white/10 text-snowDim hover:text-snowText'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  {idx === 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-auroraTeal/18 text-mint border border-mint/30">
                      Mandatory commitment
                    </span>
                  )}
                </div>
              </div>
            ))}

            {journey.moments.length < 3 && (
              <button
                type="button"
                onClick={addMoment}
                className="btn-ghost w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-mint" />
                Add another moment ({journey.moments.length}/3)
              </button>
            )}
          </div>

          {/* Budget Ring Card */}
          <div className="glass-card p-6 flex flex-col sm:flex-row items-center gap-5">
            <RadialRing
              value={journey.budget.limit > 0 ? 100 : 100}
              max={100}
              size={112}
              strokeWidth={9}
              color="#9DA8FF"
              glow="rgba(157, 168, 255, 0.55)"
            >
              <span className="font-display font-bold text-sm text-snowText">
                {journey.budget.limit > 0
                  ? formatCurrency(journey.budget.limit, journey.budget.currency)
                  : 'Budget'}
              </span>
            </RadialRing>
            <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
              <span className="eyebrow">Extra travel budget</span>
              <h2 className="font-display font-bold text-xl leading-tight">Set your limit</h2>
              <p className="text-xs text-snowDim leading-relaxed">
                The most you can spend on replacements. Routes above it are filtered out.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <select
                  aria-label="Currency"
                  className="glass-input px-2.5 py-1.5 text-xs font-medium"
                  value={journey.budget.currency}
                  onChange={(e) =>
                    setJourney({
                      ...journey,
                      budget: { ...journey.budget, currency: e.target.value },
                    })
                  }
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-night text-snowText">
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  step={50}
                  aria-label="Extra travel budget limit"
                  className="glass-input flex-1 px-3 py-1.5 text-sm min-w-0"
                  placeholder="Amount"
                  value={journey.budget.limit > 0 ? journey.budget.limit : ''}
                  onChange={(e) =>
                    setJourney({
                      ...journey,
                      budget: {
                        ...journey.budget,
                        limit: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                      },
                    })
                  }
                />
              </div>
            </div>
          </div>

          {/* Smart Ticket Import drop zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileSelected(file);
            }}
            className="glass-card border-dashed border-white/25 p-5 space-y-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileSelected(f);
              }}
            />

            {ticketState === 'idle' && (
              <div className="text-center space-y-2.5">
                <Upload className="w-6 h-6 text-ice mx-auto opacity-85" />
                <div className="font-display font-semibold text-base">
                  Drop a ticket to fill this in
                </div>
                <p className="text-xs text-snowDim leading-relaxed">
                  Optional. JPG, PNG, or PDF (max 5 MB, 5 pages). Auto-deleted after parsing.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-ghost px-3.5 py-1.5 text-xs font-medium"
                  >
                    Choose file
                  </button>
                  <button
                    type="button"
                    onClick={handleSampleTicket}
                    className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-mint/40 bg-mint/12 text-mint hover:bg-mint/20 transition-colors inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Try sample ticket
                  </button>
                </div>
              </div>
            )}

            {ticketState === 'reading' && (
              <div className="space-y-2.5 py-2" aria-live="polite">
                <div className="text-xs text-mint font-medium text-center">
                  Reading ticket details…
                </div>
                <div className="h-3 rounded-full shimmer-bar" />
                <div className="h-3 rounded-full shimmer-bar w-4/5 mx-auto" />
              </div>
            )}

            {ticketState === 'error' && (
              <div className="space-y-2.5 text-center" role="alert">
                <p className="text-xs text-[#FFADB6]">{ticketError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleSampleTicket}
                    className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-mint/40 bg-mint/12 text-mint"
                  >
                    Try sample ticket
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketState('idle')}
                    className="btn-ghost px-3.5 py-1.5 text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {ticketState === 'review' && candidates.length > 0 && (
              <div className="space-y-3" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-semibold text-sm text-snowText">
                    Review what we found
                  </span>
                  <span className="text-[10px] text-mint uppercase tracking-wider">
                    {candidates[0].mode}
                  </span>
                </div>
                <p className="text-[11px] text-snowDim">{ticketSourceNote}</p>

                {candidates.map((cand, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2 text-xs">
                    {(['from', 'to', 'departs', 'arrives'] as const).map((field) => {
                      const info = cand[field];
                      const conf = info?.confidence ?? 0.5;
                      return (
                        <label key={field} className="block">
                          <span className="flex items-center gap-1.5 text-[10px] text-snowDim uppercase mb-1">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${confDotColor(conf)}`}
                              title={`Confidence ${Math.round(conf * 100)}%`}
                            />
                            {field}
                          </span>
                          <input
                            type={field === 'from' || field === 'to' ? 'text' : 'time'}
                            className="glass-input w-full px-2.5 py-1.5 text-xs"
                            value={info?.value ?? ''}
                            onChange={(e) => updateCandidateField(idx, field, e.target.value)}
                          />
                        </label>
                      );
                    })}
                  </div>
                ))}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={applyCandidates}
                    className="btn-primary flex-1 py-2 text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Use these details
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketState('idle')}
                    className="btn-ghost px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Journey DNA Timeline + Ready card */}
        <div className="lg:col-span-4 space-y-5">
          <div className="glass-card p-6 space-y-5">
            <div>
              <span className="eyebrow">Your connected journey</span>
              <p className="text-xs text-snowDim mt-1">Every arrow is a timing dependency.</p>
            </div>

            <div className="relative pl-7 space-y-3.5">
              {/* vertical connecting line */}
              <div
                className="absolute left-[11px] top-5 bottom-5 w-[2px]"
                style={{
                  background:
                    'linear-gradient(180deg, #9DA8FF 0%, #5EEAD4 55%, #F6B95B 78%, #5EEAD4 100%)',
                  opacity: 0.7,
                }}
                aria-hidden="true"
              />

              {graph.nodes.map((node, i) => {
                const filled = Boolean(node.time?.trim()) || (node.kind === 'leg' && journey.legs[i]?.from?.trim());
                const edgeOut = graph.edges.find((e) => e.from === node.id);
                const dotClass = !filled
                  ? 'bg-snowMute/60 border-white/20'
                  : node.kind === 'moment'
                  ? 'bg-mint shadow-[0_0_12px_rgba(94,234,212,0.8)]'
                  : node.mode === 'hotel'
                  ? 'bg-amber shadow-[0_0_12px_rgba(246,185,91,0.75)]'
                  : 'bg-peri shadow-[0_0_12px_rgba(157,168,255,0.8)]';

                return (
                  <div
                    key={node.id}
                    className="relative"
                    title={edgeOut ? edgeOut.label : undefined}
                  >
                    <span
                      className={`absolute -left-[22px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white/30 ${dotClass}`}
                    />
                    <div
                      className={`rounded-2xl px-4 py-3 border transition-colors ${
                        node.kind === 'moment'
                          ? 'bg-gradient-to-r from-indigoDeep/60 to-auroraTeal/22 border-mint/45'
                          : 'bg-white/[0.045] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-semibold text-sm text-snowText truncate">
                          {node.label}
                        </span>
                        {node.time && (
                          <span className="text-[11px] font-medium text-mint shrink-0">
                            {formatTimeStr12h(node.time)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-snowDim mt-0.5 flex items-center gap-1.5">
                        {node.kind === 'moment' && node.locked && (
                          <Lock className="w-3 h-3 text-mint inline" />
                        )}
                        <span>
                          {node.kind === 'moment'
                            ? `${node.priority === 'must' ? 'Hard deadline' : node.priority}`
                            : node.mode === 'hotel'
                            ? 'Check-in · can be deferred'
                            : node.mode === 'train' && i === 0
                            ? 'Arrival time · leg 1'
                            : edgeOut && edgeOut.kind === 'connection'
                            ? edgeOut.label
                            : `Departure · buffer checked`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* READY card */}
          <div className="glass-card glass-glow-mint p-6 space-y-4">
            <div>
              <span className="eyebrow text-mint">Ready</span>
              <h2 className="font-display font-bold text-2xl mt-1">Now let the fog roll in</h2>
              <p className="text-xs text-snowDim mt-1">
                We will simulate a delay and show what breaks.
              </p>
            </div>

            {!isReady && validationHints.length > 0 && (
              <div className="rounded-2xl bg-amber/10 border border-amber/30 p-3 space-y-1">
                {validationHints.slice(0, 3).map((h) => (
                  <div key={h} className="flex items-start gap-2 text-[11px] text-[#FBD58D]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={!isReady}
              onClick={handleSimulate}
              className="btn-primary w-full py-3.5 text-sm sm:text-base inline-flex items-center justify-center gap-2"
            >
              Simulate fog delay <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDemoClick}
              className="btn-ghost w-full py-3 text-sm font-medium"
            >
              Or load the demo journey
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
