import io
import datetime
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Dict, Any, Optional

from app.database import get_db, DBDataset, DBForecastSession, DBChatSession, DBUser
from app.services.forecast_service import ForecastService
from app.services.llm_service import LLMService
from app.core.auth_utils import get_current_user

router = APIRouter()

# --- DATASETS IN-MEMORY LIST ---
SAMPLES = [
  {
    "id": "product-sales-daily",
    "name": "Retail Product Sales (Daily)",
    "description": "Daily sales for a consumer retail item over 60 days, showing weekly seasonality (weekend peaks), promotions, and a positive growth trend.",
    "csvContent": """Date,Sales,Price,Promo,Category
2026-05-01,152,14.99,false,Electronics
2026-05-02,234,14.99,false,Electronics
2026-05-03,260,14.99,false,Electronics
2026-05-04,130,14.99,false,Electronics
2026-05-05,145,14.99,false,Electronics
2026-05-06,160,14.99,false,Electronics
2026-05-07,185,14.99,false,Electronics
2026-05-08,198,14.99,false,Electronics
2026-05-09,285,12.99,true,Electronics
2026-05-10,310,12.99,true,Electronics
2026-05-11,142,14.99,false,Electronics
2026-05-12,156,14.99,false,Electronics
2026-05-13,172,14.99,false,Electronics
2026-05-14,195,14.99,false,Electronics
2026-05-15,220,14.99,false,Electronics
2026-05-16,305,14.99,false,Electronics
2026-05-17,320,14.99,false,Electronics
2026-05-18,160,14.99,false,Electronics
2026-05-19,174,14.99,false,Electronics
2026-05-20,192,14.99,false,Electronics
2026-05-21,215,14.99,false,Electronics
2026-05-22,238,14.99,false,Electronics
2026-05-23,340,11.99,true,Electronics
2026-05-24,375,11.99,true,Electronics
2026-05-25,182,14.99,false,Electronics
2026-05-26,196,14.99,false,Electronics
2026-05-27,218,14.99,false,Electronics
2026-05-28,245,14.99,false,Electronics
2026-05-29,268,14.99,false,Electronics
2026-05-30,390,14.99,false,Electronics
2026-05-31,412,14.99,false,Electronics
2026-06-01,210,14.99,false,Electronics
2026-06-02,224,14.99,false,Electronics
2026-06-03,248,14.99,false,Electronics
2026-06-04,275,14.99,false,Electronics
2026-06-05,298,14.99,false,Electronics
2026-06-06,440,12.99,true,Electronics
2026-06-07,465,12.99,true,Electronics
2026-06-08,230,14.99,false,Electronics
2026-06-09,246,14.99,false,Electronics
2026-06-10,270,14.99,false,Electronics
2026-06-11,298,14.99,false,Electronics
2026-06-12,322,14.99,false,Electronics
2026-06-13,485,14.99,false,Electronics
2026-06-14,510,14.99,false,Electronics
2026-06-15,255,14.99,false,Electronics
2026-06-16,274,14.99,false,Electronics
2026-06-17,298,14.99,false,Electronics
2026-06-18,328,14.99,false,Electronics
2026-06-19,354,14.99,false,Electronics
2026-06-20,530,11.99,true,Electronics
2026-06-21,555,11.99,true,Electronics
2026-06-22,278,14.99,false,Electronics
2026-06-23,296,14.99,false,Electronics
2026-06-24,322,14.99,false,Electronics
2026-06-25,355,14.99,false,Electronics
2026-06-26,380,14.99,false,Electronics
2026-06-27,575,14.99,false,Electronics
2026-06-28,605,14.99,false,Electronics
2026-06-29,305,14.99,false,Electronics
2026-06-30,324,14.99,false,Electronics"""
  },
  {
    "id": "saas-mrr-monthly",
    "name": "SaaS Monthly Recurring Revenue (MRR)",
    "description": "Monthly SaaS startup MRR metrics over 24 months, showing steady compounded exponential growth with no strong weekly seasonality.",
    "csvContent": """Month,MRR,ActiveCustomers,ChurnRate
2024-07,12000,120,0.032
2024-08,13500,132,0.029
2024-09,15200,145,0.031
2024-10,16900,158,0.028
2024-11,18800,172,0.030
2024-12,21500,190,0.025
2025-01,22800,201,0.027
2025-02,24600,214,0.026
2025-03,27100,230,0.029
2025-04,29800,248,0.024
2025-05,32400,265,0.025
2025-06,35800,288,0.022
2025-07,38900,309,0.023
2025-08,42100,328,0.024
2025-09,45800,352,0.021
2025-10,49500,374,0.022
2025-11,53800,402,0.019
2025-12,59200,435,0.018
2026-01,62400,454,0.020
2026-02,66200,478,0.019
2026-03,71500,508,0.018
2026-04,76900,539,0.016
2026-05,82500,571,0.017
2026-06,89400,612,0.015"""
  },
  {
    "id": "inventory-demand-weekly",
    "name": "Warehouse Stock Demand (Weekly)",
    "description": "Weekly stock demand for grocery supplies over 52 weeks, displaying seasonal peaks in summer and winter and showing stable baseline requirements.",
    "csvContent": """WeekStarting,Demand,StockLevel,IsHolidayWeek
2025-07-07,450,1200,false
2025-07-14,480,1150,false
2025-07-21,520,1100,false
2025-07-28,540,1300,false
2025-08-04,490,1200,false
2025-08-11,460,1100,false
2025-08-18,440,1150,false
2025-08-25,410,1200,false
2025-09-01,485,1400,true
2025-09-08,390,1200,false
2025-09-15,380,1100,false
2025-09-22,375,1000,false
2025-09-29,360,1100,false
2025-10-06,380,1200,false
2025-10-13,395,1150,false
2025-10-20,410,1100,false
2025-10-27,450,1300,false
2025-11-03,420,1200,false
2025-11-10,430,1100,false
2025-11-17,460,1150,false
2025-11-24,580,1500,true
2025-12-01,480,1200,false
2025-12-08,510,1300,false
2025-12-15,690,1800,false
2025-12-22,850,2000,true
2025-12-29,420,1100,false
2026-01-05,350,1000,false
2026-01-12,340,1100,false
2026-01-19,345,1050,false
2026-01-26,360,1200,false
2026-02-02,370,1100,false
2026-02-09,380,1150,false
2026-02-16,395,1300,false
2026-02-23,360,1100,false
2026-03-02,380,1200,false
2026-03-09,390,1150,false
2026-03-16,405,1100,false
2026-03-23,415,1200,false
2026-03-30,430,1250,false
2026-04-06,445,1300,false
2026-04-13,430,1200,false
2026-04-20,455,1150,false
2026-04-27,470,1250,false
2026-05-04,490,1300,false
2026-05-11,480,1200,false
2026-05-18,510,1400,true
2026-05-25,495,1300,false
2026-06-01,520,1200,false
2026-06-08,540,1100,false
2026-06-15,565,1300,false
2026-06-22,580,1200,false
2026-06-29,595,1250,false"""
  }
]

# --- REQUEST MODELS ---
class UploadCSVRequest(BaseModel):
    filename: str
    csvContent: str

class ForecastRequestCompat(BaseModel):
    csvContent: str
    dateCol: str
    targetCol: str
    exogenousCols: List[str] = []
    horizon: int = 30
    datasetName: str

class CustomQueryRequestCompat(BaseModel):
    queryText: str
    forecastResult: Dict[str, Any]

# --- HELPERS ---
def extract_characteristics(df: pd.DataFrame, date_col: str, target_col: str, exogenous_cols: List[str]) -> Dict[str, Any]:
    seasonality = len(df) > 15
    trend = 'stable'
    if len(df) > 5:
        x = np.arange(len(df))
        y = df[target_col].fillna(0).values
        slope = np.polyfit(x, y, 1)[0]
        if slope > 0.05 * np.std(y):
            trend = 'upward'
        elif slope < -0.05 * np.std(y):
            trend = 'downward'
            
    freq = 'daily'
    try:
        inferred = pd.infer_freq(df[date_col])
        if inferred:
            inferred = inferred.lower()
            if 'm' in inferred:
                freq = 'monthly'
            elif 'w' in inferred:
                freq = 'weekly'
            elif 'y' in inferred:
                freq = 'yearly'
            else:
                freq = 'daily'
    except Exception:
        pass
        
    return {
        "seasonalityDetected": seasonality,
        "trendType": trend,
        "dataFrequency": freq,
        "exogenousFeaturesFound": exogenous_cols,
        "anomaliesCount": 0
    }

def analyze_csv_content(filename: str, csv_content: str) -> Dict[str, Any]:
    # Use StringIO to parse raw CSV content
    df = pd.read_csv(io.StringIO(csv_content))
    columns = list(df.columns)
    row_count = len(df)
    
    column_types = {}
    missing_values = {}
    summary_stats = {}
    validation_errors = []
    
    detected_date_col = ""
    detected_target_col = ""
    
    # 1. Analyze Columns
    for col in columns:
        missing_count = int(df[col].isna().sum())
        missing_values[col] = missing_count
        
        is_date_name = any(kw in col.lower() for kw in ['date', 'time', 'timestamp', 'day', 'month', 'year', 'week'])
        
        try:
            parsed = pd.to_datetime(df[col].dropna().head(10), errors='coerce')
            if parsed.notna().sum() > len(parsed) * 0.5:
                column_types[col] = "date"
                if not detected_date_col:
                    detected_date_col = col
                continue
        except Exception:
            pass
            
        if is_date_name:
            column_types[col] = "date"
            if not detected_date_col:
                detected_date_col = col
            continue
            
        if pd.api.types.is_numeric_dtype(df[col]):
            column_types[col] = "numeric"
            if not detected_target_col and col != detected_date_col:
                detected_target_col = col
        else:
            column_types[col] = "categorical"
            
    # Fallback default date col
    if not detected_date_col and columns:
        detected_date_col = columns[0]
        column_types[detected_date_col] = "date"
        
    # Fallback default target col
    if not detected_target_col:
        numeric_cols = [c for c, t in column_types.items() if t == "numeric" and c != detected_date_col]
        if numeric_cols:
            detected_target_col = numeric_cols[0]
        elif len(columns) > 1:
            detected_target_col = columns[1]
        else:
            detected_target_col = columns[0]
            
    # 2. Stats
    for col in columns:
        t = column_types[col]
        if t == "numeric":
            col_min = float(df[col].min()) if not df[col].isna().all() else 0.0
            col_max = float(df[col].max()) if not df[col].isna().all() else 0.0
            col_mean = float(df[col].mean()) if not df[col].isna().all() else 0.0
            summary_stats[col] = {
                "mean": col_mean,
                "min": col_min,
                "max": col_max
            }
        else:
            summary_stats[col] = {
                "uniqueCount": int(df[col].nunique())
            }
            
    # 3. Quality score & warnings
    quality_score = 100
    if row_count < 30:
        validation_errors.append(f"Small dataset length: only {row_count} rows. ML model accuracy might be limited.")
        quality_score -= 15
    if row_count < 10:
        validation_errors.append("Dataset has fewer than 10 rows. This is insufficient for forecasting.")
        quality_score -= 35
        
    for col in columns:
        missing_count = missing_values[col]
        if missing_count > 0:
            pct = round((missing_count / row_count) * 100, 1)
            validation_errors.append(f"Column '{col}' has {missing_count} missing values ({pct}%). Missing rows will be automatically filled or dropped.")
            if pct > 20:
                quality_score -= 10
            else:
                quality_score -= 3
                
    quality_score = max(10, min(100, quality_score))
    
    exogenous_cols = [col for col in columns if col != detected_date_col and col != detected_target_col]
    
    # Generate 10 preview rows
    preview_rows = df.head(10).fillna("").to_dict(orient="records")
    
    return {
        "id": filename.replace(" ", "-").lower() + "-" + str(int(datetime.datetime.utcnow().timestamp()))[-4:],
        "name": filename,
        "rowCount": row_count,
        "columns": columns,
        "columnTypes": column_types,
        "missingValues": missing_values,
        "summaryStats": summary_stats,
        "qualityScore": quality_score,
        "validationErrors": validation_errors,
        "detectedDateCol": detected_date_col,
        "detectedTargetCol": detected_target_col,
        "exogenousCols": exogenous_cols,
        "previewRows": preview_rows
    }

# --- CONTROLLERS ---

@router.get("/samples")
def list_samples():
    return [
        {
            "id": s["id"],
            "name": s["name"],
            "description": s["description"],
            "previewLength": len(s["csvContent"].split("\n")) - 1
        }
        for s in SAMPLES
    ]

@router.get("/samples/{id}")
def get_sample_content(id: str):
    match = next((s for s in SAMPLES if s["id"] == id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Sample dataset not found.")
    return {
        "csvContent": match["csvContent"],
        "name": match["name"]
    }

@router.post("/upload-csv")
def upload_csv_endpoint(req: UploadCSVRequest, user: Optional[DBUser] = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        summary = analyze_csv_content(req.filename, req.csvContent)
        
        # Optionally persist the uploaded dataset to DB associated with logged in user!
        user_id = user.id if user else None
        
        # Check if dataset already exists in DB
        existing = db.query(DBDataset).filter(DBDataset.name == req.filename).first()
        if existing:
            existing.csv_content = req.csvContent
            existing.row_count = summary["rowCount"]
            existing.columns_json = str(summary["columns"])
            existing.user_id = user_id
        else:
            new_dataset = DBDataset(
                name=req.filename,
                description=f"Automated upload of {req.filename}",
                columns_json=str(summary["columns"]),
                row_count=summary["rowCount"],
                csv_content=req.csvContent,
                user_id=user_id
            )
            db.add(new_dataset)
        db.commit()
        
        return summary
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to analyze CSV dataset: {str(e)}")

@router.post("/forecast")
def run_forecast_endpoint(
    req: ForecastRequestCompat, 
    user: Optional[DBUser] = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    try:
        # Load CSV into pandas dataframe
        df = pd.read_csv(io.StringIO(req.csvContent))
        
        # Run AutoML forecast modeling
        forecast_res = ForecastService.train_and_forecast(
            df=df,
            date_col=req.dateCol,
            target_col=req.targetCol,
            exogenous_cols=req.exogenousCols,
            horizon=req.horizon
        )
        
        # Add supplemental info
        forecast_res["datasetName"] = req.datasetName
        forecast_res["forecastHorizon"] = req.horizon
        
        # Analyze characteristics
        characteristics = extract_characteristics(df, req.dateCol, req.targetCol, req.exogenousCols)
        forecast_res["characteristics"] = characteristics
        
        # Generate executive Markdown strategic report
        insights = LLMService.generate_executive_briefing(forecast_res, req.datasetName)
        forecast_res["aiInsights"] = insights
        
        # --- PERSIST TO DATABASE SESSIONS ---
        user_id = user.id if user else None
        
        # Retrieve or create parent dataset record to maintain SQLAlchemy constraints
        db_dataset = db.query(DBDataset).filter(DBDataset.name == req.datasetName).first()
        if not db_dataset:
            db_dataset = DBDataset(
                name=req.datasetName,
                description=f"Auto created dataset record for {req.datasetName}",
                columns_json=str(list(df.columns)),
                row_count=len(df),
                csv_content=req.csvContent,
                user_id=user_id
            )
            db.add(db_dataset)
            db.commit()
            db.refresh(db_dataset)
            
        best_model_info = next((m for m in forecast_res["models"] if m["modelName"] == forecast_res["bestModelName"]), {})
        mape_val = best_model_info.get("mape", 0.0)
        r2_val = best_model_info.get("r2", 0.0)
        
        db_session = DBForecastSession(
            dataset_id=db_dataset.id,
            user_id=user_id,
            name=f"Automated AutoML session for {req.datasetName}",
            target_col=req.targetCol,
            date_col=req.dateCol,
            exogenous_cols_json=str(req.exogenousCols),
            horizon=req.horizon,
            best_model_name=forecast_res["bestModelName"],
            mape=mape_val,
            r2=r2_val,
            forecast_data_json=str(forecast_res["forecastData"]),
            historical_data_json=str(forecast_res["historicalData"]),
            ai_insights=insights,
            is_fine_tuned=0,
            tuned_hyperparameters_json="{}"
        )
        db.add(db_session)
        db.commit()
        db.refresh(db_session)
        
        forecast_res["datasetId"] = str(db_dataset.id)
        
        return forecast_res
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Forecasting pipeline calculation failed: {str(e)}")

@router.post("/query")
def custom_query_endpoint(req: CustomQueryRequestCompat):
    try:
        answer = LLMService.answer_user_query(req.queryText, req.forecastResult)
        return {"answer": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"NLP Analytical Conversation failed: {str(e)}")

@router.get("/history")
def get_runs_history(user: Optional[DBUser] = Depends(get_current_user), db: Session = Depends(get_db)):
    # Filter runs by current logged in user if applicable
    query = db.query(DBForecastSession)
    if user:
        query = query.filter(DBForecastSession.user_id == user.id)
    
    sessions = query.order_by(DBForecastSession.created_at.desc()).limit(50).all()
    history_items = []
    
    for s in sessions:
        dataset_name = "Uploaded Dataset"
        if s.dataset:
            dataset_name = s.dataset.name
        history_items.append({
            "id": f"hist-{s.id}",
            "timestamp": s.created_at.isoformat(),
            "datasetName": dataset_name,
            "targetCol": s.target_col,
            "bestModel": s.best_model_name,
            "mape": s.mape or 0.0,
            "forecastHorizon": s.horizon
        })
    return history_items

@router.post("/clear-history")
def clear_runs_history(user: Optional[DBUser] = Depends(get_current_user), db: Session = Depends(get_db)):
    query_forecast = db.query(DBForecastSession)
    query_chat = db.query(DBChatSession)
    
    if user:
        query_forecast = query_forecast.filter(DBForecastSession.user_id == user.id)
        query_chat = query_chat.filter(DBChatSession.user_id == user.id)
        
    query_forecast.delete(synchronize_session=False)
    query_chat.delete(synchronize_session=False)
    db.commit()
    
    return {"success": True, "message": "Forecasting history cleared successfully."}
