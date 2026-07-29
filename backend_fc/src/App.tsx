import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bot, 
  Brain, 
  Sparkles, 
  CheckCircle2, 
  Database, 
  LogOut,
  User,
  AlertCircle
} from 'lucide-react';
import { DatasetSummary, ForecastResult, HistoryItem } from './types.js';
import DatasetSelector from './components/DatasetSelector.js';
import ConfigurationPanel from './components/ConfigurationPanel.js';
import ModelEvaluationStats from './components/ModelEvaluationStats.js';
import ForecastCharts from './components/ForecastCharts.js';
import AIInsightsPanel from './components/AIInsightsPanel.js';
import AIChatConsole from './components/AIChatConsole.js';
import QueryHistory from './components/QueryHistory.js';
import AuthScreen from './components/AuthScreen.js';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('auth_token'));
  const [username, setUsername] = useState<string | null>(localStorage.getItem('auth_username'));

  const [csvContent, setCsvContent] = useState<string>('');
  const [datasetName, setDatasetName] = useState<string>('');
  const [selectedSummary, setSelectedSummary] = useState<DatasetSummary | null>(null);
  
  const [isTraining, setIsTraining] = useState(false);
  const [trainingStep, setTrainingStep] = useState(0);
  const [forecastResult, setForecastResult] = useState<ForecastResult | null>(null);
  
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Active UTC Clock for administrative look
  const [utcTime, setUtcTime] = useState<string>('');

  useEffect(() => {
    // Update UTC clock
    const interval = setInterval(() => {
      const now = new Date();
      setUtcTime(now.toUTCString());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [token]);

  const fetchHistory = async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch('/api/history', { headers });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      } else if (res.status === 401) {
        handleLogout();
      }
    } catch (err) {
      console.error('Failed to load history list:', err);
    }
  };

  const handleLoginSuccess = (newToken: string, newUsername: string) => {
    localStorage.setItem('auth_token', newToken);
    localStorage.setItem('auth_username', newUsername);
    setToken(newToken);
    setUsername(newUsername);
    setGlobalError(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_username');
    setToken(null);
    setUsername(null);
    setCsvContent('');
    setDatasetName('');
    setSelectedSummary(null);
    setForecastResult(null);
    setHistory([]);
  };

  const handleDatasetLoaded = (content: string, name: string, summary: DatasetSummary) => {
    setCsvContent(content);
    setDatasetName(name);
    setSelectedSummary(summary);
    setForecastResult(null); // clear old forecast when loading a new file
    setGlobalError(null);
  };

  // Automated Training Progress Steps simulation
  const loadingSteps = [
    'Parsing file structure & checking headers...',
    'Performing missing values, data type & data quality checks...',
    'Auto-detecting dates, targets, and exogenous indicators...',
    'Fitting candidate baseline trend models & SES smoothers...',
    'Calibrating Triple Exponential Smoothing (Holt-Winters)...',
    'Executing Advanced ML multi-variable lag regression...',
    'Cross-validating models, computing MAE, RMSE, MAPE, WAPE, and R²...',
    'Consulting Gemini AI analyst to generate executive strategic briefing...'
  ];

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isTraining) {
      setTrainingStep(0);
      const runStep = (step: number) => {
        if (step < loadingSteps.length) {
          timer = setTimeout(() => {
            setTrainingStep(step);
            runStep(step + 1);
          }, 1100);
        }
      };
      runStep(1);
    }
    return () => clearTimeout(timer);
  }, [isTraining]);

  const handleRunForecast = async (config: {
    dateCol: string;
    targetCol: string;
    exogenousCols: string[];
    horizon: number;
  }) => {
    if (!csvContent || !selectedSummary) return;

    setIsTraining(true);
    setGlobalError(null);
    setForecastResult(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/forecast', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          csvContent,
          dateCol: config.dateCol,
          targetCol: config.targetCol,
          exogenousCols: config.exogenousCols,
          horizon: config.horizon,
          datasetName
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || errData.error || 'Forecasting pipeline encountered an error.');
      }

      const result = await res.json();
      setForecastResult(result);
      fetchHistory(); // refresh runs log
    } catch (err: any) {
      setGlobalError(err.message || 'The model training failed. Please verify your selected column indices.');
    } finally {
      setIsTraining(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/clear-history', { 
        method: 'POST',
        headers
      });
      if (res.ok) {
        setHistory([]);
      }
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
  };

  // Export Forecast Data to local CSV file
  const handleExportCSV = () => {
    if (!forecastResult) return;

    try {
      let csv = 'Date,Forecasted_Value,Confidence_Lower,Confidence_Upper,Model_Used\n';
      forecastResult.forecastData.forEach(pt => {
        csv += `${pt.date},${pt.value},${pt.confidenceLower},${pt.confidenceUpper},"${pt.modelName}"\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `AI_Forecast_Export_${forecastResult.targetCol}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('CSV export failed:', err);
    }
  };

  return (
    <div id="ai-forecasting-app" className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30 animate-fade-in">
      
      {/* 1. TOP HEADER BRAND RAIL */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-600 rounded-xl shadow-md shadow-indigo-600/10 border border-indigo-500/50">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold text-white tracking-tight">AI Forecasting Application</h1>
              <span className="px-2 py-0.5 bg-indigo-950 border border-indigo-900 text-indigo-400 font-mono text-[9px] font-bold uppercase rounded-full">
                AutoML Engine v3.1
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Automated ML Model Optimization & Strategic Executive Business Reports</p>
          </div>
        </div>

        {/* User administrative info & controls */}
        <div className="flex items-center space-x-4 text-[10px] font-mono text-slate-500">
          <div className="hidden lg:flex flex-col text-right">
            <span>UTC TIME INDICATOR</span>
            <span className="text-slate-400">{utcTime || 'Syncing UTC...'}</span>
          </div>
          <div className="h-8 w-px bg-slate-900 hidden lg:block" />
          
          {/* Logged in indicator */}
          {username && (
            <div className="flex items-center space-x-2 bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-800">
              <User className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-slate-200 font-semibold">{username}</span>
            </div>
          )}

          {/* Logout button */}
          {token && (
            <button
              id="logout-button"
              onClick={handleLogout}
              className="flex items-center space-x-1 px-3 py-1.5 bg-rose-950/20 hover:bg-rose-950/40 text-rose-400 font-semibold rounded-lg border border-rose-900/50 cursor-pointer hover:shadow-md transition-all active:scale-[0.98]"
              title="Log out of system"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. BODY LAYOUT CONTAINER */}
      <main className="max-w-7xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT CONFIGURATION RAIL (5 COLS) */}
        <section className="lg:col-span-5 space-y-6">
          <DatasetSelector 
            onDatasetLoaded={handleDatasetLoaded}
            selectedSummary={selectedSummary}
            isLoading={isTraining}
            setIsLoading={setIsTraining}
            onError={setGlobalError}
          />

          {selectedSummary && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <ConfigurationPanel 
                summary={selectedSummary}
                onRunForecast={handleRunForecast}
                isTraining={isTraining}
              />
            </motion.div>
          )}

          <QueryHistory 
            history={history}
            onClearHistory={handleClearHistory}
          />
        </section>

        {/* RIGHT ANALYTICS RAIL (7 COLS) */}
        <section className="lg:col-span-7 space-y-6">
          <AnimatePresence mode="wait">
            
            {/* A. ERROR DISPLAY */}
            {globalError && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="p-4 bg-rose-950/20 border border-rose-900/50 rounded-xl flex items-start space-x-3 text-xs"
              >
                <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                <div>
                  <span className="font-semibold text-rose-300">Forecasting Runtime Error</span>
                  <p className="text-rose-400 mt-0.5 leading-relaxed">{globalError}</p>
                </div>
              </motion.div>
            )}

            {/* B. ML AutoML SKELETON LOADING VIEW */}
            {isTraining && (
              <motion.div
                key="loading-skeleton"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="bg-slate-900 border border-slate-800 rounded-xl p-8 space-y-6 text-center shadow-lg"
              >
                <div className="flex flex-col items-center justify-center space-y-4">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-indigo-900/30 border-t-indigo-500 rounded-full animate-spin" />
                    <Sparkles className="w-6 h-6 text-indigo-400 animate-pulse absolute top-5 left-5" />
                  </div>
                  <div>
                    <h3 className="text-md font-semibold text-slate-100">Automated Pipeline Running</h3>
                    <p className="text-xs text-slate-400 mt-1">Deploying cross-validation benchmarks and mathematical optimizations.</p>
                  </div>
                </div>

                {/* Progress Checklist */}
                <div className="max-w-md mx-auto text-left bg-slate-950 border border-slate-800/80 p-5 rounded-xl space-y-3 font-mono text-xs">
                  {loadingSteps.map((step, idx) => {
                    const isActive = idx === trainingStep;
                    const isCompleted = idx < trainingStep;
                    return (
                      <div
                        key={idx}
                        className={`flex items-start space-x-2.5 transition-all duration-300 ${
                          isActive ? 'text-indigo-400 font-bold scale-[1.01]' :
                          isCompleted ? 'text-emerald-500 opacity-80' : 'text-slate-600'
                        }`}
                      >
                        <div className="flex-shrink-0 mt-0.5">
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 stroke-[2.5]" strokeWidth={3} />
                          ) : isActive ? (
                            <div className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-slate-700 bg-slate-900" />
                          )}
                        </div>
                        <span className="leading-tight">{step}</span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* C. ACTIVE ANALYTICS RESULTS VIEW */}
            {forecastResult && !isTraining && (
              <motion.div
                key="results-panel"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                <ModelEvaluationStats 
                  models={forecastResult.models}
                  bestModelName={forecastResult.bestModelNameName || forecastResult.bestModelName}
                />

                <ForecastCharts 
                  historicalData={forecastResult.historicalData}
                  forecastData={forecastResult.forecastData}
                  dateCol={forecastResult.dateCol}
                  targetCol={forecastResult.targetCol}
                  bestModelName={forecastResult.bestModelNameName || forecastResult.bestModelName}
                />

                <AIInsightsPanel 
                  insights={forecastResult.aiInsights}
                  datasetName={forecastResult.datasetName}
                  onExportCSV={handleExportCSV}
                />

                <AIChatConsole 
                  forecastResult={forecastResult}
                />
              </motion.div>
            )}

            {/* D. EMPTY WELCOME LANDING STATE */}
            {!forecastResult && !isTraining && (
              <motion.div
                key="empty-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="border border-dashed border-slate-800 bg-slate-900/10 rounded-2xl p-12 text-center h-[520px] flex flex-col items-center justify-center space-y-4"
              >
                <div className="p-4 bg-slate-900 border border-slate-800 rounded-full text-indigo-400 shadow-md">
                  <Bot className="w-10 h-10 animate-bounce" />
                </div>
                <div className="max-w-sm">
                  <h3 className="text-md font-semibold text-slate-200">Awaiting Pipeline Activation</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Upload your custom CSV file or pick one of the preloaded operational datasets. Configure your modeling objectives and launch the AutoML trainer.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>
    </div>
  );
}
