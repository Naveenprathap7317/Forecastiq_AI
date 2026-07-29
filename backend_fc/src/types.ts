export interface DatasetSummary {
  id: string;
  name: string;
  rowCount: number;
  columns: string[];
  columnTypes: Record<string, 'date' | 'numeric' | 'categorical' | 'unknown'>;
  missingValues: Record<string, number>;
  detectedDateCol: string;
  detectedTargetCol: string;
  exogenousCols: string[];
  summaryStats: Record<string, {
    min?: number;
    max?: number;
    mean?: number;
    median?: number;
    stdDev?: number;
    uniqueCount?: number;
  }>;
  previewRows: Record<string, any>[];
  qualityScore: number; // 0 to 100
  validationErrors: string[];
}

export interface ModelEvaluation {
  modelName: string;
  mae: number;
  rmse: number;
  mape: number; // in %
  wape: number; // in %
  r2: number;
  suitabilityScore: number; // 0 to 100 based on validation analysis
  description: string;
  advantages: string[];
}

export interface ForecastPoint {
  date: string;
  value: number;
  confidenceLower: number;
  confidenceUpper: number;
  modelName: string;
}

export interface HistoricalPoint {
  date: string;
  value: number;
  [key: string]: any;
}

export interface ForecastResult {
  datasetId: string;
  datasetName: string;
  dateCol: string;
  targetCol: string;
  bestModelName: string;
  models: ModelEvaluation[];
  historicalData: HistoricalPoint[];
  forecastData: ForecastPoint[];
  characteristics: {
    seasonalityDetected: boolean;
    trendType: 'upward' | 'downward' | 'stable';
    dataFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'unknown';
    exogenousFeaturesFound: string[];
    anomaliesCount: number;
  };
  aiInsights: string; // Markdown formatted business explanations and recommendations
  forecastHorizon: number;
}

export interface HistoryItem {
  id: string;
  timestamp: string;
  datasetName: string;
  targetCol: string;
  bestModel: string;
  mape: number;
  forecastHorizon: number;
}

export interface CustomQueryResponse {
  answer: string;
  chartData?: any[];
  chartConfig?: {
    type: 'line' | 'bar' | 'pie' | 'scatter';
    xKey: string;
    yKeys: string[];
  };
}
