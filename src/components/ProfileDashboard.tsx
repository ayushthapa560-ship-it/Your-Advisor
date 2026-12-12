import React, { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import type { DatasetProfile, DatasetRow } from '../types/analytics';
import { filterColumns } from '../utils/profiler';

interface ProfileDashboardProps {
  profile: DatasetProfile;
  rawRows: DatasetRow[];
  isAnalyzing: boolean;
  onAnalyze: () => void;
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'All Columns' },
  { id: 'numeric', label: 'Numeric' },
  { id: 'categorical', label: 'Categorical & Bool' },
  { id: 'missing', label: 'Has Missing' },
] as const;

export const ProfileDashboard: React.FC<ProfileDashboardProps> = ({
  profile,
  rawRows,
  isAnalyzing,
  onAnalyze,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'schema' | 'preview'>('schema');

  const filteredColumns = useMemo(
    () => filterColumns(profile.columns, searchQuery, typeFilter),
    [profile.columns, searchQuery, typeFilter]
  );

  const previewRows = useMemo(() => rawRows.slice(0, 8), [rawRows]);
  const previewHeaders = useMemo(
    () => profile.columns.map((c) => c.column),
    [profile.columns]
  );

  const missingStatusLabel =
    profile.overallMissingPct === 0
      ? 'Clean · No nulls'
      : profile.overallMissingPct > 5
      ? 'Attention · Imputation needed'
      : 'Nominal · Low missingness';

  const duplicateStatusLabel =
    profile.duplicateRows === 0 ? 'Clean · Unique rows' : 'Review · Deduplication needed';

  return (
    <section id="schema-section" aria-label="Schema and Data Quality Profile" className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Records</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {profile.rowCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Rows profiled locally</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Feature Columns</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {profile.colCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {Object.keys(profile.typeBreakdown).length} detected data types
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Missing Cell Rate</div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              profile.overallMissingPct > 5
                ? 'text-amber-700'
                : profile.overallMissingPct > 0
                ? 'text-slate-900'
                : 'text-emerald-700'
            }`}
          >
            {profile.overallMissingPct}%
          </div>
          <div className="mt-1 text-xs text-slate-600">{missingStatusLabel}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Exact Duplicate Rows</div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              profile.duplicateRows > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {profile.duplicateRows.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-600">{duplicateStatusLabel}</div>
        </div>
      </div>

      {/* Schema & Quality Data Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Schema & Data Quality Profile
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {profile.datasetName} · {profile.completenessPct}% overall cell completeness
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Profile View Mode"
              className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'schema'}
                onClick={() => setViewMode('schema')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'schema'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Column Schema ({profile.colCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'preview'}
                onClick={() => setViewMode('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sample Rows ({previewRows.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="h-10 inline-flex items-center gap-2 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAnalyzing ? 'Analyzing Dataset...' : 'Generate Gemini Recommendations'}</span>
            </button>
          </div>
        </div>

        {viewMode === 'schema' ? (
          <>
            {/* Filter Toolbar */}
            <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative w-full md:w-72">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Filter columns by name or sample"
                  placeholder="Filter columns by name or value..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      typeFilter === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Schema Data Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Column Name</th>
                    <th className="py-3 px-4">Inferred Type</th>
                    <th className="py-3 px-4 text-right">Missing</th>
                    <th className="py-3 px-4 text-right">Unique</th>
                    <th className="py-3 px-4">Distribution & Summary</th>
                    <th className="py-3 px-4">Sample Values</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredColumns.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                        No columns match the current search or filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredColumns.map((col) => (
                      <tr key={col.column} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {col.column}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {col.dtype}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={
                              col.missingCount > 0
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-500'
                            }
                          >
                            {col.missingCount} ({col.missingPct}%)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {col.uniqueCount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 font-mono tabular-nums max-w-xs">
                          {col.stats}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                          {col.samples.length > 0 ? col.samples.join(' · ') : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12 text-right">#</th>
                  {previewHeaders.map((header) => (
                    <th key={header} className="py-3 px-4 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    {previewHeaders.map((header) => {
                      const val = row[header];
                      const isEmpty =
                        val === null || val === undefined || String(val).trim() === '';
                      return (
                        <td
                          key={header}
                          className={`py-2.5 px-4 whitespace-nowrap max-w-[200px] truncate ${
                            isEmpty ? 'text-amber-600 italic' : 'text-slate-700'
                          }`}
                        >
                          {isEmpty ? 'null' : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
