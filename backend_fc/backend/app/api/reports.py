import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db, DBForecastSession, DBDataset

router = APIRouter()


# -------------------------------------------------------
# Reports = a friendlier view over forecast_sessions.
#
# There is deliberately no separate `reports` table here. Every
# completed forecast is already saved to forecast_sessions the moment
# it succeeds (see forecast.py's generate_forecast) — that already
# satisfies "the user never has to click Save". A parallel `reports`
# table would just duplicate that same data and risk drifting out of
# sync with it. This module only reshapes the existing rows.
#
# CSV download reuses the real existing endpoint
# (/api/v1/models/sessions/{id}/export) rather than duplicating it
# under /reports/{id}/csv. Excel/PDF are genuinely not implemented,
# so those fields are returned as null — the frontend is expected to
# disable those buttons rather than pretend they work.
# -------------------------------------------------------

def _session_to_report(session: DBForecastSession, dataset_name: str):

    accuracy = (
        round(100 - session.mape, 2)
        if session.mape is not None
        else None
    )

    return {
        "id": session.id,
        "title": session.name,
        "model": session.best_model_name,
        "dataset": dataset_name,
        "target": session.target_col,
        "created_at": session.created_at.isoformat() if session.created_at else None,
        "accuracy": accuracy,
        "mape": session.mape,
        "forecast_days": session.horizon,
        "download_csv": f"/api/v1/models/sessions/{session.id}/export",
        "download_excel": None,
        "download_pdf": None
    }


@router.get("/stats")
def report_stats(db: Session = Depends(get_db)):

    sessions = db.query(DBForecastSession).all()

    total_reports = len(sessions)

    distinct_models = len({
        s.best_model_name for s in sessions if s.best_model_name
    })

    # Real approximate size of what's actually persisted per session
    # (forecast + historical JSON blobs) — there are no separate
    # CSV/Excel/PDF files stored on disk, so this reflects genuine
    # stored data rather than a made-up number.
    total_bytes = sum(
        len(s.forecast_data_json or "") + len(s.historical_data_json or "")
        for s in sessions
    )

    storage_mb = round(total_bytes / (1024 * 1024), 2)

    return {
        "total_reports": total_reports,
        "distinct_models": distinct_models,
        "csv_files": total_reports,  # every report can produce a CSV on demand
        "storage_mb": storage_mb
    }


@router.get("")
def list_reports(db: Session = Depends(get_db)):

    sessions = (
        db.query(DBForecastSession)
        .order_by(DBForecastSession.created_at.desc())
        .all()
    )

    reports = []

    for session in sessions:

        dataset = (
            db.query(DBDataset)
            .filter(DBDataset.id == session.dataset_id)
            .first()
        )

        reports.append(
            _session_to_report(
                session,
                dataset.name if dataset else "Unknown dataset"
            )
        )

    return reports


@router.get("/{id}")
def get_report(id: int, db: Session = Depends(get_db)):

    session = (
        db.query(DBForecastSession)
        .filter(DBForecastSession.id == id)
        .first()
    )

    if not session:
        raise HTTPException(status_code=404, detail="Report not found")

    dataset = (
        db.query(DBDataset)
        .filter(DBDataset.id == session.dataset_id)
        .first()
    )

    report = _session_to_report(
        session,
        dataset.name if dataset else "Unknown dataset"
    )

    report["forecastData"] = json.loads(session.forecast_data_json or "[]")
    report["historicalData"] = json.loads(session.historical_data_json or "[]")
    report["aiInsights"] = session.ai_insights

    return report