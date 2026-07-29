import React, { useState } from 'react';
import { 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  ZAxis, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { Sparkles, HelpCircle, ChevronRight, Activity, ScatterChart as ScatterChartIcon } from 'lucide-react';

// Fallback palette cycled through when the backend doesn't provide a color
// per product, so bubbles still render with distinct colors.
const FALLBACK_COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#14b8a6'];

export default function BubbleChart({ data = [], onGenerateForecast = () => {} }) {
  // Normalize whatever shape the backend sends into what this chart needs:
  // { name, volume, growth, revenue, category, color, risk }
  const bubbleData = data.map((item, index) => ({
    name: item.name ?? item.productName ?? `Product ${index + 1}`,
    volume: Number(item.volume ?? item.demandIndex ?? 0),
    growth: Number(item.growth ?? item.growthRate ?? 0),
    revenue: Number(item.revenue ?? 0),
    category: item.category ?? 'Uncategorized',
    color: item.color ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    risk: item.risk ?? 'Unknown',
  }));

  const [selectedProduct, setSelectedProduct] = useState(bubbleData[0] ?? null);

  // Keep the selection in sync if the underlying data changes (e.g. a new
  // dataset is uploaded/connected) instead of pointing at stale data.
  React.useEffect(() => {
    setSelectedProduct(bubbleData[0] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const renderCustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="p-3 bg-slate-950/95 dark:bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl space-y-1 backdrop-blur-md text-xs">
          <p className="font-bold text-slate-100">{data.name}</p>
          <p className="text-slate-400">Category: <span className="font-semibold text-slate-200">{data.category}</span></p>
          <div className="border-t border-slate-800 mt-1.5 pt-1.5 space-y-0.5 font-mono">
            <p className="text-blue-400">Demand Index: <span className="font-bold">{data.volume} pts</span></p>
            <p className="text-emerald-400">Projected Growth: <span className="font-bold">{data.growth >= 0 ? '+' : ''}{data.growth}%</span></p>
            <p className="text-violet-400">Projected Revenue: <span className="font-bold">₹{Number(data.revenue).toLocaleString('en-IN')}</span></p>
            <p className="text-pink-400">Risk Profile: <span className="font-bold">{data.risk}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div id="decision-intelligence-bubble-chart-card" className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-500 animate-pulse" />
              Product Intelligence Bubble Matrix
            </h3>
            <HelpCircle className="w-4 h-4 text-slate-400 cursor-pointer hover:text-slate-600" />
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Bubble size represents projected revenue. X-axis shows market demand index; Y-axis shows predicted seasonal growth rate.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Dynamic Indexing Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* The Recharts Scatter (Bubble) Chart */}
        <div className="lg:col-span-2 h-72 w-full pt-2 border border-slate-100 dark:border-slate-900 rounded-2xl bg-slate-50/20 dark:bg-slate-950/20">
          {bubbleData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6 gap-2">
              <ScatterChartIcon className="w-6 h-6 text-slate-300 dark:text-slate-700" />
              <span className="text-xs text-slate-400">
                No product data yet. Connect a database or upload a dataset to populate this matrix.
              </span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart
                margin={{ top: 20, right: 20, bottom: 10, left: -10 }}
              >
                <XAxis 
                  type="number" 
                  dataKey="volume" 
                  name="Demand Index" 
                  unit=" pts" 
                  stroke="#94a3b8" 
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 100]}
                />
                <YAxis 
                  type="number" 
                  dataKey="growth" 
                  name="Growth Rate" 
                  unit="%" 
                  stroke="#94a3b8" 
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                {/* ZAxis specifies the bubble size. Range maps minimum and maximum values to pixel radii */}
                <ZAxis 
                  type="number" 
                  dataKey="revenue" 
                  range={[100, 1000]} 
                  name="Projected Revenue" 
                  unit="K"
                />
                <Tooltip content={renderCustomTooltip} cursor={{ strokeDasharray: '3 3' }} />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  fontSize={10} 
                  iconType="circle"
                />
                <Scatter 
                  name="Product Matrix" 
                  data={bubbleData} 
                  fill="#8884d8"
                  onClick={(node) => setSelectedProduct(node.payload)}
                  className="cursor-pointer"
                >
                  {bubbleData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.color} 
                      stroke={selectedProduct?.name === entry.name ? '#ffffff' : entry.color}
                      strokeWidth={selectedProduct?.name === entry.name ? 3 : 1}
                      className="transition-all duration-300"
                      opacity={selectedProduct ? (selectedProduct.name === entry.name ? 1 : 0.4) : 0.8}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Selected Product Insights sidebar */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-900 rounded-2xl flex flex-col justify-between">
          {selectedProduct ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider" 
                        style={{ backgroundColor: `${selectedProduct.color}20`, color: selectedProduct.color }}>
                    {selectedProduct.category}
                  </span>
                  <h4 className="text-sm font-bold text-slate-850 dark:text-white mt-1.5">{selectedProduct.name}</h4>
                </div>
                <div className="text-right">
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                    selectedProduct.risk === 'Low' ? 'bg-emerald-500/10 text-emerald-500' :
                    selectedProduct.risk === 'Medium' ? 'bg-amber-500/10 text-amber-500' :
                    'bg-rose-500/10 text-rose-500'
                  }`}>
                    {selectedProduct.risk} Risk
                  </span>
                </div>
              </div>

              <div className="space-y-2 font-mono text-xs border-t border-b border-slate-200/50 dark:border-slate-800/50 py-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">Demand Velocity:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">{selectedProduct.volume} / 100</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Forecast Slope:</span>
                  <span className={`font-bold ${selectedProduct.growth >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {selectedProduct.growth >= 0 ? '+' : ''}{selectedProduct.growth}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Revenue Volume:</span>
                  <span className="font-bold text-indigo-400">₹{Number(selectedProduct.revenue).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="space-y-1 bg-slate-100 dark:bg-slate-950 p-3 rounded-xl border border-slate-200/30 dark:border-slate-800/30">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-blue-500" />
                  Decision Recommendation
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                  {selectedProduct.growth > 20 
                    ? `Allocate 15% more inventory buffer immediately. High growth slope indicates rapid demand depletion.`
                    : selectedProduct.growth < -10
                    ? `Review pricing and promotion for this product. Declining demand may indicate falling relevance or increased competition.`
                    : `Maintain standard procurement cycle. Steady growth profile is stable with minimal volatility.`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center p-4">
              <span className="text-xs text-slate-400">Click a bubble to render model recommendation and diagnostics.</span>
            </div>
          )}

          {bubbleData.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-800/50">
              <span className="text-[10px] text-slate-400 block mb-2 font-medium">Want to run forecasting models for this product?</span>
              <button
                disabled={!selectedProduct}
                onClick={() => selectedProduct && onGenerateForecast(selectedProduct)}
                className="w-full py-1.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1 group cursor-pointer"
              >
                <span>Generate AI Forecast</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}