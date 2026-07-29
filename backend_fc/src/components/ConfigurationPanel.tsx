import { useState, useEffect } from 'react';
import { Settings, Play, ArrowRight, HelpCircle } from 'lucide-react';
import { DatasetSummary } from '../types.js';

interface ConfigurationPanelProps {
  summary: DatasetSummary;
  onRunForecast: (config: {
    dateCol: string;
    targetCol: string;
    exogenousCols: string[];
    horizon: number;
  }) => void;
  isTraining: boolean;
}

export default function ConfigurationPanel({
  summary,
  onRunForecast,
  isTraining
}: ConfigurationPanelProps) {
  const [dateCol, setDateCol] = useState(summary.detectedDateCol);
  const [targetCol, setTargetCol] = useState(summary.detectedTargetCol);
  const [exogenousCols, setExogenousCols] = useState<string[]>(summary.exogenousCols);
  const [horizon, setHorizon] = useState(30);

  // Synchronize state when dataset changes
  useEffect(() => {
    setDateCol(summary.detectedDateCol);
    setTargetCol(summary.detectedTargetCol);
    setExogenousCols(summary.exogenousCols);
  }, [summary]);

  const handleExogenousToggle = (col: string) => {
    if (exogenousCols.includes(col)) {
      setExogenousCols(exogenousCols.filter(c => c !== col));
    } else {
      setExogenousCols([...exogenousCols, col]);
    }
  };

  const handleRun = () => {
    onRunForecast({
      dateCol,
      targetCol,
      exogenousCols,
      horizon
    });
  };

  // Determine label suffix for horizon
  const freq = summary.qualityScore > 0 ? summary.qualityScore : 0; // arbitrary reference
  const freqLabel = summary.rowCount >= 10 ? (
    summary.name.toLowerCase().includes('monthly') || summary.rowCount < 25 ? 'Months' :
    summary.name.toLowerCase().includes('weekly') ? 'Weeks' : 'Days'
  ) : 'Periods';

  return (
    <div id="configuration-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6 shadow-sm">
      <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
        <Settings className="w-5 h-5 text-indigo-400" />
        <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">Forecasting Pipeline Configuration</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Date Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
            <span>Date/Time Column</span>
            <span className="group relative cursor-pointer text-slate-600 hover:text-slate-400">
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="absolute hidden group-hover:block bg-slate-950 border border-slate-800 text-slate-300 text-[10px] rounded p-2 w-48 -top-12 left-5 z-20 shadow-md">
                Select the column containing timestamps or chronological indices.
              </span>
            </span>
          </label>
          <select
            id="date-col-select"
            value={dateCol}
            onChange={(e) => setDateCol(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-lg p-2.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          >
            {summary.columns.map(col => (
              <option key={col} value={col}>
                {col} {summary.columnTypes[col] === 'date' ? '(Detected Date)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Target Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
            <span>Target Variable to Forecast</span>
            <span className="group relative cursor-pointer text-slate-600 hover:text-slate-400">
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="absolute hidden group-hover:block bg-slate-950 border border-slate-800 text-slate-300 text-[10px] rounded p-2 w-48 -top-12 left-5 z-20 shadow-md">
                Select the numeric variable you wish to predict (e.g. Sales, Demand, MRR).
              </span>
            </span>
          </label>
          <select
            id="target-col-select"
            value={targetCol}
            onChange={(e) => setTargetCol(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-lg p-2.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          >
            {summary.columns.filter(col => col !== dateCol).map(col => (
              <option key={col} value={col}>
                {col} {summary.columnTypes[col] === 'numeric' ? '(Numeric Value)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exogenous features selection checklist */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
          <span>Influence Features (Exogenous Regressors)</span>
          <span className="group relative cursor-pointer text-slate-600 hover:text-slate-400">
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="absolute hidden group-hover:block bg-slate-950 border border-slate-800 text-slate-300 text-[10px] rounded p-2 w-48 -top-12 left-5 z-20 shadow-md">
              Check other indicators (Price, Promotions, Categories) to feed into the Advanced ML Multi-Variable Regressor.
            </span>
          </span>
        </label>

        {summary.columns.filter(col => col !== dateCol && col !== targetCol).length === 0 ? (
          <p className="text-xs text-slate-500 italic">No additional potential influence variables found in this dataset structure.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-slate-950 p-3 rounded-lg border border-slate-800/80">
            {summary.columns
              .filter(col => col !== dateCol && col !== targetCol)
              .map(col => {
                const isChecked = exogenousCols.includes(col);
                return (
                  <label key={col} className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleExogenousToggle(col)}
                      className="rounded bg-slate-900 border-slate-800 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="truncate">{col}</span>
                  </label>
                );
              })}
          </div>
        )}
      </div>

      {/* Horizon Slider */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
            <span>Forecast Horizon (Steps Ahead)</span>
          </label>
          <div className="flex items-center space-x-2">
            <input
              id="horizon-manual-input"
              type="number"
              min="1"
              max="1500"
              value={horizon}
              onChange={(e) => {
                const val = Math.max(1, Math.min(1500, Number(e.target.value) || 1));
                setHorizon(val);
              }}
              className="w-20 px-2 py-0.5 bg-slate-950 border border-slate-800 text-indigo-400 font-mono text-xs font-bold text-center rounded focus:outline-none focus:border-indigo-500"
            />
            <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-950/40 border border-indigo-900 px-2 py-0.5 rounded-full">
              {freqLabel}
            </span>
          </div>
        </div>
        <input
          id="horizon-range-slider"
          type="range"
          min="5"
          max="365"
          value={horizon > 365 ? 365 : horizon}
          onChange={(e) => setHorizon(Number(e.target.value))}
          className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500 border border-slate-800"
        />
        <div className="flex justify-between text-[10px] text-slate-500 font-mono">
          <span>Short Outlook (5)</span>
          <span>Medium (90)</span>
          <span>Custom / Extended (Enter steps up to 1500 in manual box)</span>
        </div>
      </div>

      {/* Execute Button */}
      <div className="pt-2">
        <button
          id="run-forecast-button"
          onClick={handleRun}
          disabled={isTraining}
          className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm flex items-center justify-center space-x-2 transition-all duration-300 cursor-pointer ${
            isTraining
              ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white hover:shadow-lg hover:shadow-indigo-500/10 active:scale-[0.99] border border-indigo-500/50'
          }`}
        >
          {isTraining ? (
            <>
              <svg className="animate-spin h-5 w-5 text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>AutoML Training in Progress... Comparing Models</span>
            </>
          ) : (
            <>
              <Play className="w-4.5 h-4.5" />
              <span>Train Models & Generate AI Forecast</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
