import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, Database } from 'lucide-react';
import { SAMPLE_DATASETS } from '../data/sampleDatasets';
import type { SampleDatasetSpec } from '../types/analytics';

interface DatasetUploaderProps {
  datasetName: string | null;
  sheetNames: string[];
  selectedSheet: string;
  onFileSelected: (file: File) => void;
  onSheetChange: (sheetName: string) => void;
  onLoadSample: (sample: SampleDatasetSpec) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const DatasetUploader: React.FC<DatasetUploaderProps> = ({
  datasetName,
  sheetNames,
  selectedSheet,
  onFileSelected,
  onSheetChange,
  onLoadSample,
  fileInputRef,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      setIsDragging(false);
      dragDepth.current = 0;
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <section
      id="upload-section"
      aria-label="Dataset Upload"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5 text-slate-900">
            <FileSpreadsheet className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Dataset Ingestion & Automated Profiling
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">
            Upload a tabular CSV or Excel workbook to profile schema types, missingness, and feature
            distributions locally in your browser before generating tailored ML recommendations.
          </p>

          <div
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className={`mt-5 border border-dashed rounded-lg px-5 py-6 transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Upload className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="block text-sm font-semibold text-slate-900">
                    {datasetName ? `Active dataset: ${datasetName}` : 'Drop a CSV or Excel file here'}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Supports .csv, .xlsx, and .xls files · Client-side schema inspection
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {sheetNames.length > 1 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="sheet-select" className="text-xs font-medium text-slate-600">
                      Worksheet
                    </label>
                    <select
                      id="sheet-select"
                      value={selectedSheet}
                      onChange={(e) => onSheetChange(e.target.value)}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  id="dataset-file-input"
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onFileSelected(file);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {datasetName ? 'Replace File' : 'Browse File'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 pt-5 lg:pt-0 lg:pl-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Database className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Quick-Start Sample Datasets</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Load a curated tabular benchmark to inspect profiling and ML recommendations immediately.
          </p>
          <div className="mt-3 space-y-2.5">
            {SAMPLE_DATASETS.map((sample) => {
              const isActive = datasetName === sample.title;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onLoadSample(sample)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {sample.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {sample.rowCountLabel}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{sample.domain}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
