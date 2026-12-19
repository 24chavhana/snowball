import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  hasDelayAlert: boolean;
  onLoadDemo: () => void;
  showLoadDemoBtn?: boolean;
}

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Plan', to: '/plan' },
  { label: 'Radar', to: '/radar' },
  { label: 'Recovery', to: '/recovery' },
  { label: 'Results', to: '/results' },
];

export const Navbar: React.FC<NavbarProps> = ({ hasDelayAlert, onLoadDemo, showLoadDemoBtn }) => {
  const [open, setOpen] = React.useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  const handleDemo = () => {
    onLoadDemo();
    setOpen(false);
    if (isHome) {
      navigate('/radar');
    } else if (location.pathname === '/plan') {
      navigate('/plan');
    }
  };

  return (
    <header className="sticky top-3 z-40 px-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary"
        className="mx-auto max-w-[1340px] glass-card !rounded-full px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3"
      >
        {/* Logo + Wordmark */}
        <NavLink
          to="/"
          className="flex items-center gap-2.5 shrink-0 focus:outline-none rounded-full pr-1"
          aria-label="Snowball home"
        >
          <img
            src="/brand/logo.svg"
            alt="Snowball"
            className="w-8 h-8 drop-shadow-[0_0_10px_rgba(94,234,212,0.55)]"
          />
          <span className="font-display font-bold text-lg tracking-tight text-snowText">
            Snowball
          </span>
        </NavLink>

        {/* Center links (desktop) */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-mint to-peri text-[#06122B] font-semibold shadow-[0_4px_18px_rgba(94,234,212,0.28)]'
                    : 'text-snowDim hover:text-snowText hover:bg-white/5'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* Right status pills & actions */}
        <div className="flex items-center gap-2 shrink-0">
          {hasDelayAlert && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-coral/40 bg-coral/15 text-[#FFC4CB]"
              role="status"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-coral animate-pulse" />
              Fog alert
            </span>
          )}

          {showLoadDemoBtn && !isHome && (
            <button
              type="button"
              onClick={handleDemo}
              className="hidden lg:inline-flex btn-primary px-4 py-1.5 text-xs font-semibold"
            >
              Load demo journey
            </button>
          )}

          <span
            className="inline-flex items-center px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium border border-amber/40 bg-amber/12 text-[#FBD58D] whitespace-nowrap"
            title="All schedules, fares, and disruptions are simulated for demonstration"
          >
            Simulated data
          </span>

          {isHome ? (
            <button
              type="button"
              onClick={handleDemo}
              className="hidden sm:inline-flex btn-primary px-4 py-1.5 text-xs sm:text-sm font-semibold"
            >
              Try the demo
            </button>
          ) : (
            <div
              className="w-8 h-8 rounded-full border border-white/20 bg-white/10 flex items-center justify-center text-xs font-semibold text-snowText"
              title="Local traveller profile (no sign-in required)"
              aria-label="Local profile A"
            >
              A
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden w-8 h-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-snowText"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {open && (
        <div
          className="md:hidden mt-2 mx-auto max-w-[1340px] rounded-[24px] p-3 flex flex-col gap-1.5 border border-white/15 shadow-glass"
          style={{
            background: 'rgba(8, 15, 42, 0.96)',
            backdropFilter: 'blur(20px)',
          }}
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `px-4 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-mint to-peri !text-[#06122B] font-semibold'
                    : '!text-[#F2F5FF] hover:bg-white/10'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={handleDemo}
            className="mt-1 btn-primary py-2.5 text-sm font-semibold w-full !text-[#06122B]"
          >
            {isHome ? 'Try the demo' : 'Load demo journey'}
          </button>
        </div>
      )}
    </header>
  );
};
