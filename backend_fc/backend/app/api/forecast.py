import json
import csv
import io
import traceback

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List

from app.database import (
    get_db,
    DBForecastSession,
    DBDataset
)

from app.api.upload import get_cached_df

from app.services.forecast_service import ForecastService
from app.services.llm_service import LLMService

from app.schemas import (
    ForecastRequest,
    ForecastUpdate,
    ForecastSessionResponse
)
from app.api.history import log_history


router = APIRouter()



# =====================================================
# CREATE FORECAST
# =====================================================

@router.post("/forecast")
def generate_forecast(
    req: ForecastRequest,
    db: Session = Depends(get_db)
):

    try:

        dataset = (
            db.query(DBDataset)
            .filter(
                DBDataset.id == req.datasetId
            )
            .first()
        )


        if not dataset:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )


        # LOAD DATA

        df = get_cached_df(
            req.datasetId,
            db
        )


        if df is None or df.empty:

            raise HTTPException(
                status_code=400,
                detail="Dataset is empty"
            )


        print("====================")
        print("DATASET COLUMNS")
        print(df.columns.tolist())

        print("DATE COLUMN:", req.dateCol)
        print("TARGET COLUMN:", req.targetCol)
        print("EXOG:", req.exogenousCols)



        # VALIDATE COLUMNS

        required_columns = [
            req.dateCol,
            req.targetCol
        ]


        missing = [
            c for c in required_columns
            if c not in df.columns
        ]


        if missing:

            raise HTTPException(
                status_code=400,
                detail=f"Missing columns: {missing}"
            )


        # REMOVE INVALID EXOGENOUS COLUMNS

        valid_exog = [

            col for col in (req.exogenousCols or [])

            if col in df.columns

        ]


        print(
            "Using Exogenous:",
            valid_exog
        )


        # RUN FORECAST


        forecast_result = ForecastService.train_and_forecast(

            df=df,

            date_col=req.dateCol,

            target_col=req.targetCol,

            exogenous_cols=valid_exog,

            horizon=req.horizon

        )



        forecast_result["datasetName"] = dataset.name



        # AI INSIGHTS


        try:

            insight = LLMService.generate_executive_briefing(

                forecast_result,

                dataset.name

            )

        except Exception as e:

            insight = (
                "AI insight unavailable: "
                + str(e)
            )


        forecast_result["aiInsights"] = insight




        # FIND MODEL SCORE


        best_model_name = forecast_result.get(
            "bestModelName",
            ""
        )


        best_model = next(

            (

                x for x in forecast_result.get(
                    "models",
                    []
                )

                if x.get("modelName")
                in best_model_name

            ),

            {}

        )



        # SAVE SESSION


        session = DBForecastSession(

            dataset_id=req.datasetId,

            name=req.name,

            target_col=req.targetCol,

            date_col=req.dateCol,


            exogenous_cols_json=json.dumps(
                valid_exog
            ),


            horizon=req.horizon,


            best_model_name=best_model_name,


            mape=best_model.get(
                "mape"
            ),


            r2=best_model.get(
                "r2"
            ),


            forecast_data_json=json.dumps(
                forecast_result.get(
                    "forecastData",
                    []
                )
            ),


            historical_data_json=json.dumps(
                forecast_result.get(
                    "historicalData",
                    []
                )
            ),


            ai_insights=insight,


            is_fine_tuned=0,


            tuned_hyperparameters_json="{}"

        )



        db.add(session)

        db.commit()

        db.refresh(session)


        log_history(
            db,
            action="Forecast Generated",
            description=f"{best_model_name} model selected for {dataset.name}",
            type="forecast",
            status="Success"
        )


        return {

            "success": True,

            "message":
            "Forecast generated successfully",

            "forecastSessionId":
            session.id,

            "result":
            forecast_result

        }



    except HTTPException:

        raise



    except Exception as e:


        db.rollback()


        traceback.print_exc()


        raise HTTPException(

            status_code=500,

            detail=f"Forecast failed: {str(e)}"

        )





# =====================================================
# FINE TUNE
# =====================================================


@router.post("/sessions/{id}/tune")

def fine_tune(

    id:int,

    db:Session=Depends(get_db)

):

    try:


        session=(

            db.query(DBForecastSession)

            .filter(
                DBForecastSession.id==id
            )

            .first()

        )


        if not session:

            raise HTTPException(
                404,
                "Forecast session not found"
            )



        dataset=(

            db.query(DBDataset)

            .filter(
                DBDataset.id ==
                session.dataset_id
            )

            .first()

        )



        df=get_cached_df(

            session.dataset_id,

            db

        )



        result = ForecastService.fine_tune_and_forecast(

            df=df,

            date_col=session.date_col,

            target_col=session.target_col,

            exogenous_cols=json.loads(
                session.exogenous_cols_json
            ),

            best_model_name=session.best_model_name,

            horizon=session.horizon

        )



        session.is_fine_tuned = 1


        session.forecast_data_json=json.dumps(

            result["forecastData"]

        )


        session.mape=result.get(

            "improvedMape",

            session.mape

        )


        db.commit()



        return {

            "success":True,

            "message":
            "Model fine tuned successfully",

            "result":result

        }



    except Exception as e:


        traceback.print_exc()

        db.rollback()


        raise HTTPException(

            500,

            f"Fine tune failed: {str(e)}"

        )





# =====================================================
# LIST SESSIONS
# =====================================================


@router.get(
    "/sessions",
    response_model=List[ForecastSessionResponse]
)

def list_sessions(

    db:Session=Depends(get_db)

):

    return (

        db.query(DBForecastSession)

        .all()

    )





# =====================================================
# GET SESSION
# =====================================================


@router.get("/sessions/{id}")

def get_session(

    id:int,

    db:Session=Depends(get_db)

):

    session=(

        db.query(DBForecastSession)

        .filter(
            DBForecastSession.id==id
        )

        .first()

    )


    if not session:

        raise HTTPException(
            404,
            "Session not found"
        )



    return {


        "id":session.id,

        "datasetId":
        session.dataset_id,

        "name":
        session.name,

        "bestModelName":
        session.best_model_name,


        "mape":
        session.mape,


        "forecastData":

        json.loads(
            session.forecast_data_json
        ),


        "historicalData":

        json.loads(
            session.historical_data_json
        ),


        "aiInsights":
        session.ai_insights

    }


# =====================================================
# EXPORT SESSION (CSV)
# =====================================================
# Real, persisted-data-backed download -- the forecast/historical data
# was already saved to the DB the moment the forecast was generated
# (see generate_forecast above), so this just serves it as a file on
# request. No separate "report" storage needed.

@router.get("/sessions/{id}/export")
def export_session_csv(
    id: int,
    db: Session = Depends(get_db)
):

    session = (
        db.query(DBForecastSession)
        .filter(DBForecastSession.id == id)
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    forecast_data = json.loads(session.forecast_data_json or "[]")

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Prediction"])

    for row in forecast_data:
        writer.writerow([row.get("date"), row.get("value")])

    output.seek(0)

    safe_name = "".join(
        c if c.isalnum() or c in ("-", "_") else "_"
        for c in (session.name or f"forecast_{session.id}")
    )

    log_history(
        db,
        action="Report Exported",
        description=f"Forecast '{session.name}' exported as CSV",
        type="export",
        status="Success"
    )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}.csv"'
        }
    )







# =====================================================
# UPDATE SESSION
# =====================================================


@router.put("/sessions/{id}")

def update_session(

    id:int,

    req:ForecastUpdate,

    db:Session=Depends(get_db)

):


    session=(

        db.query(DBForecastSession)

        .filter(
            DBForecastSession.id==id
        )

        .first()

    )


    if not session:

        raise HTTPException(
            404,
            "Session not found"
        )


    if req.name:

        session.name=req.name



    db.commit()


    return {

        "success":True,

        "message":
        "Updated successfully"

    }





# =====================================================
# DELETE SESSION
# =====================================================


@router.delete("/sessions/{id}")

def delete_session(

    id:int,

    db:Session=Depends(get_db)

):


    session=(

        db.query(DBForecastSession)

        .filter(
            DBForecastSession.id==id
        )

        .first()

    )


    if not session:

        raise HTTPException(
            404,
            "Session not found"
        )



    db.delete(session)

    db.commit()



    return {


        "success":True,

        "message":
        "Deleted successfully"

    }