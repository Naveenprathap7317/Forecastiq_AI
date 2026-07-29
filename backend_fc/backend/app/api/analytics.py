from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import pandas as pd

from app.database import get_db
from app.services.data_loader import load_dataset

router = APIRouter()


# -------------------------------------------------------
# Data Quality Summary
# -------------------------------------------------------
# Mirrors the pattern already proven in dashboard.py: load the real
# dataset via load_dataset(), compute everything from the actual
# DataFrame, and explicitly convert numpy/pandas scalar types to
# native Python int/float before returning — pandas aggregation
# results (isnull().sum(), .corr(), etc.) are numpy types, which
# json.dumps cannot serialize on their own. This exact class of bug
# already broke the chat endpoint once (see query_service.py); the
# same fix is applied proactively here.

@router.get("/quality/{dataset_id}")
def data_quality_summary(
    dataset_id: int,
    db: Session = Depends(get_db)
):

    try:

        df = load_dataset(dataset_id, db)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="Dataset is empty."
            )

        total_rows = len(df)
        total_cols = len(df.columns)

        # -------------------------
        # Missing values
        # -------------------------

        missing_series = df.isnull().sum()

        missing_columns = [
            {"column": str(col), "missing": int(count)}
            for col, count in missing_series.items()
            if count > 0
        ]

        # Sort worst-offending columns first
        missing_columns.sort(key=lambda c: c["missing"], reverse=True)

        total_missing = int(missing_series.sum())
        total_cells = total_rows * total_cols if total_cols else 1

        missing_percentage = round(
            (total_missing / total_cells) * 100,
            2
        ) if total_cells else 0.0

        # -------------------------
        # Duplicates
        # -------------------------

        duplicate_count = int(df.duplicated().sum())

        duplicate_percentage = round(
            (duplicate_count / total_rows) * 100,
            2
        ) if total_rows else 0.0

        # -------------------------
        # Correlation (numeric columns only)
        # -------------------------

        numeric_df = df.select_dtypes(include="number")

        correlation_results = []

        if numeric_df.shape[1] >= 2:

            corr_matrix = numeric_df.corr()
            seen_pairs = set()

            for col1 in corr_matrix.columns:
                for col2 in corr_matrix.columns:

                    if col1 == col2:
                        continue

                    pair_key = tuple(sorted([col1, col2]))
                    if pair_key in seen_pairs:
                        continue
                    seen_pairs.add(pair_key)

                    value = corr_matrix.loc[col1, col2]

                    if pd.isna(value):
                        continue

                    correlation_results.append({
                        "x": str(col1),
                        "y": str(col2),
                        "value": round(float(value), 2)
                    })

            # Strongest relationships (by magnitude) first, capped so
            # the UI isn't flooded on wide datasets.
            correlation_results.sort(key=lambda c: abs(c["value"]), reverse=True)
            correlation_results = correlation_results[:12]

        # -------------------------
        # Dataset statistics
        # -------------------------

        numeric_col_count = int(numeric_df.shape[1])
        categorical_col_count = int(total_cols - numeric_col_count)

        memory_mb = round(
            float(df.memory_usage(deep=True).sum()) / (1024 * 1024),
            2
        )

        return {

            "missing": {
                "total_missing": total_missing,
                "missing_percentage": missing_percentage,
                "columns": missing_columns
            },

            "duplicates": {
                "count": duplicate_count,
                "percentage": duplicate_percentage
            },

            "correlation": correlation_results,

            "summary": {
                "rows": total_rows,
                "columns": total_cols,
                "numeric_columns": numeric_col_count,
                "categorical_columns": categorical_col_count,
                "memory_mb": memory_mb
            }

        }

    except HTTPException:

        raise

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=str(e)
        )