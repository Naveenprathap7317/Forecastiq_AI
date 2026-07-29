import pandas as pd
import io
from typing import Dict, Any, List

class CSVConnector:
    """
    Handles CSV and Excel parsing, metadata discovery, 
    and returns sanitized dataframes for forecasting pipelines.
    """
    
    @staticmethod
    def parse_file(file_content: bytes, file_name: str) -> pd.DataFrame:
        if file_name.endswith('.csv'):
            # Read CSV with flexible separators
            return pd.read_csv(io.BytesIO(file_content))
        elif file_name.endswith(('.xlsx', '.xls')):
            return pd.read_excel(io.BytesIO(file_content))
        else:
            raise ValueError("Unsupported file format. Please upload CSV or Excel (.xlsx, .xls) files.")
            
    @staticmethod
    def extract_metadata(df: pd.DataFrame) -> Dict[str, Any]:
        """
        Analyze columns and guess date column, target column, 
        and potential exogenous features.
        """
        columns = list(df.columns)
        column_types = {}
        detected_date_col = ""
        detected_target_col = ""
        exogenous_cols = []
        
        # 1. Infer types and look for dates
        for col in columns:
            # Try parsing as date
            try:
                # Check if it has datetime format
                parsed = pd.to_datetime(df[col].dropna().head(10), errors='coerce')
                if parsed.notna().sum() > len(parsed) * 0.5:
                    column_types[col] = "date"
                    if not detected_date_col:
                        detected_date_col = col
                    continue
            except Exception:
                pass
            
            # Numeric checks
            if pd.api.types.is_numeric_dtype(df[col]):
                column_types[col] = "numeric"
                # If target is not set and col seems like a variable, grab it
                if not detected_target_col and col != detected_date_col:
                    detected_target_col = col
            else:
                column_types[col] = "categorical"
                
        # If no date col found, look for keyword 'date', 'time', 'timestamp'
        if not detected_date_col:
            for col in columns:
                if any(kw in col.lower() for kw in ['date', 'time', 'timestamp', 'day', 'month', 'year']):
                    detected_date_col = col
                    column_types[col] = "date"
                    break
                    
        # If still no date col, take the first column
        if not detected_date_col and columns:
            detected_date_col = columns[0]
            
        # Guess target (should be numeric, preferably not named 'id' or matching date)
        if not detected_target_col or detected_target_col == detected_date_col:
            numeric_cols = [c for c, t in column_types.items() if t == "numeric" and c != detected_date_col and "id" not in c.lower()]
            if numeric_cols:
                detected_target_col = numeric_cols[0]
            else:
                # Fallback to any numeric col or second col
                all_nums = [c for c, t in column_types.items() if t == "numeric" and c != detected_date_col]
                if all_nums:
                    detected_target_col = all_nums[0]
                elif len(columns) > 1:
                    detected_target_col = columns[1]
                else:
                    detected_target_col = columns[0]
                    
        # Exogenous features are non-date, non-target columns
        exogenous_cols = [col for col in columns if col != detected_date_col and col != detected_target_col]
        
        return {
            "columns": columns,
            "column_types": column_types,
            "detected_date_col": detected_date_col,
            "detected_target_col": detected_target_col,
            "exogenous_cols": exogenous_cols,
            "rowCount": len(df)
        }
