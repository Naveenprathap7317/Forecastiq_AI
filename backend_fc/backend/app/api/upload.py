import os
import json
import shutil
import pandas as pd

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session

from app.database import (
    get_db,
    DBDataset
)

from app.schemas import (
    DatasetResponse,
    DatasetUpdate,
    ColumnMappingRequest,
    DatabaseConnectionRequest
)
from app.api.history import log_history
from app.services.data_loader import load_from_mysql, read_csv_robust

router = APIRouter()


UPLOAD_DIR = "uploads"

os.makedirs(
    UPLOAD_DIR,
    exist_ok=True
)



# =====================================================
# GLOBAL DATAFRAME CACHE
# =====================================================

uploaded_dataframes = {}



# =====================================================
# GET DATAFRAME FROM CACHE OR FILE
# =====================================================

def get_cached_df(dataset_id:int, db:Session):


    cache_key = f"dataset_{dataset_id}"


    # return cached dataframe
    if cache_key in uploaded_dataframes:

        return uploaded_dataframes[cache_key]



    dataset = (

        db.query(DBDataset)

        .filter(
            DBDataset.id == dataset_id
        )

        .first()

    )


    if not dataset:

        raise HTTPException(
            404,
            "Dataset not found"
        )



    if not dataset.file_path:

        raise HTTPException(
            400,
            "Dataset file path missing"
        )



    try:


        if dataset.source_type == "CSV":

            df = read_csv_robust(
                dataset.file_path
            )


        else:

            df = pd.read_excel(
                dataset.file_path
            )



        uploaded_dataframes[cache_key] = df


        return df



    except Exception as e:


        raise HTTPException(

            500,

            f"Failed loading dataset : {str(e)}"

        )



def suggest_column_mapping(columns: list):

    mapping = {
        "date_column": None,
        "target_column": None,
        "customer_column": None,
        "product_column": None,
        "category_column": None
    }

    for column in columns:

        col = column.lower().strip()

        if mapping["date_column"] is None:
            if any(keyword in col for keyword in [
                "date",
                "time",
                "invoice_date",
                "order_date",
                "created_at"
            ]):
                mapping["date_column"] = column

        if mapping["target_column"] is None:
            if any(keyword in col for keyword in [
                "sales",
                "revenue",
                "amount",
                "total",
                "price",
                "income"
            ]):
                mapping["target_column"] = column

        if mapping["customer_column"] is None:
            if any(keyword in col for keyword in [
                "customer",
                "client",
                "buyer"
            ]):
                mapping["customer_column"] = column

        if mapping["product_column"] is None:
            if any(keyword in col for keyword in [
                "product",
                "item",
                "sku"
            ]):
                mapping["product_column"] = column

        if mapping["category_column"] is None:
            if "category" in col:
                mapping["category_column"] = column

    return mapping

# =====================================================
# UPLOAD FILE
# =====================================================

@router.post("/upload")
async def upload_file(
    file:UploadFile = File(...),
    db:Session = Depends(get_db)
):


    try:


        extension = (

            file.filename
            .split(".")[-1]
            .lower()

        )


        if extension not in [
            "csv",
            "xlsx",
            "xls"
        ]:


            raise HTTPException(

                400,

                "Only CSV and Excel allowed"

            )



        file_path = os.path.join(

            UPLOAD_DIR,

            file.filename

        )



        with open(
            file_path,
            "wb"
        ) as buffer:


            shutil.copyfileobj(

                file.file,

                buffer

            )



        # Read file

        if extension=="csv":

            df=read_csv_robust(
                file_path
            )

            source_type="CSV"


        else:

            df=pd.read_excel(
                file_path
            )

            source_type="EXCEL"



        columns=list(
            df.columns
        )


        suggested_mapping = suggest_column_mapping(columns)
        existing=(

            db.query(DBDataset)

            .filter(

                DBDataset.name
                ==
                file.filename

            )

            .first()

        )



        if existing:


            existing.file_path=file_path

            existing.source_type=source_type

            existing.columns_json=json.dumps(
                columns
            )

            existing.row_count=len(df)


            dataset=existing



        else:


            dataset=DBDataset(

                name=file.filename,

                description=
                f"Uploaded {source_type} dataset",

                source_type=source_type,

                file_path=file_path,

                columns_json=json.dumps(
                    columns
                ),

                row_count=len(df)

            )


            db.add(dataset)



        db.commit()

        db.refresh(dataset)



        # Cache dataframe

        uploaded_dataframes[
            f"dataset_{dataset.id}"
        ] = df


        log_history(
            db,
            action="CSV Uploaded" if source_type == "CSV" else "Excel Uploaded",
            description=f"{dataset.name} uploaded successfully ({dataset.row_count} rows)",
            type="upload",
            status="Success"
        )


        return {

    "success": True,

    "message": "Dataset uploaded successfully",

    "database": {

        "id": dataset.id,

        "name": dataset.name,

        "type": dataset.source_type,

        "rows": dataset.row_count,

        "columns": columns,

        "suggested_mapping": suggested_mapping

    }

}




    except Exception as e:


        db.rollback()


        raise HTTPException(

            500,

            f"Upload failed : {str(e)}"

        )






# =====================================================
# CLEAR IN-MEMORY DATAFRAME CACHE
# =====================================================
# Real: this clears the actual uploaded_dataframes dict declared
# above, forcing the next access to re-read the file from disk. Not
# a no-op button -- it's the genuine in-memory cache get_cached_df()
# uses throughout the app.

@router.post("/cache/clear")
def clear_dataframe_cache():

    cleared_count = len(uploaded_dataframes)

    uploaded_dataframes.clear()

    return {
        "success": True,
        "message": f"Cleared {cleared_count} cached dataset(s) from memory."
    }


# =====================================================
# CONNECT DATABASE (MySQL)
# =====================================================
# Real connection flow: test the credentials by actually querying the
# target table, then save the connection config so future requests
# (dashboard, forecast, chat, analytics) can read from it the same
# way they already read from uploaded files -- load_dataset() already
# knows how to branch on source_type == "MYSQL" via load_from_mysql(),
# this endpoint just creates that DBDataset row for the first time.

@router.post("/connect-database")
def connect_database(
    req: DatabaseConnectionRequest,
    db: Session = Depends(get_db)
):

    config = {
        "host": req.host,
        "port": req.port,
        "user": req.user,
        "password": req.password,
        "database": req.database,
        "table": req.table
    }

    try:

        df = load_from_mysql(config)

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=f"Could not connect: {str(e)}"
        )

    if df.empty:

        raise HTTPException(
            status_code=400,
            detail=f"Connected successfully, but table '{req.table}' has no rows."
        )

    columns = list(df.columns)

    existing = (
        db.query(DBDataset)
        .filter(DBDataset.name == req.name)
        .first()
    )

    if existing:

        existing.source_type = "MYSQL"
        existing.connection_config = json.dumps(config)
        existing.columns_json = json.dumps(columns)
        existing.row_count = len(df)
        existing.file_path = None

        dataset = existing

    else:

        dataset = DBDataset(
            name=req.name,
            description=f"MySQL connection: {req.database}.{req.table}",
            source_type="MYSQL",
            connection_config=json.dumps(config),
            columns_json=json.dumps(columns),
            row_count=len(df)
        )

        db.add(dataset)

    db.commit()
    db.refresh(dataset)

    log_history(
        db,
        action="Database Connected",
        description=f"Connected to MySQL {req.database}.{req.table} as '{req.name}'",
        type="database",
        status="Success"
    )

    return {

        "success": True,

        "message": "Database connected successfully",

        "database": {

            "id": dataset.id,

            "name": dataset.name,

            "type": "MySQL",

            "rows": dataset.row_count,

            "columns": columns

        }

    }


# =====================================================
# LIST DATASETS
# =====================================================


@router.get("/datasets")
def list_datasets(

    db:Session=Depends(get_db)

):


    return (

        db.query(DBDataset)

        .all()

    )





# =====================================================
# DATASET DETAILS
# =====================================================


@router.get("/datasets/{id}")
def dataset_details(

    id:int,

    db:Session=Depends(get_db)

):


    dataset=(

        db.query(DBDataset)

        .filter(
            DBDataset.id==id
        )

        .first()

    )


    if not dataset:

        raise HTTPException(
            404,
            "Dataset not found"
        )


    return {


        "id":dataset.id,

        "name":dataset.name,

        "type":dataset.source_type,

        "rows":dataset.row_count,

        "columns":

        json.loads(
            dataset.columns_json
        )

    }



# =====================================================
# SAVE COLUMN MAPPING
# =====================================================

@router.put("/datasets/{id}/mapping")
def save_column_mapping(
    id: int,
    req: ColumnMappingRequest,
    db: Session = Depends(get_db)
):

    dataset = (
        db.query(DBDataset)
        .filter(DBDataset.id == id)
        .first()
    )

    if not dataset:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    # Load available columns
    columns = []

    if dataset.columns_json:
        columns = json.loads(dataset.columns_json)

    # Validate required columns
    required = [
        req.date_column,
        req.target_column
    ]

    for column in required:

        if column not in columns:
            raise HTTPException(
                status_code=400,
                detail=f"{column} not found in dataset"
            )

    # Validate optional columns
    optional = [
        req.customer_column,
        req.product_column,
        req.category_column
    ]

    for column in optional:

        if column and column not in columns:
            raise HTTPException(
                status_code=400,
                detail=f"{column} not found in dataset"
            )

    mapping = {

        "date_column": req.date_column,

        "target_column": req.target_column,

        "customer_column": req.customer_column,

        "product_column": req.product_column,

        "category_column": req.category_column

    }

    dataset.column_mapping = json.dumps(mapping)

    db.commit()

    db.refresh(dataset)

    return {

        "success": True,

        "message": "Column mapping saved successfully.",

        "mapping": mapping

    }

# =====================================================
# UPDATE
# =====================================================


@router.put("/datasets/{id}")
def update_dataset(

    id:int,

    req:DatasetUpdate,

    db:Session=Depends(get_db)

):


    dataset=(

        db.query(DBDataset)

        .filter(
            DBDataset.id==id
        )

        .first()

    )


    if not dataset:

        raise HTTPException(
            404,
            "Dataset not found"
        )


    if req.name:

        dataset.name=req.name


    if req.description:

        dataset.description=req.description



    db.commit()



    return {

        "success":True,

        "message":
        "Dataset updated"

    }





# =====================================================
# DELETE
# =====================================================


@router.delete("/datasets/{id}")
def delete_dataset(

    id:int,

    db:Session=Depends(get_db)

):


    dataset=(

        db.query(DBDataset)

        .filter(
            DBDataset.id==id
        )

        .first()

    )


    if not dataset:

        raise HTTPException(
            404,
            "Dataset not found"
        )



    if dataset.file_path and os.path.exists(
        dataset.file_path
    ):

        os.remove(
            dataset.file_path
        )



    cache_key=f"dataset_{id}"


    if cache_key in uploaded_dataframes:

        del uploaded_dataframes[cache_key]


    deleted_name = dataset.name


    db.delete(dataset)

    db.commit()


    log_history(
        db,
        action="Dataset Deleted",
        description=f"{deleted_name} deleted",
        type="delete",
        status="Success"
    )


    return {


        "success":True,

        "message":
        "Dataset deleted"

    }