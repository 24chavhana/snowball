import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  cloneDemoJourney,
  generateSimulatedOptions,
  rescue,
  type Disruption,
  type Journey,
  type Option,
  type RescuePlan,
  type WhatIfOutcome,
} from '@snowball/engine';

const STORAGE_KEY = 'snowball:draft';

export interface SavedScenario extends WhatIfOutcome {
  savedAt: number;
}

export interface SnowballState {
  journey: Journey;
  disruption: Disruption;
  options: Option[];
  isDemoLoaded: boolean;
  hasJourney: boolean;
  engineSource: 'aws' | 'local';
  savedScenarios: SavedScenario[];
  plan: RescuePlan | null;
  setJourney: (j: Journey) => void;
  setDisruption: (d: Disruption) => void;
  setOptions: (opts: Option[]) => void;
  addUserOption: (opt: Omit<Option, 'id' | 'source'>) => void;
  removeOption: (id: string) => void;
  setEngineSource: (src: 'aws' | 'local') => void;
  saveScenario: (outcome: WhatIfOutcome) => void;
  removeScenario: (id: string) => void;
  loadDemo: () => void;
  resetDraft: () => void;
}

const EMPTY_JOURNEY: Journey = {
  legs: [
    { id: 'l1', mode: 'train', from: '', to: '', arrives: '' },
    { id: 'l2', mode: 'flight', from: '', to: '', departs: '', arrives: '', bufferMin: undefined },
    { id: 'l3', mode: 'hotel', city: '', checkIn: '', deferrable: true },
  ],
  moments: [
    {
      id: 'm1',
      name: '',
      deadline: '',
      transferMin: 30,
      priority: 'must',
      locked: true,
    },
  ],
  budget: { limit: 0, currency: 'INR' },
};

function checkHasJourney(journey: Journey): boolean {
  const hasAnyLeg = journey.legs.some((l) => {
    if (l.mode === 'hotel') return Boolean(l.city?.trim() || l.checkIn?.trim());
    return Boolean(l.from?.trim() || l.to?.trim() || l.arrives?.trim() || l.departs?.trim());
  });
  const hasMoment = journey.moments.some((m) => Boolean(m.deadline?.trim()));
  return hasAnyLeg && hasMoment;
}

const SnowballContext = createContext<SnowballState | null>(null);

export const SnowballProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [journey, setJourneyState] = useState<Journey>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.journey?.legs && parsed?.journey?.moments) {
          return parsed.journey;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return structuredClone(EMPTY_JOURNEY);
  });

  const [disruption, setDisruptionState] = useState<Disruption>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.disruption?.legId) return parsed.disruption;
      }
    } catch {
      // ignore
    }
    return { legId: 'l1', delayMin: 0 };
  });

  const [options, setOptionsState] = useState<Option[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.options)) return parsed.options;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [isDemoLoaded, setIsDemoLoaded] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Boolean(JSON.parse(raw)?.isDemoLoaded);
    } catch {
      // ignore
    }
    return false;
  });

  const [engineSource, setEngineSource] = useState<'aws' | 'local'>('local');
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ journey, disruption, options, isDemoLoaded }),
      );
    } catch {
      // storage full / disabled
    }
  }, [journey, disruption, options, isDemoLoaded]);

  const hasJourney = useMemo(() => checkHasJourney(journey), [journey]);

  const plan = useMemo<RescuePlan | null>(() => {
    if (!hasJourney) return null;
    const effectiveOpts =
      options.length > 0 ? options : generateSimulatedOptions(journey, disruption, 2026);
    return rescue(journey, disruption, effectiveOpts);
  }, [journey, disruption, options, hasJourney]);

  const setJourney = (j: Journey) => {
    setJourneyState(j);
    setIsDemoLoaded(false);
  };

  const setDisruption = (d: Disruption) => setDisruptionState(d);
  const setOptions = (opts: Option[]) => setOptionsState(opts);

  const addUserOption = (opt: Omit<Option, 'id' | 'source'>) => {
    const base =
      options.length > 0 ? options : generateSimulatedOptions(journey, disruption, 2026);
    const created: Option = {
      ...opt,
      id: `user-${Date.now()}`,
      source: 'user',
    };
    setOptionsState([...base, created]);
  };

  const removeOption = (id: string) => {
    setOptionsState((prev) => prev.filter((o) => o.id !== id));
  };

  const saveScenario = (outcome: WhatIfOutcome) => {
    setSavedScenarios((prev) => {
      const filtered = prev.filter((s) => s.scenario.id !== outcome.scenario.id);
      return [{ ...outcome, savedAt: Date.now() }, ...filtered].slice(0, 5);
    });
  };

  const removeScenario = (id: string) => {
    setSavedScenarios((prev) => prev.filter((s) => s.scenario.id !== id));
  };

  const loadDemo = () => {
    const demo = cloneDemoJourney();
    setJourneyState(demo.journey);
    setDisruptionState(demo.disruption);
    setOptionsState(demo.options);
    setIsDemoLoaded(true);
  };

  const resetDraft = () => {
    setJourneyState(structuredClone(EMPTY_JOURNEY));
    setDisruptionState({ legId: 'l1', delayMin: 0 });
    setOptionsState([]);
    setIsDemoLoaded(false);
    setSavedScenarios([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <SnowballContext.Provider
      value={{
        journey,
        disruption,
        options,
        isDemoLoaded,
        hasJourney,
        engineSource,
        savedScenarios,
        plan,
        setJourney,
        setDisruption,
        setOptions,
        addUserOption,
        removeOption,
        setEngineSource,
        saveScenario,
        removeScenario,
        loadDemo,
        resetDraft,
      }}
    >
      {children}
    </SnowballContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export function useSnowball(): SnowballState {
  const ctx = useContext(SnowballContext);
  if (!ctx) throw new Error('useSnowball must be used within SnowballProvider');
  return ctx;
}
