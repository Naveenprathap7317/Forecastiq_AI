import { useState } from 'react';
import { Award, Check, ChevronDown, ChevronUp, HelpCircle, Trophy } from 'lucide-react';
import { ModelEvaluation } from '../types.js';

interface ModelEvaluationStatsProps {
  models: ModelEvaluation[];
  bestModelName: string;
}

export default function ModelEvaluationStats({
  models,
  bestModelName
}: ModelEvaluationStatsProps) {
  const [showExplanation, setShowExplanation] = useState(false);

  // Find optimal stats
  const bestModel = models.find(m => m.modelName === bestModelName);

  // Sort models by suitability score
  const sortedModels = [...models].sort((a, b) => b.suitabilityScore - a.suitabilityScore);

  return (
    <div id="model-evaluation-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6 shadow-sm">
      {/* Trophy Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-4 gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-950/50 border border-indigo-900 text-indigo-400 rounded-lg shadow-inner">
            <Trophy className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">Automated Model Selection Results</h3>
            <p className="text-xs text-slate-400">The pipeline evaluated {models.length} model classes and selected the optimal fit.</p>
          </div>
        </div>

        {bestModel && (
          <div className="flex items-center space-x-2.5 bg-emerald-950/20 border border-emerald-900/60 py-1.5 px-3 rounded-xl animate-pulse">
            <Award className="w-4.5 h-4.5 text-emerald-400" />
            <span className="text-xs font-semibold text-slate-200">Winner:</span>
            <span className="text-xs font-mono font-bold text-emerald-400 truncate max-w-[200px] md:max-w-xs">{bestModel.modelName}</span>
          </div>
        )}
      </div>

      {/* Grid of Model Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {sortedModels.map((m, idx) => {
          const isBest = m.modelName === bestModelName;
          return (
            <div
              key={m.modelName}
              className={`p-4 rounded-xl border flex flex-col justify-between transition-all duration-300 relative ${
                isBest
                  ? 'border-emerald-500 bg-emerald-950/5 shadow-md shadow-emerald-500/5'
                  : 'border-slate-800/80 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-900/40'
              }`}
            >
              {isBest && (
                <span className="absolute -top-2.5 left-4 px-2 py-0.5 bg-emerald-500 text-slate-950 text-[9px] font-black uppercase rounded-full tracking-wider shadow-sm flex items-center space-x-0.5">
                  <Check className="w-2.5 h-2.5 stroke-[4]" />
                  <span>Rank #1 (Best)</span>
                </span>
              )}

              <div>
                <div className="flex items-center justify-between mt-1 mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Rank #{idx + 1}</span>
                  <span className={`text-xs font-mono font-bold ${isBest ? 'text-emerald-400' : 'text-slate-500'}`}>
                    Score: {m.suitabilityScore}%
                  </span>
                </div>
                <h4 className="text-xs font-semibold text-slate-100 leading-tight mb-2 truncate" title={m.modelName}>
                  {m.modelName}
                </h4>
                <p className="text-[10px] text-slate-400 leading-relaxed mb-3 line-clamp-3">
                  {m.description}
                </p>
              </div>

              <div className="border-t border-slate-800/50 pt-2 space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">MAPE (Avg Err)</span>
                  <span className={`font-mono font-semibold ${isBest ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {m.mape}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">R² Score</span>
                  <span className={`font-mono font-semibold ${m.r2 > 0.8 ? 'text-indigo-400' : 'text-slate-300'}`}>
                    {m.r2}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Metric explanation collapse toggle */}
      <div className="border-t border-slate-800 pt-4">
        <button
          onClick={() => setShowExplanation(!showExplanation)}
          className="flex items-center space-x-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
        >
          <span>{showExplanation ? 'Hide' : 'Show'} Guide to Evaluating Forecast Metrics</span>
          {showExplanation ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showExplanation && (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950 p-4 rounded-xl border border-slate-800/80 text-xs text-slate-300 leading-relaxed animate-fade-in">
            <div className="space-y-1">
              <h5 className="font-semibold text-slate-100 flex items-center space-x-1">
                <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
                <span>MAPE & WAPE (Accuracy)</span>
              </h5>
              <p className="text-slate-400 text-[11px]">
                <strong>Mean Absolute Percentage Error</strong> measures average deviation from actual values in percentage terms. A MAPE of 5% means predictions are on average 95% accurate. <strong>WAPE</strong> weights deviations by volume to avoid outlier bias on low value days.
              </p>
            </div>
            <div className="space-y-1">
              <h5 className="font-semibold text-slate-100 flex items-center space-x-1">
                <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
                <span>R² Score (Goodness of Fit)</span>
              </h5>
              <p className="text-slate-400 text-[11px]">
                The <strong>Coefficient of Determination</strong> ranges from -∞ to 1. A score of 1.0 means the model perfectly explains all statistical variations in the dataset. Scores above 0.7 indicate highly reliable pattern matching.
              </p>
            </div>
            <div className="space-y-1">
              <h5 className="font-semibold text-slate-100 flex items-center space-x-1">
                <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
                <span>MAE & RMSE (Absolute Errors)</span>
              </h5>
              <p className="text-slate-400 text-[11px]">
                <strong>Mean Absolute Error</strong> represents the average raw unit error. <strong>Root Mean Squared Error</strong> penalizes larger errors more heavily. If your RMSE is much larger than your MAE, it indicates the presence of large seasonal spikes or outliers.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
