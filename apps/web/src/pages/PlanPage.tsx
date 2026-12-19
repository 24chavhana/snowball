import React from 'react';
import { Link } from 'react-router-dom';

export const PlanPage: React.FC = () => (
  <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 py-10">
    <div className="glass-card p-8 text-center">
      <span className="eyebrow">Step 1 of 3</span>
      <h1 className="font-display text-3xl font-bold mt-2">Tell us what must not be missed</h1>
      <p className="text-snowDim mt-2">Plan builder arriving in Phase 3.</p>
      <Link to="/" className="btn-ghost inline-flex px-5 py-2 mt-6 text-sm">
        Back home
      </Link>
    </div>
  </div>
);
