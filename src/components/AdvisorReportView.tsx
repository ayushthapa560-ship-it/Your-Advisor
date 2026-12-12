import React from 'react';
import { Download, FileJson, FileText } from 'lucide-react';
import type { AdvisorReport, DatasetProfile } from '../types/analytics';
import { formatAdvisorMarkdown } from '../utils/profiler';

interface AdvisorReportViewProps {
  profile: DatasetProfile;
  report: AdvisorReport;
}

export const AdvisorReportView: React.FC<AdvisorReportViewProps> = ({ profile, report }) => {
  const handleDownloadMarkdown = () => {
    const md = formatAdvisorMarkdown(profile, report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ml-strategy.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const payload = JSON.stringify({ profile, report }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ml-strategy.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="advisor-report" className="space-y-8">
      {/* Report Header & Export Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Dataset Structure & Characteristics Assessment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Grounded in {profile.rowCount.toLocaleString()} rows · {profile.colCount} columns ·{' '}
              {profile.datasetName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-700 leading-relaxed max-w-4xl">
          {report.dataset_structure_summary}
        </p>
      </div>

      {/* Data Quality Issues & Preprocessing Roadmap */}
      <section
        id="quality-roadmap"
        aria-label="Data Quality Issues and Preprocessing Roadmap"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            Data Quality Issues & Preprocessing Roadmap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Prioritized data engineering checks before model training
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {(report.data_quality_and_preprocessing ?? []).map((item, idx) => {
            const severityColor =
              item.severity === 'High'
                ? 'text-red-700'
                : item.severity === 'Medium'
                ? 'text-amber-700'
                : 'text-blue-700';
            return (
              <div key={idx} className="px-6 py-4 flex flex-col lg:flex-row lg:items-start gap-4">
                <div className="lg:w-44 shrink-0">
                  <div className={`text-xs font-bold ${severityColor}`}>
                    {item.severity} Priority
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono break-words">
                    {(item.affected_columns ?? []).join(', ') || 'Dataset-wide'}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{item.issue}</div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {item.recommended_action}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Analytical Objectives & Ranked ML Algorithms */}
      <section id="ml-strategy" aria-label="Analytical Objectives and Ranked ML Algorithms" className="space-y-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Analytical Objectives, Variable Mapping & Ranked ML Algorithms
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Target candidates, leakage exclusions, and algorithm suitability rankings
          </p>
        </div>

        {(report.analytical_objectives ?? []).map((obj, idx) => (
          <article
            key={idx}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-blue-700">
                  Objective {idx + 1} · {obj.problem_type}
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {obj.objective_title}
                </h3>
              </div>
              <div className="text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 whitespace-nowrap shrink-0">
                Target: {obj.target_variable}
              </div>
            </div>

            {/* Variable Mapping */}
            <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 grid md:grid-cols-2 gap-6 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">Relevant Input Variables</div>
                <div className="text-slate-600 font-mono leading-relaxed">
                  {(obj.relevant_input_variables ?? []).join(', ') || 'None specified'}
                </div>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">
                  Excluded / Leakage Columns
                </div>
                <div className="text-slate-600 font-mono leading-relaxed">
                  {(obj.excluded_variables ?? []).join(', ') || 'None'}
                </div>
              </div>
            </div>

            {/* Ranked Algorithms Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6 w-20">Rank</th>
                    <th className="py-3 px-4 w-56">Algorithm</th>
                    <th className="py-3 px-4 w-28 text-right">Suitability</th>
                    <th className="py-3 px-4">Why It Fits</th>
                    <th className="py-3 px-6">Caveats & Tuning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(obj.ranked_algorithms ?? []).map((algo) => (
                    <tr
                      key={algo.rank}
                      className={algo.rank === 1 ? 'bg-blue-50/30' : 'hover:bg-slate-50/60'}
                    >
                      <td className="py-3.5 px-6 font-mono tabular-nums font-bold text-slate-900">
                        #{algo.rank}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {algo.algorithm_name}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap">
                        {algo.suitability_score}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 leading-relaxed">
                        {algo.why_it_fits}
                      </td>
                      <td className="py-3.5 px-6 text-xs text-slate-600 leading-relaxed">
                        {algo.key_caveats}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Best Algorithm Justification */}
            <div className="px-6 py-4 bg-emerald-50/50 border-t border-emerald-200 text-xs text-emerald-950 leading-relaxed">
              <span className="font-bold">Primary Recommendation Rationale: </span>
              {obj.best_algorithm_justification}
            </div>
          </article>
        ))}
      </section>

      {/* Statistical & Analytical Techniques */}
      <section
        id="statistical-checks"
        aria-label="Complementary Statistical and Analytical Techniques"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            Complementary Statistical & Exploratory Techniques
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Diagnostic hypothesis tests and feature validation methods
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {(report.statistical_and_analytical_techniques ?? []).map((tech, idx) => (
            <div key={idx} className="px-6 py-4 grid md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-4">
                <div className="text-sm font-semibold text-slate-900">{tech.technique}</div>
                <div className="text-xs font-mono text-blue-700 mt-1">
                  {(tech.variables_involved ?? []).join(', ')}
                </div>
              </div>
              <div className="md:col-span-8 text-sm text-slate-600 leading-relaxed">
                {tech.purpose}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Business Applications, Expected Outcomes & Limitations */}
      <section
        id="business-impact"
        aria-label="Business Applications, Expected Outcomes, and Limitations"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Business Applications, Expected Outcomes & Analytical Risks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Operational deployment plan and validity caveats
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Full Report</span>
          </button>
        </div>

        <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Business Applications</h3>
            <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-disc pl-4">
              {(report.business_applications_outcomes_limitations?.business_applications ?? []).map(
                (item, idx) => (
                  <li key={idx}>{item}</li>
                )
              )}
            </ul>
          </div>

          <div className="p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Expected Outcomes</h3>
            <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-disc pl-4">
              {(report.business_applications_outcomes_limitations?.expected_outcomes ?? []).map(
                (item, idx) => (
                  <li key={idx}>{item}</li>
                )
              )}
            </ul>
          </div>

          <div className="p-6 bg-amber-50/30">
            <h3 className="text-sm font-bold text-amber-950 mb-3">
              Limitations & Analytical Risks
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-disc pl-4">
              {(report.business_applications_outcomes_limitations?.limitations_and_risks ?? []).map(
                (item, idx) => (
                  <li key={idx}>{item}</li>
                )
              )}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
