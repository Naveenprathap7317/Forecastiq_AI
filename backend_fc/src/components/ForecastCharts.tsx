import { useState } from 'react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { TrendingUp, Calendar, Eye, Activity } from 'lucide-react';
import { HistoricalPoint, ForecastPoint } from '../types.js';

interface ForecastChartsProps {
  historicalData: HistoricalPoint[];
  forecastData: ForecastPoint[];
  dateCol: string;
  targetCol: string;
  bestModelName: string;
}

export default function ForecastCharts({
  historicalData,
  forecastData,
  dateCol,
  targetCol,
  bestModelName
}: ForecastChartsProps) {
  const [viewFilter, setViewFilter] = useState<'combined' | 'zoom' | 'history'>('combined');

  // Format data for Recharts
  const formattedHistory = historicalData.map(pt => ({
    date: pt.date,
    actual: pt.value,
    forecast: null,
    confidenceLower: null,
    confidenceUpper: null,
  }));

  // Ensure continuous line by connecting the last historical point with the forecast
  const lastHistoryPoint = formattedHistory[formattedHistory.length - 1];

  const formattedForecast = forecastData.map((pt, idx) => ({
    date: pt.date,
    actual: idx === 0 && lastHistoryPoint ? lastHistoryPoint.actual : null,
    forecast: pt.value,
    confidenceLower: pt.confidenceLower,
    confidenceUpper: pt.confidenceUpper,
  }));

  // Combine data depending on view filter
  let chartData: any[] = [];
  if (viewFilter === 'combined') {
    chartData = [...formattedHistory, ...formattedForecast];
  } else if (viewFilter === 'zoom') {
    chartData = formattedForecast;
  } else {
    chartData = formattedHistory;
  }

  // Calculate some quick metrics for display
  const lastActual = historicalData[historicalData.length - 1]?.value || 0;
  const lastForecast = forecastData[forecastData.length - 1]?.value || 0;
  const pctChange = ((lastForecast - lastActual) / (lastActual || 1)) * 100;

  // Render Custom Tooltip to show details nicely
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 shadow-xl text-xs font-mono space-y-1.5">
          <p className="text-slate-400 font-semibold mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <span>{label}</span>
          </p>
          {data.actual !== null && (
            <div className="flex justify-between items-center gap-6">
              <span className="text-slate-500">Actual Value:</span>
              <span className="font-bold text-emerald-400">{data.actual.toLocaleString()}</span>
            </div>
          )}
          {data.forecast !== null && (
            <div className="space-y-1 pt-1 border-t border-slate-800/40">
              <div className="flex justify-between items-center gap-6">
                <span className="text-slate-500">Forecast:</span>
                <span className="font-bold text-indigo-400">{data.forecast.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>Lower Confidence:</span>
                <span>{data.confidenceLower?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>Upper Confidence:</span>
                <span>{data.confidenceUpper?.toLocaleString()}</span>
              </div>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div id="forecast-charts-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5 shadow-sm">
      
      {/* 1. Header with Stats & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
            <Activity className="w-4.5 h-4.5 text-indigo-400" />
            <span>Interactive Trend Projections</span>
          </h3>
          <p className="text-xs text-slate-400">Visualization of historical training data and future forecast trajectory.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Filter Toggle */}
          <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              id="view-combined"
              onClick={() => setViewFilter('combined')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all duration-200 cursor-pointer ${
                viewFilter === 'combined'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Combined Trend
            </button>
            <button
              id="view-zoom"
              onClick={() => setViewFilter('zoom')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all duration-200 cursor-pointer ${
                viewFilter === 'zoom'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Zoom Predictions
            </button>
            <button
              id="view-history"
              onClick={() => setViewFilter('history')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all duration-200 cursor-pointer ${
                viewFilter === 'history'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Actuals Only
            </button>
          </div>
        </div>
      </div>

      {/* 2. Quick Highlight Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Baseline (Last Actual)</span>
          <span className="text-md font-mono font-semibold text-slate-200">{lastActual.toLocaleString()}</span>
        </div>
        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Expected Horizon Target</span>
          <span className="text-md font-mono font-semibold text-indigo-400">{lastForecast.toLocaleString()}</span>
        </div>
        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/60">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Overall Shift Delta</span>
          <div className="flex items-center space-x-1 mt-0.5">
            <TrendingUp className={`w-4 h-4 ${pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`} />
            <span className={`text-md font-mono font-semibold ${pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {pctChange >= 0 ? '+' : ''}{pctChange.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* 3. Recharts Plot */}
      <div className="w-full h-[320px] bg-slate-950 p-3.5 rounded-xl border border-slate-800/60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              {/* Optional glow filters can be injected if needed, but keeping standard pure vectors is much cleaner */}
            </defs>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
            <XAxis 
              dataKey="date" 
              stroke="#64748b" 
              fontSize={10} 
              tickLine={false} 
              axisLine={false}
              dy={10}
            />
            <YAxis 
              stroke="#64748b" 
              fontSize={10} 
              tickLine={false} 
              axisLine={false}
              dx={-5}
              domain={['auto', 'auto']}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend 
              verticalAlign="top" 
              height={36} 
              iconSize={10} 
              iconType="circle"
              wrapperStyle={{ fontSize: 11, fontFamily: 'monospace', color: '#94a3b8' }}
            />
            
            {/* Confidence Interval Upper Area (shaded from bottom of upper bound down to lower bound if we style it simply) */}
            {viewFilter !== 'history' && (
              <Line
                type="monotone"
                dataKey="confidenceUpper"
                stroke="#6366f1"
                strokeWidth={1}
                strokeOpacity={0.25}
                dot={false}
                name="Confidence Bound (Upper)"
              />
            )}
            {viewFilter !== 'history' && (
              <Line
                type="monotone"
                dataKey="confidenceLower"
                stroke="#6366f1"
                strokeWidth={1}
                strokeOpacity={0.25}
                dot={false}
                name="Confidence Bound (Lower)"
              />
            )}

            {/* Historical Actuals Line */}
            {viewFilter !== 'zoom' && (
              <Line
                type="monotone"
                dataKey="actual"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={false}
                name={`Actuals (${targetCol})`}
                connectNulls
              />
            )}

            {/* Forecast Prediction Line */}
            {viewFilter !== 'history' && (
              <Line
                type="monotone"
                dataKey="forecast"
                stroke="#6366f1"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={false}
                name={`AI Projection (${bestModelName})`}
                connectNulls
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
