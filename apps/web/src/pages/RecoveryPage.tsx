import React from 'react';
import { Link } from 'react-router-dom';

export const RecoveryPage: React.FC = () => (
  <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 py-10">
    <div className="glass-card p-8 text-center">
      <span className="eyebrow">Recovery</span>
      <h1 className="font-display text-3xl font-bold mt-2">Recovery options · ranked</h1>
      <p className="text-snowDim mt-2">Rescue Mode & Recovery Copilot arriving in Phase 4.</p>
      <Link to="/radar" className="btn-ghost inline-flex px-5 py-2 mt-6 text-sm">
        Open Radar
      </Link>
    </div>
  </div>
);
