import { GoogleGenAI } from '@google/genai';
import { ForecastPoint, ModelEvaluation } from '../../src/types.js';

// Initialize GoogleGenAI SDK safely
// Lazy initialization is recommended to prevent startup crashes when key is missing
let aiClient: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

/**
 * Generates qualitative business insights and explanation of model selection using Gemini
 */
export async function generateForecastInsights(
  datasetName: string,
  targetCol: string,
  bestModelName: string,
  bestModelStats: ModelEvaluation,
  characteristics: {
    seasonalityDetected: boolean;
    trendType: string;
    dataFrequency: string;
    exogenousFeaturesFound: string[];
    anomaliesCount: number;
  },
  historicalValues: number[],
  forecastValues: ForecastPoint[]
): Promise<string> {
  const ai = getGemini();

  const peakForecast = Math.max(...forecastValues.map(p => p.value));
  const minForecast = Math.min(...forecastValues.map(p => p.value));
  const avgForecast = forecastValues.reduce((a, b) => a + b.value, 0) / forecastValues.length;

  const prompt = `
You are a senior AI forecasting specialist and business advisor. Your goal is to analyze the following machine learning forecasting run and generate a beautiful, clean, highly informative Markdown report with business recommendations.

### Forecast Run Summary
- Dataset Name: "${datasetName}"
- Target Metric to Forecast: "${targetCol}"
- Chosen Optimal Model: "${bestModelName}"
- optimal Model Suitability Score: ${bestModelStats.suitabilityScore}/100
- Model Error Metrics: 
  * MAE (Mean Absolute Error): ${bestModelStats.mae}
  * RMSE (Root Mean Squared Error): ${bestModelStats.rmse}
  * MAPE (Mean Absolute Percentage Error): ${bestModelStats.mape}%
  * WAPE (Weighted Absolute Percentage Error): ${bestModelStats.wape}%
  * R² (R-squared) Score: ${bestModelStats.r2}

### Dataset Characteristics:
- Seasonality Pattern Detected: ${characteristics.seasonalityDetected ? 'Yes' : 'No'}
- Overall Historical Trend Type: ${characteristics.trendType}
- Data Frequency: ${characteristics.dataFrequency}
- Exogenous Context Features Included: ${characteristics.exogenousFeaturesFound.join(', ') || 'None'}
- Estimated Outliers/Anomalies Handled: ${characteristics.anomaliesCount}

### Forecast Statistics:
- Minimum Predicted ${targetCol}: ${minForecast.toFixed(2)}
- Maximum Peak Predicted ${targetCol}: ${peakForecast.toFixed(2)}
- Average Predicted ${targetCol}: ${avgForecast.toFixed(2)}

Please structure the report with the following distinct sections:
1. **Model Selection & Accuracy Explanation**: Explain why the chosen optimal model (${bestModelName}) won over other models for this specific dataset based on its characteristics (e.g. why seasonality/trends favored it). Explain what the error metrics (especially MAPE and R²) mean for the reliability of this forecast.
2. **Key Time-Series Observations**: Discuss the historical patterns found (trends, periodicity, cycles) and exogenous factors (if any).
3. **Forecast Horizon Outlook**: Analyze the future projection. Highlight any upcoming peaks, valleys, or stable periods.
4. **Actionable Business Recommendations**: Provide 3 to 4 specific, actionable, concrete business recommendations based on these predictions (e.g., inventory buffer planning, promotion schedules, supply chain adjustments, staff allocation) to optimize operations for the forecasted peak (${peakForecast.toFixed(2)}) and general trend.

Keep the tone highly professional, precise, and encouraging. Use beautiful Markdown styling (such as bullet points, bold text, and quote blocks). Avoid raw JSON or mentioning the code file.
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });
    return response.text || 'Could not generate insights.';
  } catch (err: any) {
    console.error('Error in Gemini Insights generation:', err);
    return `### AI Insights Generation Skipped (Missing/Invalid API Key)
Your forecasting calculations are complete! The **${bestModelName}** was successfully selected with an accuracy of **${(100 - bestModelStats.mape).toFixed(1)}%** (MAPE of ${bestModelStats.mape}%).

*To see complete conversational AI analysis and strategic insights, please configure your **GEMINI_API_KEY** in the AI Studio Settings.*`;
  }
}

/**
 * Chat/Query Interface: Answers user custom questions about the forecasting results
 */
export async function answerCustomQuery(
  userQuery: string,
  forecastResult: any
): Promise<string> {
  const ai = getGemini();

  const prompt = `
You are an interactive AI Business Forecasting Assistant. You are chatting with a user who uploaded the "${forecastResult.datasetName}" dataset and generated a forecast for "${forecastResult.targetCol}" using the **${forecastResult.bestModelName}** model.

Here is the forecast result context:
- Best Model: ${forecastResult.bestModelName}
- Model MAPE: ${forecastResult.bestModelName ? forecastResult.models.find((m: any) => m.modelName === forecastResult.bestModelName)?.mape : 'N/A'}%
- Frequency: ${forecastResult.characteristics.dataFrequency}
- Historical Trend: ${forecastResult.characteristics.trendType}
- Seasonality: ${forecastResult.characteristics.seasonalityDetected ? 'Yes' : 'No'}
- Exogenous Columns: ${forecastResult.characteristics.exogenousFeaturesFound.join(', ') || 'None'}
- Selected Forecast Horizon: ${forecastResult.forecastHorizon} periods
- Future forecast values: ${JSON.stringify(forecastResult.forecastData.slice(0, 10))} ... (showing first 10 values)

The user asks: "${userQuery}"

Based on the context, answer their question precisely. If they ask for future predictions, quote numbers from the future forecast data. If they ask about model details or metrics, explain them in simple business terms. Keep the response concise, under 3 paragraphs, using bullets where helpful. Avoid talking about code or internal file paths.
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });
    return response.text || 'Could not answer the query.';
  } catch (err: any) {
    console.error('Error answering custom query with Gemini:', err);
    return 'I cannot answer this query because the Gemini API is currently unavailable or the API key is not configured. Please ensure your GEMINI_API_KEY is defined in your settings.';
  }
}
