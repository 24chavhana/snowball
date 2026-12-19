import React from 'react';
import { Link } from 'react-router-dom';

export const ResultsPage: React.FC = () => (
  <div className="mx-auto max-w-[1340px] px-4 sm:px-6 lg:px-8 py-10">
    <div className="glass-card p-8 text-center">
      <span className="eyebrow">Evaluation</span>
      <h1 className="font-display text-3xl font-bold mt-2">Proof, not promises</h1>
      <p className="text-snowDim mt-2">Comparison & batch metrics arriving in Phases 4–5.</p>
      <Link to="/recovery" className="btn-ghost inline-flex px-5 py-2 mt-6 text-sm">
        Open Recovery
      </Link>
    </div>
  </div>
);
