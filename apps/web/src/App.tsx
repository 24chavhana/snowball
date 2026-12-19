import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { WinterBackground, type BackgroundVariant } from './components/WinterBackground';
import { Navbar } from './components/Navbar';
import { SnowballProvider, useSnowball } from './lib/store';
import { HomePage } from './pages/HomePage';
import { PlanPage } from './pages/PlanPage';
import { RadarPage } from './pages/RadarPage';
import { RecoveryPage } from './pages/RecoveryPage';
import { ResultsPage } from './pages/ResultsPage';

function getVariant(pathname: string): BackgroundVariant {
  if (pathname.startsWith('/plan')) return 'plan';
  if (pathname.startsWith('/radar')) return 'radar';
  if (pathname.startsWith('/recovery')) return 'recovery';
  if (pathname.startsWith('/results')) return 'results';
  return 'home';
}

function AppShell() {
  const location = useLocation();
  const variant = getVariant(location.pathname);
  const { disruption, loadDemo } = useSnowball();
  const hasDelayAlert = Boolean(disruption.cancelled) || (disruption.delayMin ?? 0) > 0;

  return (
    <div className="relative min-h-screen flex flex-col isolate">
      <WinterBackground variant={variant} />
      <Navbar
        hasDelayAlert={hasDelayAlert && (variant === 'radar' || variant === 'recovery')}
        showLoadDemoBtn={variant === 'recovery'}
        onLoadDemo={loadDemo}
      />
      <main className="relative z-10 flex-1">
        <Routes>
          <Route path="/" element={<HomePage onLoadDemo={loadDemo} />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/radar" element={<RadarPage />} />
          <Route path="/recovery" element={<RecoveryPage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="*" element={<HomePage onLoadDemo={loadDemo} />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SnowballProvider>
        <HashRouter>
          <AppShell />
        </HashRouter>
      </SnowballProvider>
    </MotionConfig>
  );
}

export default App;
