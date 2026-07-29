import { useState } from 'react';
import { History, Calendar, Trash2, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { HistoryItem } from '../types.js';

interface QueryHistoryProps {
  history: HistoryItem[];
  onClearHistory: () => void;
}

export default function QueryHistory({
  history,
  onClearHistory
}: QueryHistoryProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClear = () => {
    if (confirmClear) {
      onClearHistory();
      setConfirmClear(false);
    } else {
      setConfirmClear(true);
    }
  };

  const formatDate = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoString;
    }
  };

  return (
    <div id="query-history-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2">
          <History className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">Forecasting Pipeline Log</h3>
        </div>

        {history.length > 0 && (
          <button
            id="clear-history-button"
            onClick={handleClear}
            className={`text-[10px] font-mono font-bold uppercase py-1 px-2.5 rounded border flex items-center space-x-1 cursor-pointer transition-all duration-200 ${
              confirmClear
                ? 'bg-rose-950 text-rose-400 border-rose-900'
                : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmClear ? 'Click to Confirm' : 'Clear Log'}</span>
          </button>
        )}
      </div>

      {/* History List */}
      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500 space-y-2">
          <ShieldCheck className="w-8 h-8 text-slate-700 stroke-[1.5]" />
          <div>
            <p className="text-xs font-semibold text-slate-400">Pipeline History is Empty</p>
            <p className="text-[10px] text-slate-600 mt-0.5">Run your first forecasting AutoML pipeline to save results.</p>
          </div>
        </div>
      ) : (
        <div className="max-h-[220px] overflow-y-auto custom-scrollbar space-y-2 pr-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 hover:border-slate-700/80 transition-all duration-150 flex flex-col md:flex-row justify-between items-start md:items-center gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-xs font-bold text-slate-200 truncate max-w-[150px] md:max-w-xs">{item.datasetName}</span>
                </div>
                <div className="flex items-center space-x-3 text-[10px] text-slate-500 font-mono">
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3 h-3" />
                    <span>{formatDate(item.timestamp)}</span>
                  </span>
                  <span>Target: {item.targetCol}</span>
                  <span>Horizon: {item.forecastHorizon}</span>
                </div>
              </div>

              <div className="text-right flex items-center md:flex-col gap-2 md:gap-1 self-stretch md:self-auto justify-between md:justify-start border-t border-slate-900 md:border-0 pt-2 md:pt-0">
                <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800/80 px-2 py-0.5 rounded truncate">
                  {item.bestModel}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  {item.mape === 0 ? '100.0' : (100 - item.mape).toFixed(1)}% Accuracy
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
