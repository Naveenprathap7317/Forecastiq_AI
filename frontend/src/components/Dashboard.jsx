import React, { useMemo, useState } from "react";
import {
  TrendingUp,
  ShoppingBag,
  Users,
  Percent,
  Calendar,
  Sparkles,
  ArrowUpRight,
  HelpCircle,
  Lock,
  ChevronRight,
  Sparkle,
  Database,
  FileSpreadsheet,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import BubbleChart from "./BubbleChart";

// Maps each timeframe option to how many of the most-recent data points to show.
// Falls back to showing everything if the timeframe isn't recognized.
const TIMEFRAME_POINT_COUNTS = {
  "3months": 3,
  "6months": 6,
  "1year": 12,
};

export default function Dashboard({
  metrics = [],
  products = [],
  insights = [],
  forecastData = [],
  forecastTitle = "Revenue Forecast",
  forecastUnit,
  bubbleData = [],
  onSelectInsight = () => {},
  onSelectExport = () => {},
  onConnectDB = () => {},
  onUploadFile = () => {},
  onViewAllProducts = () => {},
  onViewAllInsights = () => {},
  onGenerateForecast = () => {},
}) {
  const [forecastTimeframe, setForecastTimeframe] = useState("6months");

  // Real export: this chart's data isn't tied to a saved forecast
  // session (that's a separate flow under the Forecasts tab with its
  // own backend CSV endpoint), so there's nothing for a modal to
  // fetch here — just download what's already on screen directly.
  const handleExportForecastCsv = () => {
    if (!forecastData?.length) return;
    const rows = [
      ['Period', 'Historical', 'Forecast', 'CI Low', 'CI High'],
      ...forecastData.map(r => [r.name, r.historical ?? '', r.forecast ?? '', r.ciLow ?? '', r.ciHigh ?? ''])
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dashboard_forecast.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ==========================================================
      Convert Backend Forecast
  ========================================================== */

  const chartData = useMemo(() => {
    const mapped = (forecastData || []).map((item) => {
      const historical = item.historical ?? null;
      const forecast = (item.value ?? item.forecast) ?? null;
      const ciLow = (item.confidenceLower ?? item.ciLow) ?? null;
      const ciHigh = (item.confidenceUpper ?? item.ciHigh) ?? null;

      return {
        name: item.date ?? item.name,
        historical,
        forecast,
        ciLow,
        ciHigh,
        // Stacked on top of ciLow, this draws only the band between
        // ciLow and ciHigh instead of two overlapping full-height fills.
        ciBand: ciLow !== null && ciHigh !== null ? ciHigh - ciLow : null,
      };
    });

    const pointCount = TIMEFRAME_POINT_COUNTS[forecastTimeframe];
    if (!pointCount || mapped.length <= pointCount) {
      return mapped;
    }
    return mapped.slice(-pointCount);
  }, [forecastData, forecastTimeframe]);

  /* ==========================================================
      Empty Dashboard
  ========================================================== */

  if (!metrics.length) {
    return (
      <div
        id="dashboard-empty-slate"
        className="space-y-8 animate-in fade-in duration-300"
      >
        {/* ================= Hero ================= */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-8 text-white shadow-2xl">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-30" />

          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-400">
              <Sparkle className="h-4 w-4 animate-pulse" />
              Machine Learning Pipeline Active
            </div>

            <h1 className="font-display text-4xl font-black">
              Design your decision intelligence workspace
            </h1>

            <p className="text-sm text-slate-400 leading-relaxed">
              Connect directly to MySQL or upload Excel/CSV files.
              ForecastIQ automatically evaluates multiple machine learning
              models including Random Forest, XGBoost, LightGBM and Prophet
              before selecting the best forecasting model.
            </p>
          </div>
        </div>

        {/* ================= Cards ================= */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Database */}
          <div
            onClick={onConnectDB}
            className="group cursor-pointer rounded-3xl border border-slate-200 bg-white p-8 transition-all hover:border-blue-500 hover:shadow-xl dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-500">
                <Database className="h-6 w-6" />
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-lg font-bold">
                  Connect Database
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Connect MySQL, PostgreSQL, SQL Server or cloud databases
                  for real-time business intelligence.
                </p>
              </div>

              <button
                type="button"
                onClick={onConnectDB}
                className="mt-6 w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                Initialize Database
              </button>
            </div>
          </div>

          {/* Upload */}
          <div
            onClick={onUploadFile}
            className="group cursor-pointer rounded-3xl border border-slate-200 bg-white p-8 transition-all hover:border-emerald-500 hover:shadow-xl dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500">
                <FileSpreadsheet className="h-6 w-6" />
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-lg font-bold">
                  Upload CSV / Excel
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Upload historical business data and automatically generate
                  forecasts using enterprise ML models.
                </p>
              </div>

              <button
                type="button"
                onClick={onUploadFile}
                className="mt-6 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                Upload Dataset
              </button>
            </div>
          </div>
        </div>

        {/* ================= Security ================= */}
        <div className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mt-1 h-4 w-4 flex-shrink-0" />
          <p>
            <strong>Security Notice:</strong> Database credentials are never
            stored. Uploaded files are processed securely for analytics and
            forecasting.
          </p>
        </div>
      </div>
    );
  }

  /* ==========================================================
      Forecast Tooltip
  ========================================================== */

  const renderForecastTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0].payload;

    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 shadow-2xl">
        <p className="font-mono text-[10px] font-bold text-slate-400">
          {data.name}
        </p>

        {data.historical !== null && data.historical !== undefined && (
          <p className="mt-2 text-xs font-semibold text-white">
            Historical :
            <span className="ml-2 font-mono text-blue-400">
              {forecastUnit
                ? `${data.historical}${forecastUnit}`
                : data.historical}
            </span>
          </p>
        )}

        {data.forecast !== null && data.forecast !== undefined && (
          <p className="mt-1 text-xs font-semibold text-white">
            Forecast :
            <span className="ml-2 font-mono text-violet-400">
              {forecastUnit
                ? `${data.forecast}${forecastUnit}`
                : data.forecast}
            </span>
          </p>
        )}

        {data.ciLow != null && data.ciHigh != null && (
          <div className="mt-2 border-t border-slate-800 pt-2">
            <p className="text-[10px] text-slate-400">Confidence Interval</p>
            <p className="font-mono text-[11px] text-white">
              {forecastUnit ? `${data.ciLow}${forecastUnit}` : data.ciLow}
              {"  -  "}
              {forecastUnit ? `${data.ciHigh}${forecastUnit}` : data.ciHigh}
            </p>
          </div>
        )}
      </div>
    );
  };

  /* ==========================================================
      Dashboard
  ========================================================== */

  return (
    <div id="dashboard-tab-panel" className="space-y-6">
      {/* ======================================================
            KPI CARDS
      ====================================================== */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((card, index) => (
          <div
            key={card.id ?? index}
            className="rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {card.title}
              </span>

              <div
                className="rounded-lg bg-slate-100 p-2 dark:bg-slate-900"
                style={{ color: card.color }}
              >
                {index === 0 && <ArrowUpRight size={18} />}
                {index === 1 && <ShoppingBag size={18} />}
                {index === 2 && <Users size={18} />}
                {index === 3 && <Percent size={18} />}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-2xl sm:text-3xl font-black break-all">{card.value}</h2>
              <span className="flex-shrink-0 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700">
                {card.change}
              </span>
            </div>

            <div className="mt-4 h-10">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={card.sparkline || []}>
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={card.color}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-3 text-[10px] text-slate-400">
              vs previous period
            </p>
          </div>
        ))}
      </div>

      {/* ======================================================
          Forecast Card starts here
      ====================================================== */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold">
                {forecastTitle}
              </h2>
              <HelpCircle size={18} className="text-slate-400" />
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Best forecasting model selected automatically from
              Random Forest, XGBoost, LightGBM and Prophet.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={forecastTimeframe}
              onChange={(e) => setForecastTimeframe(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="3months">Next 3 Months</option>
              <option value="6months">Next 6 Months</option>
              <option value="1year">Next 12 Months</option>
            </select>

            <button
              type="button"
              onClick={handleExportForecastCsv}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Export Report
            </button>
          </div>
        </div>

        {/* ============================
            Chart Legend
        ============================ */}
        <div className="mb-4 flex flex-wrap items-center gap-6 text-[11px] font-semibold text-slate-500">
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-5 bg-blue-500 rounded-full"></span>
            <span>Historical</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-violet-500"></span>
            <span>Forecast</span>
          </div>
        </div>

        {/* ============================
            Forecast Chart
        ============================ */}
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 20, left: -15, bottom: 5 }}
            >
              {/* ============================
                  Gradients
              ============================ */}
              <defs>
                <linearGradient
                  id="historicalGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient
                  id="forecastGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>

              {/* ============================
                  Grid
              ============================ */}
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />

              {/* ============================
                  X Axis
              ============================ */}
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                fontSize={10}
                stroke="#94a3b8"
              />

              {/* ============================
                  Y Axis
              ============================ */}
              <YAxis
                tickLine={false}
                axisLine={false}
                stroke="#94a3b8"
                fontSize={10}
                tickFormatter={(value) =>
                  forecastUnit ? `${value}${forecastUnit}` : value
                }
              />

              {/* ============================
                  Tooltip
              ============================ */}
              <Tooltip content={renderForecastTooltip} />

              {/* =====================================
                  Confidence Interval band.
                  ciLow is stacked invisibly as a baseline,
                  then ciBand (ciHigh - ciLow) stacks on top of
                  it so only the region between the two bounds
                  is filled — this avoids painting an opaque
                  "mask" rectangle that would look wrong in
                  dark mode.
              ===================================== */}
              <Area
                type="monotone"
                dataKey="ciLow"
                stackId="confidence"
                stroke="none"
                fill="transparent"
                connectNulls
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="ciBand"
                stackId="confidence"
                stroke="none"
                fill="#8b5cf6"
                fillOpacity={0.12}
                connectNulls
                isAnimationActive
              />

              {/* =====================================
                  Historical Values
              ===================================== */}
              <Area
                type="monotone"
                dataKey="historical"
                stroke="#3b82f6"
                strokeWidth={3}
                fill="url(#historicalGradient)"
                connectNulls
                dot={{ r: 3, stroke: "#3b82f6", strokeWidth: 2, fill: "#ffffff" }}
                activeDot={{ r: 5 }}
              />

              {/* =====================================
                  Forecast Values
              ===================================== */}
              <Line
                type="monotone"
                dataKey="forecast"
                stroke="#8b5cf6"
                strokeWidth={3}
                strokeDasharray="6 6"
                connectNulls
                dot={{ r: 3, stroke: "#8b5cf6", strokeWidth: 2, fill: "#ffffff" }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* =====================================
            Forecast Footer
        ===================================== */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Data Source
            </p>
            <h4 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              Historical Monthly Revenue
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              For AI-driven future predictions with model comparison, generate a forecast from the Forecasts tab.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Months Shown
            </p>
            <h3 className="mt-1 text-lg font-black text-blue-600">
              {chartData.length}
            </h3>
          </div>
        </div>
      </div>

      {/* =====================================
          Product Intelligence Bubble Chart
      ===================================== */}
      <BubbleChart data={bubbleData} onGenerateForecast={onGenerateForecast} />

      {/* ======================================================
          Products + AI Insights Grid
      ====================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ======================================================
            Top Performing Products
        ====================================================== */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Top Performing Products
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Highest revenue generating products based on current data.
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAllProducts}
              className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-500"
            >
              View All
              <ChevronRight size={15} />
            </button>
          </div>

          {/* ==========================
              Product List
          ========================== */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {products.map((product, index) => {
              // Backend sometimes sends an id/rank in the `name` field
              // instead of the actual product name. Guard against showing
              // a bare number by checking a couple of likely alt keys,
              // then falling back to something readable.
              const isRealName =
                product.name !== undefined &&
                product.name !== null &&
                product.name !== "" &&
                isNaN(Number(product.name));

              const displayName =
                (isRealName && product.name) ||
                product.productName ||
                product.title ||
                product.product_name ||
                `Product ${index + 1}`;

              return (
              <div
                key={product.id ?? index}
                className="flex items-center justify-between py-4"
              >
                <div className="flex items-center gap-4">
                  {/* Rank */}
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-600 dark:bg-slate-900">
                    {index + 1}
                  </div>
                  {/* Product Details */}
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {displayName}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      SKU-{String(index + 1).padStart(3, "0")}
                    </p>
                  </div>
                </div>
                {/* Revenue */}
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {product.revenue}
                  </p>
                  <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                    {product.growth}
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {/* ======================================================
            AI Insights
        ====================================================== */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                AI Anomalies & Insights
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Machine learning generated business recommendations.
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAllInsights}
              className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-500"
            >
              View All
              <ChevronRight size={15} />
            </button>
          </div>

          {/* ======================================
              AI Insight List Starts
          ====================================== */}
          <div className="space-y-3">
            {insights.map((insight, index) => {
              const getIcon = () => {
                switch (insight.type) {
                  case "rising":
                    return <TrendingUp size={18} className="text-emerald-500" />;
                  case "high_demand":
                    return <Sparkles size={18} className="text-violet-500" />;
                  case "seasonality":
                    return <Calendar size={18} className="text-amber-500" />;
                  default:
                    return <Sparkles size={18} className="text-blue-500" />;
                }
              };

              return (
                <div
                  key={insight.id ?? index}
                  onClick={() => onSelectInsight(insight)}
                  className="group cursor-pointer rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-all hover:border-blue-500 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-950"
                >
                  <div className="flex gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-950">
                      {getIcon()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {insight.title}
                        </h4>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-blue-600">
                          Details →
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {insight.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}