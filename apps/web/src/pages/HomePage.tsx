import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  GitFork,
  Sparkles,
  Network,
  Activity,
  LifeBuoy,
  Lock,
  FlaskConical,
  ScanLine,
  MessageSquareCode,
  Play,
  X,
  ArrowRight,
  TrainFront,
  Plane,
  Hotel,
  CheckCircle2,
} from 'lucide-react';

interface HomePageProps {
  onLoadDemo: () => void;
}

const FEATURES = [
  {
    name: 'Journey DNA',
    icon: Network,
    tip: 'Links trains, flights, buses, cabs, hotels, and events into one timing graph.',
  },
  {
    name: 'Ripple Engine',
    icon: Activity,
    tip: 'Traces how one fog delay cascades to every later booking and commitment.',
  },
  {
    name: 'Rescue Mode',
    icon: LifeBuoy,
    tip: 'Finds and ranks feasible backup routes against your budget and deadline.',
  },
  {
    name: 'Moment Lock',
    icon: Lock,
    tip: 'Protects your highest-priority event first when plans collide.',
  },
  {
    name: 'What-If Lab',
    icon: FlaskConical,
    tip: 'Sweeps 0–6h delays before you travel to find your safe margin.',
  },
  {
    name: 'Smart Ticket Import',
    icon: ScanLine,
    tip: 'Reads booking screenshots or PDFs via Textract for quick review.',
  },
  {
    name: 'Recovery Copilot',
    icon: MessageSquareCode,
    tip: 'Explains the verified recovery plan and trade-offs with Amazon Bedrock.',
  },
];

const DEMO_WALKTHROUGH = [
  {
    step: '1 · Connected bookings',
    title: 'Your legs link into one plan',
    body: 'A fog-prone train, a connecting flight, an optional hotel check-in, and one locked event deadline.',
    badge: 'Journey DNA',
    route: '/plan',
  },
  {
    step: '2 · Fog delay traced',
    title: '+4h ripple hits the whole trip',
    body: 'The train slips by 4 hours, the flight is missed, the hotel is deferred, and the event deadline turns at risk.',
    badge: 'Ripple Engine',
    route: '/radar',
  },
  {
    step: '3 · Best route ranked',
    title: '1 feasible plan rescues the event',
    body: 'Three simulated replacements are checked. The alternative train fits budget and keeps the deadline.',
    badge: 'Rescue Mode',
    route: '/recovery',
  },
  {
    step: '4 · Measured proof',
    title: 'Compare against a basic delay alert',
    body: 'See the exact feasibility rate, extra fare, and deadline protection from a seeded batch test.',
    badge: 'Results',
    route: '/results',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onLoadDemo }) => {
  const navigate = useNavigate();
  const [demoModalOpen, setDemoModalOpen] = React.useState(false);
  const [demoStep, setDemoStep] = React.useState(0);

  React.useEffect(() => {
    if (!demoModalOpen) return;
    const id = window.setInterval(() => {
      setDemoStep((s) => (s + 1) % DEMO_WALKTHROUGH.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [demoModalOpen]);

  const openDemo = () => {
    onLoadDemo();
    setDemoStep(0);
    setDemoModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-14">
      {/* Main hero grid matching PDF p1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
        {/* Left hero copy */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center px-3.5 py-1 rounded-full glass-card-subtle text-xs font-medium text-snowDim border border-white/15">
            Frostebyte · Winter Hacks 2026
          </div>

          <h1 className="font-display font-bold text-4xl sm:text-5xl xl:text-[58px] leading-[1.04] tracking-tight text-snowText">
            When fog delays
            <br />
            one train, <span className="text-aurora">rescue</span>
            <br />
            <span className="text-aurora">the whole trip.</span>
          </h1>

          <p className="text-base sm:text-lg text-snowDim max-w-xl leading-relaxed">
            Snowball turns bookings and deadlines into one connected plan, spots every downstream
            break, and ranks the routes that still make it.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              to="/plan"
              className="btn-primary px-7 py-3 text-sm sm:text-base inline-flex items-center gap-2"
            >
              Plan a journey
            </Link>
            <button
              type="button"
              onClick={openDemo}
              className="btn-ghost px-7 py-3 text-sm sm:text-base inline-flex items-center gap-2"
            >
              <Play className="w-4 h-4 text-mint" />
              Watch the demo
            </button>
          </div>

          {/* Stats strip */}
          <div className="glass-card !rounded-[22px] px-5 sm:px-6 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 items-center max-w-[600px] mt-4">
            <div className="sm:border-r border-white/10 pr-2">
              <div className="font-display text-3xl font-bold text-snowText leading-none">4</div>
              <div className="text-[11px] text-snowDim mt-1.5 leading-snug">
                consequences traced
              </div>
            </div>
            <div className="sm:border-r border-white/10 pr-2">
              <div className="font-display text-3xl font-bold text-snowText leading-none">3</div>
              <div className="text-[11px] text-snowDim mt-1.5 leading-snug">
                routes checked
              </div>
            </div>
            <div className="sm:border-r border-white/10 pr-2">
              <div className="font-display text-3xl font-bold text-mint leading-none">1</div>
              <div className="text-[11px] text-snowDim mt-1.5 leading-snug">
                plan that fits
              </div>
            </div>
            <div>
              <div className="text-xs text-snowDim leading-snug">
                From a demo
                <br />
                journey
              </div>
            </div>
          </div>
        </div>

        {/* Right floating hero glass preview card (no city names!) */}
        <div className="lg:col-span-6 relative min-h-[380px] sm:min-h-[430px] flex items-center justify-center">
          {/* Decorative route line connecting to hero */}
          <svg
            viewBox="0 0 360 80"
            className="hidden xl:block absolute -top-10 -left-32 w-80 h-20 pointer-events-none opacity-80"
            aria-hidden="true"
          >
            <path
              d="M10 68 C 80 18, 175 64, 240 28 C 280 8, 315 24, 340 16"
              fill="none"
              stroke="url(#heroRoute)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="10" cy="68" r="5" fill="#0B1437" stroke="#5EEAD4" strokeWidth="2" />
            <circle cx="240" cy="28" r="5" fill="#0B1437" stroke="#12B8A6" strokeWidth="2" />
            <defs>
              <linearGradient id="heroRoute" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#5EEAD4" />
                <stop offset="100%" stopColor="#9DA8FF" />
              </linearGradient>
            </defs>
          </svg>

          {/* Subtle ambient radial glow behind card */}
          <div
            className="absolute inset-8 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(94,234,212,0.18) 0%, rgba(157,168,255,0.15) 45%, transparent 72%)',
              filter: 'blur(32px)',
            }}
            aria-hidden="true"
          />

          {/* Floating badge: TRAIN · LEG 1 */}
          <motion.div
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="hidden sm:block absolute top-2 left-2 xl:left-6 z-20 glass-card glass-glow-coral !rounded-[20px] px-4 py-3 -rotate-2 max-w-[205px]"
          >
            <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#FF99A5]">
              Train · Leg 1
            </div>
            <div className="font-display font-semibold text-sm text-snowText mt-0.5">
              Delayed by fog
            </div>
          </motion.div>

          {/* Floating badge: FLIGHT · LEG 2 */}
          <motion.div
            initial={{ y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="hidden sm:block absolute top-5 right-0 xl:right-2 z-20 glass-card glass-glow-coral !rounded-[20px] px-4 py-3 rotate-2 max-w-[180px]"
          >
            <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#FF99A5]">
              Flight · Leg 2
            </div>
            <div className="font-display font-semibold text-sm text-snowText mt-0.5">Missed</div>
          </motion.div>

          {/* Center LIVE RESCUE · SIMULATED glass card */}
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.55 }}
            className="relative z-10 w-full max-w-[440px] glass-card !rounded-[26px] p-6 sm:p-7 sm:rotate-[1.5deg] border-white/15"
            style={{
              background:
                'linear-gradient(150deg, rgba(164,195,255,0.16) 0%, rgba(16,28,68,0.68) 65%, rgba(18,184,166,0.16) 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="eyebrow text-[10px] text-ice/80">Live rescue · Simulated</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium border border-white/15 bg-white/8 text-snowDim">
                Sample preview
              </span>
            </div>

            <h2 className="font-display font-bold text-2xl text-snowText mt-2">Your journey</h2>

            <div className="mt-5 space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-snowDim">Train arrives late</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-coral/20 border border-coral/40 text-[#FFADB6]">
                  +4h
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-snowDim">Connecting flight</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-coral/20 border border-coral/40 text-[#FFADB6]">
                  Missed
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-snowDim">Hotel check-in</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber/20 border border-amber/40 text-[#FCD48B]">
                  Deferred
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-snowDim">Alternative route found</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-auroraTeal/22 border border-mint/45 text-mint">
                  Fits budget
                </span>
              </div>
            </div>

            <div className="mt-5 rounded-[18px] px-4 py-3.5 flex items-center justify-between border border-mint/45 bg-gradient-to-r from-auroraTeal/25 to-peri/20 shadow-[0_0_24px_rgba(94,234,212,0.18)]">
              <span className="font-display font-semibold text-base text-snowText">
                Event on time
              </span>
              <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-mint text-[#06122B]">
                Saved
              </span>
            </div>
          </motion.div>

          {/* Floating badge: YOUR STAY */}
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="hidden sm:block absolute bottom-2 left-2 xl:left-4 z-20 glass-card glass-glow-amber !rounded-[20px] px-4 py-3 -rotate-2 max-w-[215px]"
          >
            <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#FCD48B]">
              Your stay
            </div>
            <div className="font-display font-semibold text-sm text-snowText mt-0.5">
              Check-in deferred
            </div>
          </motion.div>

          {/* Floating badge: BEST FEASIBLE ROUTE */}
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="hidden sm:block absolute bottom-0 right-0 xl:right-3 z-20 glass-card glass-glow-mint !rounded-[20px] px-4 py-3 rotate-[1.5deg] max-w-[230px]"
          >
            <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-mint">
              Best feasible route
            </div>
            <div className="font-display font-semibold text-base text-snowText mt-0.5">
              New route found
            </div>
            <div className="text-xs text-snowDim">Within your budget</div>
          </motion.div>
        </div>
      </div>

      {/* Three pillar cards matching PDF p1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-12">
        <div className="glass-card p-6 hover:-translate-y-0.5 transition-transform duration-200 flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-peri/20 border border-peri/35 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-ice" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg text-snowText">Understand</h3>
            <p className="text-sm text-snowDim mt-1 leading-relaxed">
              Import or enter bookings, transfers and the events that matter.
            </p>
          </div>
        </div>

        <div className="glass-card p-6 hover:-translate-y-0.5 transition-transform duration-200 flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-auroraTeal/22 border border-mint/35 flex items-center justify-center shrink-0">
            <GitFork className="w-5 h-5 text-mint" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg text-snowText">Recover</h3>
            <p className="text-sm text-snowDim mt-1 leading-relaxed">
              Find replacements and filter out the impossible connections.
            </p>
          </div>
        </div>

        <div className="glass-card p-6 hover:-translate-y-0.5 transition-transform duration-200 flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-pinkSoft/20 border border-pinkSoft/35 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-pinkSoft" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg text-snowText">Explain</h3>
            <p className="text-sm text-snowDim mt-1 leading-relaxed">
              Show the revised itinerary and why it fits the budget and deadline.
            </p>
          </div>
        </div>
      </div>

      {/* NEW: slim row of 7 small feature chips */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <span
              key={f.name}
              title={f.tip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-card-subtle text-xs text-snowDim hover:text-snowText hover:border-mint/40 transition-colors cursor-default"
            >
              <Icon className="w-3.5 h-3.5 text-mint" />
              <span>{f.name}</span>
            </span>
          );
        })}
      </div>

      {/* Watch the demo auto-play modal */}
      <AnimatePresence>
        {demoModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030718]/75 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-modal-title"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="glass-card glass-glow-mint max-w-lg w-full p-6 sm:p-7 relative"
            >
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-snowDim hover:text-snowText"
                aria-label="Close demo preview"
              >
                <X className="w-4 h-4" />
              </button>

              <span className="eyebrow text-mint">Demo walkthrough · Simulated data</span>
              <h2 id="demo-modal-title" className="font-display font-bold text-2xl mt-1.5">
                How Snowball rescues a trip
              </h2>

              <div className="mt-5 grid grid-cols-4 gap-1.5">
                {DEMO_WALKTHROUGH.map((item, idx) => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setDemoStep(idx)}
                    className={`h-1.5 rounded-full transition-colors ${
                      idx === demoStep ? 'bg-gradient-to-r from-mint to-peri' : 'bg-white/15'
                    }`}
                    aria-label={`Jump to step ${idx + 1}`}
                  />
                ))}
              </div>

              <div className="mt-5 glass-card-subtle p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-snowDim font-medium">
                    {DEMO_WALKTHROUGH[demoStep].step}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-mint/15 border border-mint/40 text-mint">
                    {DEMO_WALKTHROUGH[demoStep].badge}
                  </span>
                </div>
                <h3 className="font-display font-semibold text-xl text-snowText mt-2">
                  {DEMO_WALKTHROUGH[demoStep].title}
                </h3>
                <p className="text-sm text-snowDim mt-1.5 leading-relaxed">
                  {DEMO_WALKTHROUGH[demoStep].body}
                </p>

                <div className="mt-4 flex items-center gap-3 text-xs text-snowDim">
                  <span className="inline-flex items-center gap-1">
                    <TrainFront className="w-3.5 h-3.5 text-coral" /> +4h
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Plane className="w-3.5 h-3.5 text-coral" /> Missed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Hotel className="w-3.5 h-3.5 text-amber" /> Deferred
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-mint" /> Event saved
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDemoModalOpen(false);
                    navigate('/radar');
                  }}
                  className="btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2"
                >
                  Open demo in Fog Radar
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDemoModalOpen(false);
                    navigate(DEMO_WALKTHROUGH[demoStep].route);
                  }}
                  className="btn-ghost px-4 py-2 text-xs"
                >
                  Go to {DEMO_WALKTHROUGH[demoStep].badge}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
