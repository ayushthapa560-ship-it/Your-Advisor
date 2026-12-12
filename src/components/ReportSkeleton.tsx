import React from 'react';

export const ReportSkeleton: React.FC = () => {
  return (
    <div
      aria-busy="true"
      aria-label="Generating Gemini ML strategy recommendations"
      className="space-y-6 animate-pulse"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="h-5 w-80 bg-slate-200 rounded" />
        <div className="h-4 w-full bg-slate-100 rounded" />
        <div className="h-4 w-5/6 bg-slate-100 rounded" />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="h-5 w-72 bg-slate-200 rounded" />
        <div className="space-y-3">
          <div className="h-14 w-full bg-slate-100 rounded-lg" />
          <div className="h-14 w-full bg-slate-100 rounded-lg" />
          <div className="h-14 w-full bg-slate-100 rounded-lg" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="h-5 w-96 bg-slate-200 rounded" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-16 bg-slate-100 rounded-lg" />
          <div className="h-16 bg-slate-100 rounded-lg" />
        </div>
        <div className="h-40 w-full bg-slate-100 rounded-lg" />
      </div>
    </div>
  );
};
