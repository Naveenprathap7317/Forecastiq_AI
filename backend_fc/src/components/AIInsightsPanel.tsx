import { useState } from 'react';
import { Sparkles, Copy, Check, Download } from 'lucide-react';
import { renderMarkdown } from '../utils/markdown.js';

interface AIInsightsPanelProps {
  insights: string;
  datasetName: string;
  onExportCSV: () => void;
}

export default function AIInsightsPanel({
  insights,
  datasetName,
  onExportCSV
}: AIInsightsPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(insights);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  return (
    <div id="ai-insights-panel" className="bg-gradient-to-br from-slate-900 to-indigo-950/20 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm relative overflow-hidden">
      {/* Background soft radial glow */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20 shadow-inner">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">Strategic AI Executive Briefing</h3>
            <p className="text-xs text-slate-400">Qualitative model diagnostics, pattern summaries, and operational guidance.</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            id="copy-insights-button"
            onClick={handleCopy}
            className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-900 transition-all duration-200 cursor-pointer text-xs flex items-center space-x-1.5"
            title="Copy Report to Clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Briefing</span>
              </>
            )}
          </button>

          <button
            id="export-csv-button"
            onClick={onExportCSV}
            className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-900 transition-all duration-200 cursor-pointer text-xs flex items-center space-x-1.5"
            title="Export Forecast CSV Data"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Forecast Data</span>
          </button>
        </div>
      </div>

      {/* Markdown Rendered Content */}
      <div className="bg-slate-950/40 p-5 rounded-xl border border-slate-900/80 max-h-[480px] overflow-y-auto custom-scrollbar shadow-inner">
        {insights ? (
          <div className="prose prose-invert prose-sm max-w-none">
            {renderMarkdown(insights)}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 text-slate-500 text-xs">
            <p>No qualitative insights were returned.</p>
          </div>
        )}
      </div>
    </div>
  );
}
