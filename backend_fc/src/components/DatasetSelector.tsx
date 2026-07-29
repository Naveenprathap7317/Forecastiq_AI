import { useState, useEffect, DragEvent, ChangeEvent } from 'react';
import { UploadCloud, FileSpreadsheet, CheckCircle2, AlertTriangle, HelpCircle, RefreshCw } from 'lucide-react';
import { DatasetSummary } from '../types.js';

interface DatasetSelectorProps {
  onDatasetLoaded: (csvContent: string, datasetName: string, summary: DatasetSummary) => void;
  selectedSummary: DatasetSummary | null;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
  onError: (msg: string) => void;
}

interface SampleList {
  id: string;
  name: string;
  description: string;
  previewLength: number;
}

export default function DatasetSelector({
  onDatasetLoaded,
  selectedSummary,
  isLoading,
  setIsLoading,
  onError
}: DatasetSelectorProps) {
  const [samples, setSamples] = useState<SampleList[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  useEffect(() => {
    fetchSamples();
  }, []);

  const fetchSamples = async () => {
    try {
      const res = await fetch('/api/samples');
      if (res.ok) {
        const data = await res.json();
        setSamples(data);
      }
    } catch (err) {
      console.error('Failed to load sample datasets:', err);
    }
  };

  const loadSample = async (sampleId: string, sampleName: string) => {
    setIsLoading(true);
    setLoadingSampleId(sampleId);
    try {
      const csvRes = await fetch(`/api/samples/${sampleId}`);
      if (!csvRes.ok) throw new Error('Could not fetch sample content.');
      const { csvContent } = await csvRes.json();

      const analyzeRes = await fetch('/api/upload-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: sampleName, csvContent })
      });

      if (!analyzeRes.ok) {
        const errData = await analyzeRes.json();
        throw new Error(errData.error || 'Failed to analyze the sample.');
      }

      const summary = await analyzeRes.json();
      onDatasetLoaded(csvContent, sampleName, summary);
    } catch (err: any) {
      onError(err.message || 'An error occurred while pre-loading the sample data.');
    } finally {
      setIsLoading(false);
      setLoadingSampleId(null);
    }
  };

  const processCSVText = async (text: string, filename: string) => {
    setIsLoading(true);
    try {
      const analyzeRes = await fetch('/api/upload-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, csvContent: text })
      });

      if (!analyzeRes.ok) {
        const errData = await analyzeRes.json();
        throw new Error(errData.error || 'Data validation failed.');
      }

      const summary = await analyzeRes.json();
      onDatasetLoaded(text, filename, summary);
    } catch (err: any) {
      onError(err.message || 'The CSV file format is invalid or has structural corruption.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      processCSVText(text, file.name);
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      onError('Please upload a standard CSV file format (.csv extension).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      processCSVText(text, file.name);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header description */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-wider mb-2">Automated Forecasting Workflow</h2>
        <p className="text-slate-300 text-sm leading-relaxed">
          This system validates your dataset, automatically detects trends, seasonality, and exogenous features, then evaluates multiple forecasting algorithms (Smoothing, Regression, and Machine Learning) to deploy the most accurate model.
        </p>
      </div>

      {/* 2. Upload / Drag & Drop Card */}
      <div
        id="csv-drag-drop"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 relative ${
          isDragging
            ? 'border-indigo-500 bg-slate-900/80 scale-[0.99]'
            : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900/60'
        }`}
      >
        <input
          id="csv-file-input"
          type="file"
          accept=".csv"
          onChange={handleFileUpload}
          className="hidden"
        />
        <label htmlFor="csv-file-input" className="cursor-pointer flex flex-col items-center space-y-4">
          <div className="p-4 bg-slate-800/80 rounded-full border border-slate-700 text-indigo-400">
            <UploadCloud className="w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-100">
              Drag and drop your CSV dataset here, or <span className="text-indigo-400 hover:underline">browse files</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Supports standard CSV files with date and numeric target columns</p>
          </div>
        </label>
      </div>

      {/* 3. Quick Load Preloaded Samples */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Select a Preloaded Dataset to Try Instantly</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {samples.map((s) => {
            const isSelected = selectedSummary?.name === s.name;
            const isThisLoading = loadingSampleId === s.id;
            return (
              <button
                id={`sample-${s.id}`}
                key={s.id}
                onClick={() => !isLoading && loadSample(s.id, s.name)}
                disabled={isLoading}
                className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-950/20 shadow-md shadow-indigo-500/5'
                    : 'border-slate-800 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/80'
                } ${isLoading && !isThisLoading ? 'opacity-50' : ''}`}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="p-1.5 bg-slate-800 rounded-lg text-indigo-400 border border-slate-700">
                    <FileSpreadsheet className="w-4 h-4" />
                  </span>
                  {isThisLoading && (
                    <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                  )}
                </div>
                <h4 className="text-sm font-semibold text-slate-100 mb-1">{s.name}</h4>
                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{s.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Active Dataset validation panel */}
      {selectedSummary && (
        <div id="dataset-validation-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Dataset Validation Complete</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">{selectedSummary.name}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Quality Score</span>
              <div className="text-lg font-mono font-bold text-emerald-400">{selectedSummary.qualityScore}/100</div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
              <div className="text-xs text-slate-500">Row Count</div>
              <div className="text-md font-mono font-bold text-slate-200 mt-1">{selectedSummary.rowCount} rows</div>
            </div>
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
              <div className="text-xs text-slate-500">Columns Detected</div>
              <div className="text-md font-mono font-bold text-slate-200 mt-1">{selectedSummary.columns.length} features</div>
            </div>
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
              <div className="text-xs text-slate-500">Date/Time Column</div>
              <div className="text-md font-mono font-bold text-indigo-400 mt-1 truncate">{selectedSummary.detectedDateCol}</div>
            </div>
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
              <div className="text-xs text-slate-500">Target Forecast Variable</div>
              <div className="text-md font-mono font-bold text-indigo-400 mt-1 truncate">{selectedSummary.detectedTargetCol}</div>
            </div>
          </div>

          {/* Validation Warnings list */}
          {selectedSummary.validationErrors.length > 0 && (
            <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-lg space-y-2">
              <div className="flex items-center space-x-1 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4" />
                <span>Dataset Quality Flags Detected</span>
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-300 space-y-1">
                {selectedSummary.validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Column inspection sub-panel */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Inferred Schema Details</span>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500">
                    <th className="py-2">Column Name</th>
                    <th className="py-2">Data Type</th>
                    <th className="py-2 text-right">Missing Values</th>
                    <th className="py-2 text-right">Stats Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {selectedSummary.columns.map((col) => {
                    const type = selectedSummary.columnTypes[col];
                    const missing = selectedSummary.missingValues[col];
                    const stats = selectedSummary.summaryStats[col];
                    return (
                      <tr key={col}>
                        <td className="py-2 text-slate-200 font-semibold">{col}</td>
                        <td className="py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold ${
                            type === 'date' ? 'bg-blue-950 text-blue-400 border border-blue-900' :
                            type === 'numeric' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' :
                            'bg-slate-800 text-slate-400'
                          }`}>
                            {type}
                          </span>
                        </td>
                        <td className={`py-2 text-right ${missing > 0 ? 'text-amber-400 font-bold' : 'text-slate-500'}`}>
                          {missing} ({Math.round((missing / selectedSummary.rowCount) * 100)}%)
                        </td>
                        <td className="py-2 text-right text-slate-400">
                          {stats?.mean !== undefined
                            ? `Mean: ${Math.round(stats.mean * 10) / 10}, Range: [${Math.round(stats.min * 10) / 10} - ${Math.round(stats.max * 10) / 10}]`
                            : `Unique: ${stats?.uniqueCount}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
