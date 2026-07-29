import os
from typing import Dict, Any, List
from app.core.config import settings

# Handle conditional imports of LLM SDKs
try:
    from groq import Groq
except ImportError:
    Groq = None

try:
    import google.generativeai as genai
except ImportError:
    genai = None

class LLMService:
    """
    Manages Groq and Google Gemini LLM API interactions.
    Provides automated executive summaries, model comparison, and actionable strategic insights
    from forecast outputs without requiring manual user questioning, supporting seamless fallbacks.
    """
    
    @classmethod
    def _generate_completion(cls, prompt: str, system_prompt: str = "You are an expert business and forecast analyst.") -> str:
        """
        Helper method that attempts generation with Groq, falls back to Google Gemini, 
        and provides robust error recovery if both are unavailable.
        """
        # 1. Attempt Groq Generation
        groq_key = settings.GROQ_API_KEY or os.getenv("GROQ_API_KEY", "")
        if Groq is not None and groq_key:
            try:
                print("Attempting LLM generation via Groq...")
                client = Groq(api_key=groq_key)
                models_to_try = [
                    "llama-3.3-70b-versatile",
                    "llama3-70b-8192",
                    "llama-3.3-8b-instant",
                    "mixtral-8x7b-32768"
                ]
                for model in models_to_try:
                    try:
                        chat_completion = client.chat.completions.create(
                            messages=[
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": prompt}
                            ],
                            model=model,
                            temperature=0.3,
                            max_tokens=2048
                        )
                        return chat_completion.choices[0].message.content
                    except Exception as ex:
                        print(f"Groq model {model} failed: {str(ex)}")
                        continue
            except Exception as e:
                print(f"Groq setup failed: {str(e)}")

        # 2. Fallback to Google Gemini
        gemini_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")
        if genai is not None and gemini_key:
            try:
                print("Attempting LLM generation via Google Gemini...")
                genai.configure(api_key=gemini_key)
                # Use gemini-1.5-flash as the standard, robust model
                model = genai.GenerativeModel(
                    "gemini-1.5-flash",
                    system_instruction=system_prompt
                )
                response = model.generate_content(
                    prompt,
                    generation_config={"temperature": 0.3, "max_output_tokens": 2048}
                )
                return response.text
            except Exception as e:
                print(f"Gemini generation failed: {str(e)}")

        # 3. If both APIs are unavailable, raise a clear error to activate localized analytics report
        raise ValueError("Neither GROQ_API_KEY nor GEMINI_API_KEY is configured or valid.")

    @classmethod
    def generate_executive_briefing(cls, forecast_result: Dict[str, Any], dataset_name: str) -> str:
        """
        Analyzes numerical forecasting results, winning model classes, and parameters, 
        and produces a concise executive strategic briefing in Markdown format using Groq or Gemini.
        """
        # Gather statistical metrics
        best_model = forecast_result.get("bestModelName", "AutoML Champion")
        target_col = forecast_result.get("targetCol", "Target")
        hist_len = len(forecast_result.get("historicalData", []))
        fut_len = len(forecast_result.get("forecastData", []))
        
        hist_vals = [pt["value"] for pt in forecast_result.get("historicalData", [])]
        fut_vals = [pt["value"] for pt in forecast_result.get("forecastData", [])]
        
        avg_hist = sum(hist_vals) / len(hist_vals) if hist_vals else 0
        avg_fut = sum(fut_vals) / len(fut_vals) if fut_vals else 0
        growth = ((avg_fut - avg_hist) / avg_hist * 100) if avg_hist else 0
        
        max_fut = max(fut_vals) if fut_vals else 0
        min_fut = min(fut_vals) if fut_vals else 0
        
        models_info = []
        for m in forecast_result.get('models', []):
            if m.get('is_available', True):
                models_info.append(
                    f"- {m.get('modelName')}: MAPE = {m.get('mape') or 'N/A'}%, R² = {m.get('r2') or 'N/A'}, Suitability Score = {m.get('suitabilityScore') or 'N/A'}/100"
                )
        models_comparison_str = "\n".join(models_info)

        prompt = f"""
        You are an expert business intelligence consultant, executive strategist, and data scientist.
        Review the following automated forecasting results and generate a premium Executive Strategic Briefing.
        
        DATASET METRICS:
        - Dataset Name: {dataset_name}
        - Forecast Variable (Target): {target_col}
        - Historical Data Points: {hist_len}
        - Forecast Horizon (Steps): {fut_len}
        - Selected Champion ML Model: {best_model}
        
        STATISTICAL FORECAST SUMMARY:
        - Historical Baseline Average: {avg_hist:.2f}
        - Projected Future Average: {avg_fut:.2f}
        - Forecast Directional Shift (Growth/Decline): {growth:+.2f}%
        - Projected Peak Value: {max_fut:.2f}
        - Projected Low Value: {min_fut:.2f}
        
        AUTOMATED MODEL EVALUATIONS COMPLETED:
        {models_comparison_str}
        
        REQUIREMENTS FOR THE BRIEFING:
        1. Be SHORT. Total length under 100 words. This is read in a dashboard card, not a report — every sentence must earn its place.
        2. Plain text only, no markdown bold/asterisks (this isn't rendered as markdown in the UI). Use these exact section labels, each on its own line, followed by 1 short sentence or up to 2 short bullet points — not full paragraphs:
           Summary: one sentence on the overall trend.
           Why {best_model} Won: one sentence citing its MAPE/R² edge over the runner-up.
           Recommendation: one specific, actionable next step (inventory, capacity, pricing, etc.) tied to the {growth:+.2f}% shift.
        3. No filler phrases ("In today's dynamic business landscape", "It is important to note", etc.) — state the number and the action directly.
        """
        
        system_prompt = "You are a Senior Business Analyst writing a short, scannable dashboard summary — not a report. Be direct and brief."

        try:
            return cls._generate_completion(prompt, system_prompt)
        except Exception as e:
            print(f"AI briefing failed: {str(e)}. Using safe local analytical fallback report.")
            # Safe local fallback report — short and plain text, matching
            # the concise style requested from the LLM above.
            direction = "up" if growth >= 0 else "down"
            return (
                f"Summary: {target_col} is projected to trend {direction} {abs(growth):.1f}% "
                f"over the next {fut_len} periods (avg {avg_fut:,.2f} vs {avg_hist:,.2f} historically).\n"
                f"Why {best_model} Won: selected as the best-fit AutoML model for {dataset_name} "
                f"based on backtested accuracy across {hist_len} historical points.\n"
                f"Recommendation: {'increase' if growth >= 0 else 'reduce'} inventory/capacity buffers "
                f"toward the projected peak of {max_fut:,.2f} and low of {min_fut:,.2f}."
            )

    @classmethod
    def answer_user_query(cls, query_text: str, forecast_result: Dict[str, Any]) -> str:
        """
        Answers conversational inquiries about prediction points, metrics, or 
        business impact if invoked programmatically using the Groq or Gemini API keys.
        """
        best_model = forecast_result.get("bestModelName", "AutoML Model")
        target_col = forecast_result.get("targetCol", "Target")
        hist_pts = forecast_result.get("historicalData", [])
        forecast_pts = forecast_result.get("forecastData", [])
        
        sample_hist = hist_pts[-15:] if len(hist_pts) > 15 else hist_pts
        sample_fut = forecast_pts[:20] if len(forecast_pts) > 20 else forecast_pts
        
        prompt = f"""
        You are a helpful Conversational Forecast Analyst. Answer the user's business query using the prediction data context below.
        
        CURRENT CONTEXT:
        - Target Variable: {target_col}
        - Winning Model Class: {best_model}
        - Last 15 Historical Actuals: {str(sample_hist)}
        - First 20 Forecast Predictions: {str(sample_fut)}
        
        USER QUESTION:
        "{query_text}"
        
        INSTRUCTIONS:
        1. Formulate a friendly, direct, professional answer.
        2. Ground your response heavily in the numbers provided. Use specific forecasted dates, target values, or trend directions.
        3. Keep the answer concise (2-3 short paragraphs), conversational, and free of technical jargon.
        """
        
        system_prompt = "You are a helpful business analytics partner assisting a team with historical and future prediction data."

        try:
            return cls._generate_completion(prompt, system_prompt)
        except Exception as e:
            print(f"Conversational LLM failed: {str(e)}. Using safe local fallback parser.")
            # Local smart answer based on keywords
            query_lower = query_text.lower()
            hist_vals = [pt["value"] for pt in hist_pts]
            fut_vals = [pt["value"] for pt in forecast_pts]
            
            avg_hist = sum(hist_vals) / len(hist_vals) if hist_vals else 0
            avg_fut = sum(fut_vals) / len(fut_vals) if fut_vals else 0
            
            if "peak" in query_lower or "max" in query_lower or "high" in query_lower:
                max_val = max(fut_vals) if fut_vals else 0
                return f"Based on the forecast models, the projected maximum peak value for **{target_col}** will be **{max_val:,.2f}**. This represents an important milestone for operational planning."
            elif "low" in query_lower or "min" in query_lower or "bottom" in query_lower:
                min_val = min(fut_vals) if fut_vals else 0
                return f"Based on our AutoML predictions, the lowest projected value for **{target_col}** in the future horizon will be **{min_val:,.2f}**. Make sure to buffer inventory or resources accordingly."
            elif "average" in query_lower or "mean" in query_lower:
                return f"The historical average is **{avg_hist:,.2f}**, and the projected future average is predicted to be **{avg_fut:,.2f}**, showing a change of **{((avg_fut-avg_hist)/avg_hist*100):+.2f}%**."
            else:
                return f"Based on the AutoML analysis, the champion model **{best_model}** predicts a future average value of **{avg_fut:,.2f}** for **{target_col}** (compared to a historical baseline of **{avg_hist:,.2f}**)."