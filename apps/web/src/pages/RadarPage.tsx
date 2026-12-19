import React from 'react';
import { Link } from 'react-router-dom';

export const RadarPage: React.FC = () => (
  <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 py-10">
    <div className="glass-card p-8 text-center">
      <span className="eyebrow">Fog Radar</span>
      <h1 className="font-display text-3xl font-bold mt-2">What the fog touches</h1>
      <p className="text-snowDim mt-2">Ripple radar & What-If Lab arriving in Phase 4.</p>
      <Link to="/plan" className="btn-ghost inline-flex px-5 py-2 mt-6 text-sm">
        Plan a journey
      </Link>
    </div>
  </div>
);
