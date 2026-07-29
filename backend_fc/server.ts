import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { SAMPLES } from './server/data/samples.js';
import { analyzeDataset, parseCSV, runAutoForecast } from './server/services/forecasting.js';
import { generateForecastInsights, answerCustomQuery } from './server/services/gemini.js';
import { HistoryItem } from './src/types.js';

// Load environment variables
dotenv.config();

const PORT = 3000;
const HISTORY_FILE = path.join(process.cwd(), 'history.json');

// Helper to load history safely
function loadHistory(): HistoryItem[] {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const content = fs.readFileSync(HISTORY_FILE, 'utf-8');
      return JSON.parse(content) as HistoryItem[];
    }
  } catch (err) {
    console.error('Failed to read history.json:', err);
  }
  return [];
}

// Helper to save history safely
function saveHistory(history: HistoryItem[]) {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write history.json:', err);
  }
}

async function startServer() {
  const app = express();

  // Allow larger payloads for CSV text uploads
  app.use(express.json({ limit: '25mb' }));

  // --- API ROUTERS ---

  // 1. Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
  });

  // 2. Get preloaded sample datasets
  app.get('/api/samples', (req, res) => {
    const list = SAMPLES.map(s => ({
      id: s.id,
      name: s.name,
      description: s.description,
      previewLength: s.csvContent.split('\n').length - 1
    }));
    res.json(list);
  });

  // 3. Load sample dataset CSV text
  app.get('/api/samples/:id', (req, res) => {
    const sample = SAMPLES.find(s => s.id === req.params.id);
    if (!sample) {
      res.status(404).json({ error: 'Sample dataset not found.' });
      return;
    }
    res.json({ csvContent: sample.csvContent, name: sample.name });
  });

  // 4. Upload and validate/analyze CSV raw content
  app.post('/api/upload-csv', (req, res) => {
    const { filename, csvContent } = req.body;
    if (!csvContent) {
      res.status(400).json({ error: 'No CSV content provided.' });
      return;
    }

    try {
      const rows = parseCSV(csvContent);
      if (rows.length === 0) {
        res.status(400).json({ error: 'The uploaded file is empty or could not be parsed as a valid CSV.' });
        return;
      }

      const summary = analyzeDataset(filename || 'uploaded_data.csv', rows);
      res.json(summary);
    } catch (err: any) {
      console.error('Error analyzing CSV:', err);
      res.status(500).json({ error: `An error occurred during dataset analysis: ${err.message}` });
    }
  });

  // 5. Run Auto-Forecast Engine and compare multiple models
  app.post('/api/forecast', async (req, res) => {
    const { csvContent, dateCol, targetCol, exogenousCols, horizon, datasetName } = req.body;

    if (!csvContent || !dateCol || !targetCol) {
      res.status(400).json({ error: 'Missing required parameters: csvContent, dateCol, and targetCol.' });
      return;
    }

    try {
      const rows = parseCSV(csvContent);
      if (rows.length === 0) {
        res.status(400).json({ error: 'The dataset has no rows to forecast.' });
        return;
      }

      // 1. Run quantitative forecasts (models training + validation comparison + future forecast generation)
      const forecastResultRaw = runAutoForecast(
        rows,
        dateCol,
        targetCol,
        exogenousCols || [],
        Number(horizon) || 30,
        datasetName || 'Dataset'
      );

      // 2. Extract best model details for Gemini
      const bestModelStats = forecastResultRaw.models.find(m => m.modelName === forecastResultRaw.bestModelName)!;
      const actualValuesOnly = forecastResultRaw.historicalData.map(d => d.value);

      // 3. Generate qualitative insights using Gemini-3.5-flash
      const aiInsights = await generateForecastInsights(
        datasetName || 'Dataset',
        targetCol,
        forecastResultRaw.bestModelName,
        bestModelStats,
        forecastResultRaw.characteristics,
        actualValuesOnly,
        forecastResultRaw.forecastData
      );

      const finalResult = {
        ...forecastResultRaw,
        aiInsights
      };

      // 4. Save to Query History
      const history = loadHistory();
      const newHistoryItem: HistoryItem = {
        id: 'hist-' + Date.now().toString(),
        timestamp: new Date().toISOString(),
        datasetName: datasetName || 'Dataset',
        targetCol,
        bestModel: forecastResultRaw.bestModelName,
        mape: bestModelStats.mape,
        forecastHorizon: Number(horizon) || 30
      };
      
      // Keep history capped at 50 runs
      const updatedHistory = [newHistoryItem, ...history].slice(0, 50);
      saveHistory(updatedHistory);

      res.json(finalResult);
    } catch (err: any) {
      console.error('Error running forecast pipeline:', err);
      res.status(500).json({ error: `Forecasting calculations failed: ${err.message}` });
    }
  });

  // 6. Conversational query over forecasting results
  app.post('/api/query', async (req, res) => {
    const { queryText, forecastResult } = req.body;

    if (!queryText || !forecastResult) {
      res.status(400).json({ error: 'Missing parameters: queryText or forecastResult.' });
      return;
    }

    try {
      const answer = await answerCustomQuery(queryText, forecastResult);
      res.json({ answer });
    } catch (err: any) {
      console.error('Error answering query:', err);
      res.status(500).json({ error: `AI Query failed: ${err.message}` });
    }
  });

  // 7. Retrieve historical runs
  app.get('/api/history', (req, res) => {
    res.json(loadHistory());
  });

  // 8. Clear historical runs
  app.post('/api/clear-history', (req, res) => {
    saveHistory([]);
    res.json({ success: true, message: 'Forecasting history cleared successfully.' });
  });

  // --- VITE MIDDLEWARE SETUP ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // SPA fallback
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Forecasting Server running on http://localhost:${PORT}`);
  });
}

startServer();
