import React, { useState, useEffect } from 'react';
import { 
  Database, 
  TrendingUp, 
  Settings as SettingsIcon, 
  FileSpreadsheet, 
  Cpu, 
  Play, 
  Trash2, 
  Plus, 
  Check, 
  RefreshCw, 
  Sliders, 
  AlertCircle,
  Eye,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  HardDrive,
  Clock,
  Activity,
  AlertTriangle,
  History,
  CheckCircle2,
  ListFilter,
  LayoutDashboard,
  MessageSquare,
  Download,
  LogIn,
  Search,
  X,
  Pencil,
  FileText,
  BarChart3
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { 
  getBackendUrl, 
  setBackendUrl, 
  checkBackendStatus,
  fetchHistoryLogs,
  generateForecast,
  fetchForecastSessions,
  fetchForecastSessionDetail,
  deleteForecastSession,
  fineTuneForecast,
  getForecastExportUrl,
  fetchDataQuality,
  fetchReports,
  fetchReportStats,
  fetchReportDetail,
  renameForecastSession,
  fetchDatasetDetails,
  deleteDataset,
  clearDataframeCache
} from '../api';

export default function TabsAuxiliary({
  activeTab,
  database,
  onSelectExport,
  onUpdateDatabase,
  onAskAIAboutForecast = () => {},
  onGoToForecasts = () => {},
  user = null,
  darkMode = false,
  setDarkMode = () => {}
}) {
  const [selectedTable, setSelectedTable] = useState(database?.tables?.[0]?.name || '');

  React.useEffect(() => {
    if (database && database.tables && database.tables.length > 0) {
      setSelectedTable(database.tables[0].name);
    } else {
      setSelectedTable('');
    }
  }, [database]);
  const [forecastForm, setForecastForm] = useState({
    targetCol: '',
    dateCol: '',
    horizon: 30
  });
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState('');
  const [forecastResult, setForecastResult] = useState(null);
  const [selectedModelName, setSelectedModelName] = useState(null);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [fineTuning, setFineTuning] = useState(false);
  const [forecastHistory, setForecastHistory] = useState([]);

  // Saved Reports state
  const [reports, setReports] = useState([]);
  const [reportStats, setReportStats] = useState(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [reportDatasetFilter, setReportDatasetFilter] = useState('all');
  const [reportModelFilter, setReportModelFilter] = useState('all');
  const [previewReport, setPreviewReport] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [renamingReportId, setRenamingReportId] = useState(null);
  const [loadingForecastHistory, setLoadingForecastHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [activeAlerts, setActiveAlerts] = useState({
    inventory: true,
    salesDrop: false,
    dbSync: true
  });

  // Settings tab: real backend/system status + database detail + maintenance
  const [healthInfo, setHealthInfo] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [datasetDetail, setDatasetDetail] = useState(null);
  const [loadingDatasetDetail, setLoadingDatasetDetail] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [maintenanceBusy, setMaintenanceBusy] = useState('');

  // Load real status + dataset detail as soon as Settings is opened,
  // not just after clicking "Test connection". This MUST stay above
  // any early `return` in this component (the various
  // `if (activeTab === '...') return (...)` branches below) — hooks
  // have to run in the same order on every render, and a hook placed
  // after an early return gets skipped on renders that take that
  // return, which breaks React's hook bookkeeping.
  useEffect(() => {
    if (activeTab !== 'settings') return;

    let isMounted = true;

    (async () => {
      setLoadingHealth(true);
      const startedAt = performance.now();
      try {
        const res = await checkBackendStatus();
        const latencyMs = Math.round(performance.now() - startedAt);
        if (isMounted) setHealthInfo(res.connected ? { ...res, latencyMs, checkedAt: new Date() } : null);
      } catch {
        if (isMounted) setHealthInfo(null);
      } finally {
        if (isMounted) setLoadingHealth(false);
      }
    })();

    if (database?.id) {
      setLoadingDatasetDetail(true);
      fetchDatasetDetails(database.id)
        .then(d => { if (isMounted) setDatasetDetail(d); })
        .catch(() => { if (isMounted) setDatasetDetail(null); })
        .finally(() => { if (isMounted) setLoadingDatasetDetail(false); });
    } else {
      setDatasetDetail(null);
    }

    return () => { isMounted = false; };
  }, [activeTab, database?.id]);

  // Analytics & Data Quality State Hooks
  const [missingValues, setMissingValues] = useState([]);
  const [duplicates, setDuplicates] = useState({ count: 0, percentage: 0 });
  const [correlation, setCorrelation] = useState([]);
  const [datasetStats, setDatasetStats] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [isApiConnected, setIsApiConnected] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');

  // History State Hooks
  const [history, setHistory] = useState([]);
  const [historyFilterType, setHistoryFilterType] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historyLogsError, setHistoryLogsError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Settings State Hooks
  const [backendUrlInput, setBackendUrlInput] = useState(getBackendUrl());
  const [connectionMessage, setConnectionMessage] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionSuccess, setConnectionSuccess] = useState(null);

  // Analytics Fetch Effect
  useEffect(() => {
    let isMounted = true;
    const loadQualityData = async () => {

      if (!database?.id) {
        return;
      }

      setLoadingAnalytics(true);
      setAnalyticsError('');

      try {

        const status = await checkBackendStatus();

        if (!isMounted) return;
        setIsApiConnected(status.connected);

        const quality = await fetchDataQuality(database.id);

        if (!isMounted) return;

        setMissingValues(quality.missing?.columns || []);
        setDuplicates({
          count: quality.duplicates?.count ?? 0,
          percentage: quality.duplicates?.percentage ?? 0
        });
        setCorrelation(quality.correlation || []);
        setDatasetStats(quality.summary || null);

      } catch (err) {
        console.error(err);
        if (isMounted) {
          setAnalyticsError(err.message || 'Unable to load data quality analytics.');
          setMissingValues([]);
          setDuplicates({ count: 0, percentage: 0 });
          setCorrelation([]);
          setDatasetStats(null);
        }
      } finally {
        if (isMounted) setLoadingAnalytics(false);
      }

    };
    if (activeTab === 'analytics') {
      loadQualityData();
    }
    return () => { isMounted = false; };
  }, [activeTab, database?.id]);

  // History Fetch Effect
  useEffect(() => {
    let isMounted = true;
    const loadHistory = async () => {
      setLoadingHistory(true);
      setHistoryLogsError('');
      try {
        const data = await fetchHistoryLogs({ type: historyFilterType });
        if (isMounted) setHistory(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(err);
        if (isMounted) {
          setHistoryLogsError(err.message || 'Unable to load history logs.');
          setHistory([]);
        }
      } finally {
        if (isMounted) setLoadingHistory(false);
      }
    };
    if (activeTab === 'history') {
      loadHistory();
    }
    return () => { isMounted = false; };
  }, [activeTab, historyFilterType]);

  const visibleHistory = history.filter(log => {
    if (!historySearch.trim()) return true;
    const q = historySearch.toLowerCase();
    return (
      log.action?.toLowerCase().includes(q) ||
      log.description?.toLowerCase().includes(q)
    );
  });

  const historyTypeIcon = (type) => {
    switch (type) {
      case 'upload': return { Icon: FileSpreadsheet, color: 'text-emerald-500' };
      case 'dashboard': return { Icon: LayoutDashboard, color: 'text-blue-500' };
      case 'forecast': return { Icon: TrendingUp, color: 'text-violet-500' };
      case 'chat': return { Icon: MessageSquare, color: 'text-indigo-500' };
      case 'export': return { Icon: Download, color: 'text-cyan-500' };
      case 'delete': return { Icon: Trash2, color: 'text-rose-500' };
      case 'auth': return { Icon: LogIn, color: 'text-amber-500' };
      default: return { Icon: Activity, color: 'text-slate-400' };
    }
  };

  const handleExportHistoryCsv = () => {
    if (!visibleHistory.length) return;
    const rows = [
      ['Time', 'Action', 'Type', 'Status', 'Description', 'User'],
      ...visibleHistory.map(l => [l.time, l.action, l.type, l.status, l.description, l.user])
    ];
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'history_log.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Table schemas shown in the Data Quality / schema browser below —
  // unrelated to forecasting, kept for the analytics tab.

  // Mock table schemas
  const tableSchemas = {
    sales: [
      { name: 'sale_id', type: 'VARCHAR(36)', key: true },
      { name: 'customer_id', type: 'VARCHAR(36)', key: false },
      { name: 'product_id', type: 'VARCHAR(36)', key: false },
      { name: 'amount', type: 'DECIMAL(12,2)', key: false },
      { name: 'created_at', type: 'TIMESTAMP', key: false }
    ],
    customers: [
      { name: 'customer_id', type: 'VARCHAR(36)', key: true },
      { name: 'name', type: 'VARCHAR(255)', key: false },
      { name: 'email', type: 'VARCHAR(255)', key: false },
      { name: 'country', type: 'VARCHAR(100)', key: false },
      { name: 'joined_at', type: 'TIMESTAMP', key: false }
    ],
    products: [
      { name: 'product_id', type: 'VARCHAR(36)', key: true },
      { name: 'title', type: 'VARCHAR(255)', key: false },
      { name: 'price', type: 'DECIMAL(10,2)', key: false },
      { name: 'sku', type: 'VARCHAR(50)', key: false },
      { name: 'stock_quantity', type: 'INT', key: false }
    ],
    transactions: [
      { name: 'transaction_id', type: 'VARCHAR(36)', key: true },
      { name: 'sale_id', type: 'VARCHAR(36)', key: false },
      { name: 'gateway', type: 'VARCHAR(50)', key: false },
      { name: 'status', type: 'VARCHAR(20)', key: false },
      { name: 'settled_at', type: 'TIMESTAMP', key: false }
    ]
  };

  const currentSchema = tableSchemas[selectedTable] || [
    { name: 'id', type: 'INT', key: true },
    { name: 'metric_value', type: 'DECIMAL(10,2)', key: false },
    { name: 'logged_at', type: 'TIMESTAMP', key: false }
  ];

  const handleGenerateForecast = async () => {

    if (!database?.id) {
      setForecastError('No dataset selected. Connect a database or upload a file first.');
      return;
    }

    if (!forecastForm.targetCol.trim() || !forecastForm.dateCol.trim()) {
      setForecastError('Enter both the date column and the target (forecast) column.');
      return;
    }

    setForecastLoading(true);
    setForecastError('');
    setForecastResult(null);

    try {

      const response = await generateForecast({
        datasetId: database.id,
        name: `${forecastForm.targetCol} Forecast`,
        dateCol: forecastForm.dateCol.trim(),
        targetCol: forecastForm.targetCol.trim(),
        exogenousCols: [],
        horizon: Number(forecastForm.horizon) || 30
      });

      if (!response?.success) {
        throw new Error(response?.detail || response?.message || 'Forecast generation failed.');
      }

      setForecastResult(response.result);
      setSelectedModelName(null);
      setActiveSessionId(response.forecastSessionId ?? null);
      loadForecastHistory();

    } catch (err) {
      console.error(err);
      setForecastError(err.message || 'Forecast generation failed.');
    } finally {
      setForecastLoading(false);
    }

  };

  // GET /sessions goes through a Pydantic response_model whose exact
  // field casing isn't known here (schemas.py wasn't available while
  // building this), so each field is read defensively across a couple
  // of likely casings instead of assuming one.
  const pick = (obj, ...keys) => {
    for (const k of keys) {
      if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k];
    }
    return undefined;
  };

  const loadForecastHistory = async () => {
    setLoadingForecastHistory(true);
    setHistoryError('');
    try {
      const sessions = await fetchForecastSessions();
      setForecastHistory(Array.isArray(sessions) ? sessions : []);
    } catch (err) {
      console.error(err);
      setHistoryError(err.message || 'Unable to load forecast history.');
    } finally {
      setLoadingForecastHistory(false);
    }
  };

  const loadReports = async () => {
    setLoadingReports(true);
    setReportsError('');
    try {
      const [list, stats] = await Promise.all([
        fetchReports(),
        fetchReportStats().catch(() => null)
      ]);
      setReports(Array.isArray(list) ? list : []);
      setReportStats(stats);
    } catch (err) {
      console.error(err);
      setReportsError(err.message || 'Unable to load reports.');
      setReports([]);
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') {
      loadReports();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleOpenReportPreview = async (reportId) => {
    setLoadingPreview(true);
    try {
      const detail = await fetchReportDetail(reportId);
      setPreviewReport(detail);
    } catch (err) {
      console.error(err);
      setReportsError(err.message || 'Unable to load report preview.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDeleteReport = async (reportId) => {
    try {
      await deleteForecastSession(reportId);
      setReports(prev => prev.filter(r => r.id !== reportId));
      if (previewReport?.id === reportId) setPreviewReport(null);
    } catch (err) {
      console.error(err);
      setReportsError(err.message || 'Unable to delete report.');
    }
  };

  const handleRenameReport = async (reportId, currentTitle) => {
    const newTitle = window.prompt('Rename report', currentTitle);
    if (!newTitle || newTitle === currentTitle) return;
    setRenamingReportId(reportId);
    try {
      await renameForecastSession(reportId, newTitle);
      setReports(prev => prev.map(r => r.id === reportId ? { ...r, title: newTitle } : r));
    } catch (err) {
      console.error(err);
      setReportsError(err.message || 'Unable to rename report.');
    } finally {
      setRenamingReportId(null);
    }
  };

  const reportDatasetOptions = Array.from(new Set(reports.map(r => r.dataset).filter(Boolean)));
  const reportModelOptions = Array.from(new Set(reports.map(r => r.model).filter(Boolean)));

  const visibleReports = reports.filter(r => {
    if (reportDatasetFilter !== 'all' && r.dataset !== reportDatasetFilter) return false;
    if (reportModelFilter !== 'all' && r.model !== reportModelFilter) return false;
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase();
      if (!r.title?.toLowerCase().includes(q) && !r.dataset?.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  useEffect(() => {
    if (activeTab === 'forecasts') {
      loadForecastHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleViewSession = async (sessionId) => {
    setForecastError('');
    try {
      const detail = await fetchForecastSessionDetail(sessionId);
      // get_session's response is a hand-built dict with known camelCase
      // keys (unlike the list endpoint), so this mapping is reliable.
      // NOTE: per-model forecasts are only available in the live
      // response right after generation — they aren't persisted to the
      // database, so a re-opened saved session only ever has the
      // champion model's forecast here (see forecast.py's get_session).
      setForecastResult({
        bestModelName: detail.bestModelName,
        models: [{ modelName: detail.bestModelName, mape: detail.mape ?? 0, forecastData: detail.forecastData || [] }],
        historicalData: detail.historicalData || [],
        forecastData: detail.forecastData || [],
        forecastSummary: null,
        aiInsights: detail.aiInsights
      });
      setSelectedModelName(null);
      setActiveSessionId(sessionId);
    } catch (err) {
      console.error(err);
      setForecastError(err.message || 'Unable to load that forecast session.');
    }
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      await deleteForecastSession(sessionId);
      setForecastHistory(prev =>
        prev.filter(s => pick(s, 'id') !== sessionId)
      );
      if (activeSessionId === sessionId) {
        setForecastResult(null);
        setActiveSessionId(null);
      }
    } catch (err) {
      console.error(err);
      setHistoryError(err.message || 'Unable to delete that session.');
    }
  };

  const handleFineTune = async () => {
    if (!activeSessionId) return;
    setFineTuning(true);
    setForecastError('');
    try {
      const response = await fineTuneForecast(activeSessionId);
      if (response?.result) {
        setForecastResult(prev => ({
          ...prev,
          bestModelName: response.result.bestModelName || prev.bestModelName,
          historicalData: response.result.historicalData || prev.historicalData,
          forecastData: response.result.forecastData || prev.forecastData,
          forecastSummary: response.result.forecastSummary || prev.forecastSummary
        }));
        setSelectedModelName(null);
      }
    } catch (err) {
      console.error(err);
      setForecastError(err.message || 'Fine-tuning failed.');
    } finally {
      setFineTuning(false);
    }
  };

  if (!database && activeTab !== 'settings') {
    return (
      <div id="tabs-empty-slate" className="max-w-2xl mx-auto text-center py-16 px-6 space-y-6 animate-in fade-in duration-200">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-blue-500/10 text-blue-500 border border-blue-500/10 mb-2">
          <Database className="w-8 h-8" />
        </div>
        
        <div className="space-y-2">
          <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">
            Connection Required
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed font-medium">
            This analytical workspace requires an active dataset connection. Upload a CSV / Excel spreadsheet or link a database server to view diagnostics, quality audits, operation history, and downloadable reports.
          </p>
        </div>

        <div className="pt-2">
          <span
            className="px-5 py-2.5 bg-slate-900/10 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-xs rounded-xl inline-block"
          >
            Please use the Sidebar options to Connect Database or Upload CSV
          </span>
        </div>
      </div>
    );
  }

  if (activeTab === 'forecasts') {

    const historicalChartData = (forecastResult?.historicalData || []).map(pt => ({ date: pt.date, historical: pt.value }));
    const recentHistoricalChartData = historicalChartData.slice(-30);

    const bestModel = forecastResult?.models?.[0];
    const summary = forecastResult?.forecastSummary;

    // The model whose forecast is currently displayed — defaults to
    // the champion, but switches when a row in Model Comparison is
    // clicked. Each model in forecastResult.models carries its own
    // forecastData (see forecast_service.py's train_and_forecast,
    // which now generates a real forecast per model, not just the
    // winner).
    const selectedModel = forecastResult?.models?.find(
      m => m.modelName === (selectedModelName || forecastResult?.bestModelName)
    ) || bestModel;

    const forecastChartData = (selectedModel?.forecastData || []).map(pt => ({ date: pt.date, forecast: pt.value }));

    return (
      <div id="forecasts-tab-panel" className="space-y-6">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-display tracking-tight">Forecast Dashboard</h3>
          <p className="text-xs text-slate-500 mt-0.5">Run AutoML forecasting across Random Forest, XGBoost, LightGBM and Prophet — best model is picked automatically.</p>
        </div>

        {/* Generate Forecast form */}
        <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Generate Forecast</h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Date Column</label>
              <input
                type="text"
                value={forecastForm.dateCol}
                onChange={(e) => setForecastForm(prev => ({ ...prev, dateCol: e.target.value }))}
                placeholder="e.g. sale_date"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Forecast Target</label>
              <input
                type="text"
                value={forecastForm.targetCol}
                onChange={(e) => setForecastForm(prev => ({ ...prev, targetCol: e.target.value }))}
                placeholder="e.g. total_amount"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Forecast Horizon (days)</label>
              <input
                type="number"
                min="1"
                max="365"
                value={forecastForm.horizon}
                onChange={(e) => setForecastForm(prev => ({ ...prev, horizon: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 outline-none transition-all"
              />
            </div>
          </div>

          <p className="text-[10px] text-slate-400">
            Enter the exact column names from your dataset. Model selection is automatic (AutoML compares all available models and picks the best).
          </p>

          {forecastError && (
            <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium flex gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{forecastError}</span>
            </div>
          )}

          <button
            onClick={handleGenerateForecast}
            disabled={forecastLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-bold shadow-md hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Cpu className="w-4 h-4" />
            <span>{forecastLoading ? 'Training AutoML models...' : 'Generate Forecast'}</span>
          </button>
        </div>

        {forecastResult && (
          <>
            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {activeSessionId ? (
                <a
                  href={getForecastExportUrl(activeSessionId)}
                  className="px-3.5 py-2 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-block"
                >
                  Download CSV
                </a>
              ) : (
                <span
                  title="Available once this forecast is saved"
                  className="px-3.5 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-300 dark:text-slate-700 cursor-not-allowed"
                >
                  Download CSV
                </span>
              )}
              {activeSessionId && (
                <button
                  onClick={handleFineTune}
                  disabled={fineTuning}
                  className="px-3.5 py-2 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {fineTuning ? 'Fine-tuning...' : 'Fine-Tune Model'}
                </button>
              )}
              {activeSessionId && (
                <button
                  onClick={() => onAskAIAboutForecast(activeSessionId, forecastResult?.bestModelName ? `${forecastResult.bestModelName} Forecast` : 'Forecast Analysis')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-bold shadow-sm hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  Ask AI About This Forecast
                </button>
              )}
            </div>

            {/* Top KPI cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Best Model</span>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">{forecastResult.bestModelName}</p>
              </div>
              <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Accuracy</span>
                <p className="text-sm font-bold text-emerald-500 mt-1">{bestModel ? (100 - bestModel.mape).toFixed(2) : '—'}%</p>
              </div>
              <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">MAPE</span>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{bestModel?.mape ?? '—'}%</p>
              </div>
              <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Forecast Days</span>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{forecastResult.forecastData?.length ?? '—'}</p>
              </div>
              <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Trend</span>
                <p className={`text-sm font-bold mt-1 ${summary?.growthPercentage >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {summary?.growthPercentage >= 0 ? '↑' : '↓'} {summary?.growthPercentage ?? 0}%
                </p>
              </div>
            </div>

            {/* Historical chart */}
            <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 flex-shrink-0"></span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Historical Sales</h4>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={historicalChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorHist" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Area type="monotone" dataKey="historical" name="Historical" stroke="#3b82f6" strokeWidth={2} fill="url(#colorHist)" connectNulls />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Last 30 Days — same historical data, tail-sliced, with its
                own scale so recent movement isn't flattened by 2+ years
                of noisy daily peaks in the full chart above */}
            <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 flex-shrink-0"></span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Historical Sales — Last 30 Days</h4>
              </div>
              {recentHistoricalChartData.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">Not enough historical data for a 30-day view.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={recentHistoricalChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorHistRecent" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '10px' }} />
                      <Area type="monotone" dataKey="historical" name="Historical (Last 30 Days)" stroke="#6366f1" strokeWidth={2} fill="url(#colorHistRecent)" connectNulls />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Forecast chart — separate panel with its own scale, so it's
                actually visible instead of flattened by historical peaks */}
            <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">
                  {selectedModel?.modelName || 'Forecast'} — Next {forecastChartData.length} Days
                </h4>
              </div>
              {selectedModel?.forecastError ? (
                <p className="text-xs text-rose-500 py-8 text-center">
                  {selectedModel.modelName}'s forecast couldn't be generated: {selectedModel.forecastError}
                </p>
              ) : forecastChartData.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No forecast points returned for this run.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={forecastChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorFcst" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '10px' }} />
                      <Area type="monotone" dataKey="forecast" name="Forecast" stroke="#10b981" strokeWidth={2} fill="url(#colorFcst)" connectNulls />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Model comparison */}
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Model Comparison</h4>
                <p className="text-[10px] text-slate-400 -mt-2">Click a model to view its own forecast below.</p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(forecastResult.models || []).map((m, idx) => {
                    const isChampion = m.modelName === forecastResult.bestModelName;
                    const isSelected = m.modelName === selectedModel?.modelName;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedModelName(m.modelName)}
                        className={`w-full py-3 flex items-center justify-between text-xs text-left transition-colors ${
                          isSelected ? 'bg-blue-500/10 -mx-2 px-2 rounded-xl' : 'hover:bg-slate-50 dark:hover:bg-slate-900/40 -mx-2 px-2 rounded-xl'
                        }`}
                      >
                        <span className={`font-bold flex items-center gap-1.5 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>
                          {m.modelName} {isChampion && '★'}
                          {m.forecastError && <span title={m.forecastError} className="text-rose-400 text-[10px]">⚠</span>}
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{(100 - m.mape).toFixed(1)}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Forecast table */}
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">{selectedModel?.modelName || 'Forecast'} Table</h4>
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {(selectedModel?.forecastData || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No forecast data for this model.</p>
                  ) : (
                    (selectedModel.forecastData || []).map((row, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50 dark:border-slate-900/50 last:border-0">
                        <span className="text-slate-500 font-mono">{row.date}</span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono">₹{Number(row.value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* AI Insights */}
            {forecastResult.aiInsights && (
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">AI Executive Briefing</h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">{forecastResult.aiInsights}</p>
              </div>
            )}
          </>
        )}

        {/* Forecast History */}
        <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" />
              Forecast History
            </h4>
            <button
              onClick={loadForecastHistory}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingForecastHistory ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {historyError && (
            <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {historyError}
            </div>
          )}

          {!historyError && forecastHistory.length === 0 && (
            <p className="text-xs text-slate-400">No forecasts generated yet.</p>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {forecastHistory.map((s, idx) => {
              const sId = pick(s, 'id');
              const sName = pick(s, 'name') || `Forecast #${sId ?? idx + 1}`;
              const sModel = pick(s, 'bestModelName', 'best_model_name') || '—';
              const sMape = pick(s, 'mape');
              const sCreated = pick(s, 'createdAt', 'created_at');
              return (
                <div key={sId ?? idx} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{sName}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {sModel}{sMape != null ? ` • ${sMape}% MAPE` : ''}{sCreated ? ` • ${new Date(sCreated).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleViewSession(sId)}
                      className="p-1.5 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      title="View"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteSession(sId)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Analytics / Data Quality Tab (representing /analytics/correlation, missing-values, duplicates)
  if (activeTab === 'analytics') {
    return (
      <div id="analytics-quality-tab-panel" className="space-y-6 animate-in fade-in duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display tracking-tight">Data Quality & Analytics</h3>
            <p className="text-xs text-slate-500 mt-0.5">Statistical diagnostics of your active dataset, checking for missing entries, duplicates, and feature correlations.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
              isApiConnected 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600' 
                : 'bg-amber-500/10 border-amber-500/20 text-amber-600'
            }`}>
              {isApiConnected ? '● BACKEND CONNECTED' : '● BACKEND UNREACHABLE'}
            </span>
          </div>
        </div>

        {analyticsError && (
          <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
            {analyticsError}
          </div>
        )}

        {loadingAnalytics && (
          <div className="p-6 text-center text-xs text-slate-400">Loading analytics…</div>
        )}

        {!loadingAnalytics && !analyticsError && (
          <>
            {/* Dataset Statistics */}
            {datasetStats && (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Rows</span>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{datasetStats.rows?.toLocaleString()}</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Columns</span>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{datasetStats.columns}</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Numeric Columns</span>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{datasetStats.numeric_columns}</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Text Columns</span>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{datasetStats.categorical_columns}</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Memory</span>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{datasetStats.memory_mb} MB</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Missing Values Card */}
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Missing Values Audit</h4>
                  <Activity className="w-4 h-4 text-blue-500" />
                </div>
                <p className="text-[11px] text-slate-400">Columns with null or empty values in the active dataset.</p>

                {missingValues.length === 0 ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold pt-2">No missing values detected.</p>
                ) : (
                  <div className="space-y-3.5 pt-2 max-h-64 overflow-y-auto">
                    {missingValues.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs border-b border-slate-50 dark:border-slate-900/50 pb-2 last:border-0 last:pb-0">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold truncate">{item.column}</span>
                        <span className="font-bold text-slate-900 dark:text-white flex-shrink-0">{item.missing} nulls</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Duplicates Audit Card */}
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Duplicate Records Audit</h4>
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-[11px] text-slate-400">Fully duplicate rows within the loaded dataset.</p>

                <div className="pt-4 text-center space-y-4">
                  <div className="inline-flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/40 rounded-full w-28 h-28 mx-auto">
                    <span className="text-xl font-black font-mono text-slate-800 dark:text-white">{duplicates.percentage}%</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Ratio</span>
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Duplicate Rows: {duplicates.count}</h5>
                    <p className="text-[10px] text-slate-400 mt-1">Acceptable threshold is &lt; 1%. High duplicate ratio impacts forecast slope accuracy.</p>
                  </div>
                </div>
              </div>

              {/* Correlations Card */}
              <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Variable Correlation</h4>
                  <TrendingUp className="w-4 h-4 text-violet-500" />
                </div>
                <p className="text-[11px] text-slate-400">Strongest Pearson correlations across numeric columns.</p>

                {correlation.length === 0 ? (
                  <p className="text-xs text-slate-400 pt-2">Not enough numeric columns to compute correlations.</p>
                ) : (
                  <div className="space-y-3 pt-2 max-h-64 overflow-y-auto">
                    {correlation.map((corr, idx) => {
                      const absoluteVal = Math.abs(corr.value) * 100;
                      return (
                        <div key={idx} className="space-y-1 text-xs">
                          <div className="flex justify-between font-semibold gap-2">
                            <span className="text-slate-600 dark:text-slate-400 truncate">{corr.x} ↔ {corr.y}</span>
                            <span className={`flex-shrink-0 ${corr.value > 0 ? 'text-emerald-500 font-mono' : 'text-rose-500 font-mono'}`}>
                              {corr.value > 0 ? '+' : ''}{corr.value}
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-900 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${corr.value > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{ width: `${absoluteVal}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // History Logs Tab (representing /history/ endpoint)
  if (activeTab === 'history') {

    const typeFilters = [
      { id: 'all', label: 'All' },
      { id: 'upload', label: 'Upload' },
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'forecast', label: 'Forecast' },
      { id: 'chat', label: 'Chat' },
      { id: 'export', label: 'Export' },
      { id: 'delete', label: 'Delete' },
      { id: 'auth', label: 'Auth' }
    ];

    const countByType = (t) => history.filter(l => l.type === t).length;

    return (
      <div id="history-tab-panel" className="space-y-6 animate-in fade-in duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display tracking-tight">Operation History Logs</h3>
            <p className="text-xs text-slate-500 mt-0.5">Audit trail of uploads, dashboards, forecasts, AI chats, exports, and deletions.</p>
          </div>
          <button
            onClick={handleExportHistoryCsv}
            className="px-3.5 py-2 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 transition-colors cursor-pointer flex items-center gap-1.5 flex-shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Total Events</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{history.length}{history.length >= 500 ? '+' : ''}</p>
          </div>
          <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Forecast Runs</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{countByType('forecast')}</p>
          </div>
          <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">AI Queries</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{countByType('chat')}</p>
          </div>
          <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Uploads</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{countByType('upload')}</p>
          </div>
        </div>

        <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">

          {/* Search + filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search history..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none transition-all"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {typeFilters.map(f => (
                <button
                  key={f.id}
                  onClick={() => setHistoryFilterType(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide transition-colors ${
                    historyFilterType === f.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-b border-slate-100 dark:border-slate-900 pb-1" />

          {historyLogsError && (
            <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {historyLogsError}
            </div>
          )}

          {loadingHistory && (
            <p className="text-xs text-slate-400 text-center py-6">Loading history…</p>
          )}

          {!loadingHistory && !historyLogsError && visibleHistory.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-6">No matching history events.</p>
          )}

          {/* Timeline */}
          {!loadingHistory && visibleHistory.length > 0 && (
            <div className="space-y-1">
              {visibleHistory.map((log, idx) => {
                const { Icon, color } = historyTypeIcon(log.type);
                const timeLabel = log.time
                  ? new Date(log.time).toLocaleString(undefined, {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                    })
                  : '—';
                return (
                  <div key={log.id ?? idx} className="flex items-start gap-3 py-3 border-b border-dashed border-slate-100 dark:border-slate-900 last:border-0">
                    <div className={`mt-0.5 flex-shrink-0 ${color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">{log.action}</h5>
                        <span className={`flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide ${
                          log.status === 'Success'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        }`}>
                          {log.status === 'Success' ? '✓' : '✕'} {log.status}
                        </span>
                      </div>
                      {log.description && (
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">{log.description}</p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-1">{timeLabel} • {log.user}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Saved Reports Tab
  if (activeTab === 'reports') {

    const formatDate = (iso) => iso
      ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—';

    return (
      <div id="reports-tab-panel" className="space-y-6 animate-in fade-in duration-200">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display tracking-tight">Saved Reports</h3>
            <p className="text-xs text-slate-500 mt-0.5">Every completed forecast, saved automatically — no manual save step.</p>
          </div>
          <button
            onClick={loadReports}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 flex-shrink-0"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Stats header */}
        {reportStats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Total Reports</span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{reportStats.total_reports}</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Forecast Models</span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{reportStats.distinct_models}</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">CSV Files</span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{reportStats.csv_files}</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Storage Used</span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{reportStats.storage_mb} MB</p>
            </div>
          </div>
        )}

        {/* Search + filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Search reports..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none transition-all"
            />
          </div>
          <select
            value={reportDatasetFilter}
            onChange={(e) => setReportDatasetFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 outline-none"
          >
            <option value="all">All Datasets</option>
            {reportDatasetOptions.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={reportModelFilter}
            onChange={(e) => setReportModelFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 outline-none"
          >
            <option value="all">All Models</option>
            {reportModelOptions.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        {reportsError && (
          <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
            {reportsError}
          </div>
        )}

        {/* Empty state */}
        {!loadingReports && !reportsError && reports.length === 0 && (
          <div className="p-12 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl flex flex-col items-center text-center gap-3">
            <BarChart3 className="w-10 h-10 text-slate-300 dark:text-slate-700" />
            <div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No reports generated yet.</p>
              <p className="text-xs text-slate-400 mt-1">Run your first forecast to automatically create a downloadable report.</p>
            </div>
            <button
              onClick={onGoToForecasts}
              className="mt-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-bold shadow-md hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer"
            >
              Generate Forecast
            </button>
          </div>
        )}

        {/* Report cards */}
        {visibleReports.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleReports.map((r) => (
              <div key={r.id} className="p-5 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white truncate">{r.title}</h5>
                  </div>
                  <button
                    onClick={() => handleRenameReport(r.id, r.title)}
                    disabled={renamingReportId === r.id}
                    className="p-1 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 flex-shrink-0"
                    title="Rename"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Dataset</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate block">{r.dataset}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Model</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{r.model || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Target</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate block">{r.target || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Forecast</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{r.forecast_days ? `${r.forecast_days} Days` : '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Accuracy</span>
                    <span className="font-semibold text-emerald-500">{r.accuracy != null ? `${r.accuracy}%` : '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wide">Created</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{formatDate(r.created_at)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-900">
                  <button
                    onClick={() => handleOpenReportPreview(r.id)}
                    className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 transition-colors cursor-pointer"
                  >
                    View
                  </button>
                  <a
                    href={`${getBackendUrl()}${r.download_csv}`}
                    className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> CSV
                  </a>
                  <span
                    title="Not implemented yet"
                    className="px-3 py-1.5 border border-slate-100 dark:border-slate-900 rounded-lg text-[11px] font-bold text-slate-300 dark:text-slate-700 cursor-not-allowed"
                  >
                    Excel (Soon)
                  </span>
                  <span
                    title="Not implemented yet"
                    className="px-3 py-1.5 border border-slate-100 dark:border-slate-900 rounded-lg text-[11px] font-bold text-slate-300 dark:text-slate-700 cursor-not-allowed"
                  >
                    PDF (Soon)
                  </span>
                  <button
                    onClick={() => handleDeleteReport(r.id)}
                    className="ml-auto px-3 py-1.5 border border-slate-200 dark:border-slate-800 hover:border-rose-500 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Preview modal */}
        {(previewReport || loadingPreview) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setPreviewReport(null)}>
            <div
              className="bg-white dark:bg-slate-950 rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              {loadingPreview && !previewReport ? (
                <p className="text-xs text-slate-400 text-center py-10">Loading preview…</p>
              ) : previewReport && (
                <>
                  <div className="flex items-start justify-between">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{previewReport.title}</h3>
                    <button onClick={() => setPreviewReport(null)} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div><span className="text-slate-400 block text-[10px] uppercase">Dataset</span><span className="font-semibold text-slate-700 dark:text-slate-300">{previewReport.dataset}</span></div>
                    <div><span className="text-slate-400 block text-[10px] uppercase">Model</span><span className="font-semibold text-slate-700 dark:text-slate-300">{previewReport.model}</span></div>
                    <div><span className="text-slate-400 block text-[10px] uppercase">Target</span><span className="font-semibold text-slate-700 dark:text-slate-300">{previewReport.target}</span></div>
                    <div><span className="text-slate-400 block text-[10px] uppercase">Horizon</span><span className="font-semibold text-slate-700 dark:text-slate-300">{previewReport.forecast_days} Days</span></div>
                    <div><span className="text-slate-400 block text-[10px] uppercase">Accuracy</span><span className="font-semibold text-emerald-500">{previewReport.accuracy}%</span></div>
                    <div><span className="text-slate-400 block text-[10px] uppercase">MAPE</span><span className="font-semibold text-slate-700 dark:text-slate-300">{previewReport.mape}%</span></div>
                  </div>

                  {(previewReport.historicalData?.length > 0 || previewReport.forecastData?.length > 0) && (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={[
                            ...(previewReport.historicalData || []).map(pt => ({ date: pt.date, historical: pt.value })),
                            ...(previewReport.forecastData || []).map(pt => ({ date: pt.date, forecast: pt.value }))
                          ]}
                          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#fff', fontSize: '11px' }} />
                          <Legend wrapperStyle={{ fontSize: '10px' }} />
                          <Area type="monotone" dataKey="historical" name="Historical" stroke="#3b82f6" strokeWidth={2} fill="#3b82f6" fillOpacity={0.1} connectNulls />
                          <Area type="monotone" dataKey="forecast" name="Forecast" stroke="#10b981" strokeWidth={2} fill="#10b981" fillOpacity={0.1} connectNulls />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {previewReport.aiInsights && (
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide mb-2">AI Insights</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">{previewReport.aiInsights}</p>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <a
                      href={`${getBackendUrl()}${previewReport.download_csv}`}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download CSV
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Settings Tab
  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionMessage('');
    setConnectionSuccess(null);
    const startedAt = performance.now();
    try {
      setBackendUrl(backendUrlInput);
      const res = await checkBackendStatus();
      const latencyMs = Math.round(performance.now() - startedAt);
      if (res.connected) {
        setConnectionSuccess(true);
        setConnectionMessage('Successfully connected to FastAPI Backend!');
        setHealthInfo({ ...res, latencyMs, checkedAt: new Date() });
      } else {
        setConnectionSuccess(false);
        setConnectionMessage('Failed to connect. Please ensure your backend is active at ' + backendUrlInput);
        setHealthInfo(null);
      }
    } catch (err) {
      setConnectionSuccess(false);
      setConnectionMessage('Network Connection Refused');
      setHealthInfo(null);
    } finally {
      setTestingConnection(false);
    }
  };

  const handleClearForecastCache = async () => {
    setMaintenanceBusy('cache');
    setMaintenanceMessage('');
    try {
      const res = await clearDataframeCache();
      setMaintenanceMessage(res.message || 'Cache cleared.');
    } catch (err) {
      setMaintenanceMessage(err.message || 'Unable to clear cache.');
    } finally {
      setMaintenanceBusy('');
    }
  };

  const handleExportSystemLogs = async () => {
    setMaintenanceBusy('logs');
    setMaintenanceMessage('');
    try {
      const logs = await fetchHistoryLogs({});
      if (!logs.length) {
        setMaintenanceMessage('No history logs to export.');
        return;
      }
      const rows = [
        ['Time', 'Action', 'Type', 'Status', 'Description', 'User'],
        ...logs.map(l => [l.time, l.action, l.type, l.status, l.description, l.user])
      ];
      const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'system_logs.csv';
      a.click();
      URL.revokeObjectURL(url);
      setMaintenanceMessage(`Exported ${logs.length} log entries.`);
    } catch (err) {
      setMaintenanceMessage(err.message || 'Unable to export logs.');
    } finally {
      setMaintenanceBusy('');
    }
  };

  const handleDeleteAllDatasets = async () => {
    if (!window.confirm('This permanently deletes every dataset and its forecasts. This cannot be undone. Continue?')) return;
    if (!window.confirm('Are you absolutely sure? Type OK to confirm this is really what you want.')) return;

    setMaintenanceBusy('deleteAll');
    setMaintenanceMessage('');
    try {
      const datasets = await fetchDatasets();
      for (const d of (datasets || [])) {
        await deleteDataset(d.id).catch(() => {});
      }
      setMaintenanceMessage(`Deleted ${datasets?.length || 0} dataset(s).`);
      onUpdateDatabase(null);
    } catch (err) {
      setMaintenanceMessage(err.message || 'Unable to delete all datasets.');
    } finally {
      setMaintenanceBusy('');
    }
  };

  return (
    <div id="settings-tab-panel" className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white font-display tracking-tight">System & Account Settings</h3>
        <p className="text-xs text-slate-500 mt-0.5">Manage integration pipelines, backend FastAPI servers, credentials, and API connections.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* API Backend Integration Settings Card */}
        <div className="lg:col-span-2 p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-blue-500" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">FastAPI Backend Connector</h4>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Configure the host URL of your Python ASGI FastAPI backend service to trigger real SARIMAX pipelines, correlation calculations, and load active data models.
          </p>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Backend Service URL</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={backendUrlInput}
                  onChange={(e) => setBackendUrlInput(e.target.value)}
                  placeholder="http://localhost:8000"
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/40 focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition-all"
                />
                <button
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {testingConnection ? 'Testing...' : 'Test connection'}
                </button>
              </div>
            </div>

            {connectionMessage && (
              <div className={`p-4 rounded-xl border text-xs font-medium flex gap-2.5 items-center ${
                connectionSuccess 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300' 
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-800 dark:text-rose-300'
              }`}>
                {connectionSuccess ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                <span>{connectionMessage}</span>
              </div>
            )}

            {/* Real backend status detail */}
            {healthInfo && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Status</span>
                  <span className="text-xs font-bold text-emerald-500">🟢 {healthInfo.status}</span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Version</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">v{healthInfo.version}</span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Latency</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{healthInfo.latencyMs} ms</span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Database</span>
                  <span className={`text-xs font-bold ${healthInfo.database?.connected ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {healthInfo.database?.connected ? '🟢 Connected' : '🔴 Disconnected'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl col-span-2 sm:col-span-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Last Checked</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{healthInfo.checkedAt?.toLocaleTimeString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* Database section */}
          <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-500" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Database</h4>
            </div>
            {loadingDatasetDetail ? (
              <p className="text-xs text-slate-400">Loading dataset info…</p>
            ) : datasetDetail ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div><span className="text-slate-400 block text-[10px] uppercase">Type</span><span className="font-bold text-slate-800 dark:text-slate-200">{datasetDetail.type}</span></div>
                <div className="col-span-2"><span className="text-slate-400 block text-[10px] uppercase">Current Dataset</span><span className="font-bold text-slate-800 dark:text-slate-200 truncate block">{datasetDetail.name}</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Rows</span><span className="font-bold text-slate-800 dark:text-slate-200">{datasetDetail.rows?.toLocaleString()}</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Columns</span><span className="font-bold text-slate-800 dark:text-slate-200">{datasetDetail.columns?.length}</span></div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No dataset connected yet. Upload a file or connect a database from the sidebar.</p>
            )}
            <p className="text-[10px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              "Connect MySQL" isn't implemented yet — only file-based datasets (CSV/Excel) are functional today.
            </p>
          </div>

          {/* System Information */}
          <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">System Information</h4>
            {healthInfo?.system ? (
              <div className="grid grid-cols-2 gap-y-2 text-xs">
                <div><span className="text-slate-400 block text-[10px] uppercase">Version</span><span className="font-bold text-slate-800 dark:text-slate-200">{healthInfo.version}</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Backend</span><span className="font-bold text-slate-800 dark:text-slate-200">FastAPI</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Python</span><span className="font-bold text-slate-800 dark:text-slate-200">{healthInfo.system.python}</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Pandas</span><span className="font-bold text-slate-800 dark:text-slate-200">{healthInfo.system.pandas}</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Database</span><span className="font-bold text-slate-800 dark:text-slate-200">MySQL</span></div>
                <div><span className="text-slate-400 block text-[10px] uppercase">Uptime</span><span className="font-bold text-slate-800 dark:text-slate-200">{Math.floor((healthInfo.system.uptimeSeconds || 0) / 60)} min</span></div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Connect to the backend to see live system info.</p>
            )}
          </div>
        </div>

        {/* User profile & configurations column */}
        <div className="space-y-6">
          {/* Profile Card — real user data, not a fake name/role */}
          <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Account</h4>
            
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg flex-shrink-0">
                {(user?.username || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h5 className="text-sm font-bold text-slate-850 dark:text-white truncate">{user?.username || 'Unknown user'}</h5>
                {user?.createdAt && (
                  <p className="text-xs text-slate-400 font-medium mt-0.5">
                    Member since {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Theme */}
          <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Appearance</h4>
            <div className="flex gap-2">
              <button
                onClick={() => setDarkMode(false)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${!darkMode ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-900 text-slate-500'}`}
              >
                ☀ Light
              </button>
              <button
                onClick={() => setDarkMode(true)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${darkMode ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-900 text-slate-500'}`}
              >
                🌙 Dark
              </button>
              <button
                onClick={() => setDarkMode(window.matchMedia('(prefers-color-scheme: dark)').matches)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                title="Applies your OS preference once — not continuously synced"
              >
                🖥 System
              </button>
            </div>
          </div>

          {/* Maintenance */}
          <div className="p-6 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-display">Maintenance</h4>

            {maintenanceMessage && (
              <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-900/40 rounded-lg px-3 py-2">{maintenanceMessage}</p>
            )}

            <button
              onClick={handleClearForecastCache}
              disabled={maintenanceBusy === 'cache'}
              className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors disabled:opacity-60"
            >
              {maintenanceBusy === 'cache' ? 'Clearing…' : 'Clear Forecast Cache'}
            </button>

            <button
              onClick={handleExportSystemLogs}
              disabled={maintenanceBusy === 'logs'}
              className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors disabled:opacity-60"
            >
              {maintenanceBusy === 'logs' ? 'Exporting…' : 'Export System Logs (Audit Trail)'}
            </button>

            <div className="pt-3 mt-1 border-t border-rose-100 dark:border-rose-900/30">
              <p className="text-[10px] font-bold text-rose-500 uppercase tracking-wide mb-2">Danger Zone</p>
              <button
                onClick={handleDeleteAllDatasets}
                disabled={maintenanceBusy === 'deleteAll'}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-60"
              >
                {maintenanceBusy === 'deleteAll' ? 'Deleting…' : 'Delete All Datasets'}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}