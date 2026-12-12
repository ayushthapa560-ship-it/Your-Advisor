import React, { useRef, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { AlertCircle } from 'lucide-react';
import { DatasetUploader } from './components/DatasetUploader';
import { ProfileDashboard } from './components/ProfileDashboard';
import { AdvisorReportView } from './components/AdvisorReportView';
import { ReportSkeleton } from './components/ReportSkeleton';
import { profileDataset } from './utils/profiler';
import type {
  AdvisorReport,
  DatasetProfile,
  DatasetRow,
  SampleDatasetSpec,
} from './types/analytics';

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [workbookFileName, setWorkbookFileName] = useState<string>('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [rawRows, setRawRows] = useState<DatasetRow[]>([]);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [advice, setAdvice] = useState<AdvisorReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyParsedRows = (name: string, rows: DatasetRow[]) => {
    try {
      const computed = profileDataset(name, rows);
      setRawRows(rows);
      setProfile(computed);
      setAdvice(null);
      setError(null);
    } catch (err: unknown) {
      setProfile(null);
      setRawRows([]);
      setAdvice(null);
      setError(err instanceof Error ? err.message : 'Unable to parse dataset.');
    }
  };

  const handleFileSelected = (file: File) => {
    setError(null);
    setAdvice(null);
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'csv') {
      Papa.parse<DatasetRow>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          applyParsedRows(file.name, results.data);
        },
        error: (err) => {
          setError(`Failed to parse CSV file: ${err.message}`);
        },
      });
    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = evt.target?.result;
          const wb = XLSX.read(data, { type: 'array' });
          if (!wb.SheetNames || wb.SheetNames.length === 0) {
            setError('The uploaded Excel workbook contains no sheets.');
            return;
          }
          const firstSheet = wb.SheetNames[0];
          setWorkbook(wb);
          setWorkbookFileName(file.name);
          setSheetNames(wb.SheetNames);
          setSelectedSheet(firstSheet);
          const sheet = wb.Sheets[firstSheet];
          const rows = XLSX.utils.sheet_to_json<DatasetRow>(sheet, { defval: '' });
          applyParsedRows(`${file.name} [${firstSheet}]`, rows);
        } catch (err: unknown) {
          setError(
            err instanceof Error ? `Failed to read Excel file: ${err.message}` : 'Failed to read Excel file.'
          );
        }
      };
      reader.onerror = () => {
        setError('Could not read the selected Excel file.');
      };
      reader.readAsArrayBuffer(file);
    } else {
      setError('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!workbook) return;
    setSelectedSheet(sheetName);
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<DatasetRow>(sheet, { defval: '' });
    applyParsedRows(`${workbookFileName} [${sheetName}]`, rows);
  };

  const handleLoadSample = (sample: SampleDatasetSpec) => {
    setWorkbook(null);
    setWorkbookFileName('');
    setSheetNames([]);
    setSelectedSheet('');
    applyParsedRows(sample.title, sample.rows);
  };

  const handleAnalyze = async () => {
    if (!profile) return;
    setError(null);
    setAdvice(null);
    setIsAnalyzing(true);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          sampleRows: rawRows.slice(0, 12),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Gemini recommendation request failed.');
      }

      setAdvice(payload.advice as AdvisorReport);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unexpected error generating ML recommendations.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand Wordmark — 4 single-line links — 1 Primary Action */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#upload-section"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Data Analytics Advisor
          </a>

          <nav aria-label="Workspace Sections" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#upload-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Upload
            </a>
            <a
              href="#schema-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Schema Profile
            </a>
            <a
              href="#ml-strategy"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              ML Strategy
            </a>
            <a
              href="#business-impact"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Business Impact
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {profile ? 'Replace Dataset' : 'Upload Dataset'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-8 space-y-6">
        <DatasetUploader
          datasetName={profile?.datasetName ?? null}
          sheetNames={sheetNames}
          selectedSheet={selectedSheet}
          onFileSelected={handleFileSelected}
          onSheetChange={handleSheetChange}
          onLoadSample={handleLoadSample}
          fileInputRef={fileInputRef}
        />

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-start gap-3 text-red-900"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm leading-relaxed">{error}</div>
          </div>
        )}

        {profile ? (
          <ProfileDashboard
            profile={profile}
            rawRows={rawRows}
            isAnalyzing={isAnalyzing}
            onAnalyze={handleAnalyze}
          />
        ) : (
          <section
            aria-label="Workspace Empty State"
            className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center"
          >
            <h2 className="text-base font-bold text-slate-900">
              Ready to profile your first dataset
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto leading-relaxed">
              Upload a CSV or Excel file above, or pick one of the quick-start sample datasets to
              inspect column types, missingness, and Gemini ML algorithm recommendations.
            </p>
          </section>
        )}

        {isAnalyzing && <ReportSkeleton />}

        {profile && advice && !isAnalyzing && (
          <AdvisorReportView profile={profile} report={advice} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>AI-Powered Data Analytics Advisor</span>
          <span>Local schema profiling · Server-side Gemini ML strategy synthesis</span>
        </div>
      </footer>
    </div>
  );
}
