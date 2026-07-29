import os
import shutil
import time
import platform
import uvicorn
import pandas as pd

from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.core.config import settings
from app.api import auth, upload, forecast, query, chats, compat
from app.database import init_db, get_db

from analytics import analyze_csv

from app.api import dashboard
from app.api import analytics
from app.api import history
from app.api import reports


# ==========================
# APP INITIALIZATION
# ==========================

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Scalable High-Performance ML forecasting engine & database analytics core.",
    version="1.2.0"
)

# Real process start time, used to compute real uptime below —
# not a placeholder.
_start_time = time.time()



# ==========================
# CORS CONFIGURATION
# ==========================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)



# ==========================
# CSV UPLOAD ANALYTICS API
# ==========================

UPLOAD_DIR = "uploads"

os.makedirs(
    UPLOAD_DIR,
    exist_ok=True
)



@app.post("/upload")
async def upload_csv(
    file: UploadFile = File(...)
):

    file_path = os.path.join(
        UPLOAD_DIR,
        file.filename
    )


    with open(file_path, "wb") as buffer:

        shutil.copyfileobj(
            file.file,
            buffer
        )


    result = analyze_csv(
        file_path
    )


    return {

        "database": {

            "id": "custom-db",

            "name": file.filename,

            "type": "CSV",

            "tables": [

                {
                    "name": "uploaded_data",

                    "rows": str(
                        len(result.get("columns", []))
                    ) + " columns"
                }

            ]

        },


        "analytics": result

    }





# ==========================
# DATABASE STARTUP
# ==========================

@app.on_event("startup")
def startup_event():

    init_db()

    print(
        "Database initialized successfully."
    )





# ==========================
# API ROUTERS
# ==========================


app.include_router(
    auth.router,
    prefix="/api/auth",
    tags=["Authentication"]
)



app.include_router(
    compat.router,
    prefix="/api",
    tags=["Compatibility"]
)



app.include_router(
    upload.router,
    prefix=f"{settings.API_V1_STR}/data",
    tags=["Data Upload"]
)



app.include_router(
    forecast.router,
    prefix=f"{settings.API_V1_STR}/models",
    tags=["Forecasting"]
)



app.include_router(
    chats.router,
    prefix=f"{settings.API_V1_STR}/chats",
    tags=["Chat"]
)



app.include_router(
    query.router,
    prefix=f"{settings.API_V1_STR}/nlp",
    tags=["AI Query"]
)





# ==========================
# HEALTH CHECK
# ==========================

@app.get("/api/health")
def health(db: Session = Depends(get_db)):

    db_connected = False

    try:
        db.execute(text("SELECT 1"))
        db_connected = True
    except Exception:
        db_connected = False

    uptime_seconds = int(time.time() - _start_time)

    return {

        "status": "healthy",

        "service": settings.PROJECT_NAME,

        "version": "1.2.0",

        "database": {
            "connected": db_connected,
            "type": "MySQL"
        },

        "system": {
            "python": platform.python_version(),
            "pandas": pd.__version__,
            "uptimeSeconds": uptime_seconds
        }

    }





# ==========================
# FRONTEND BUILD SERVING
# ==========================

dist_path = os.path.join(
    os.getcwd(),
    "dist"
)


if os.path.exists(dist_path):

    print(
        f"Serving frontend from {dist_path}"
    )


    app.mount(
        "/assets",
        StaticFiles(
            directory=os.path.join(
                dist_path,
                "assets"
            )
        ),
        name="assets"
    )



    @app.get("/{path:path}")
    async def frontend(path: str):

        if path.startswith("api"):

            return {
                "error": "API route not found"
            }


        index_file = os.path.join(
            dist_path,
            "index.html"
        )


        if os.path.exists(index_file):

            return FileResponse(
                index_file
            )


        return {
            "error": "index.html missing"
        }




else:


    print(
        "Frontend dist folder not found."
    )


    @app.get("/")
    def root():

        return {

            "status": "Backend running",

            "frontend": "Run npm run build"

        }



# DASHBOARD ROUTER
app.include_router(
    dashboard.router,
    prefix="/api/v1/dashboard",
    tags=["Dashboard"]
)

# DATA QUALITY / ANALYTICS ROUTER
app.include_router(
    analytics.router,
    prefix="/api/v1/analytics",
    tags=["Analytics"]
)

# HISTORY / AUDIT LOG ROUTER
app.include_router(
    history.router,
    prefix="/api/v1/history",
    tags=["History"]
)

# SAVED REPORTS ROUTER
app.include_router(
    reports.router,
    prefix="/api/v1/reports",
    tags=["Reports"]
)

# ==========================
# LOCAL RUN
# ==========================

if __name__ == "__main__":

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )