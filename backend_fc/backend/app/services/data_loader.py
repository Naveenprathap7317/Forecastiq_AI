import os
import json
import pandas as pd

from sqlalchemy.orm import Session

from app.database import DBDataset


# =====================================================
# ROBUST CSV READER
# =====================================================
# Real-world CSV exports are frequently NOT plain UTF-8 — Excel on
# Windows commonly saves as cp1252/Windows-1252 or adds a UTF-8 BOM,
# and older tools sometimes use latin-1. A plain pd.read_csv() with
# no encoding hint throws UnicodeDecodeError on any of these, which
# is exactly what "only supports some encoded files" was describing.
# This tries the most common encodings in order and reuses the
# result — every CSV read in the backend should go through this
# instead of calling pd.read_csv() directly.

_CSV_ENCODING_CANDIDATES = ["utf-8-sig", "utf-8", "cp1252", "latin-1"]


def read_csv_robust(path_or_buffer, **kwargs):
    """
    Reads a CSV trying several common encodings in order.

    utf-8-sig is tried first since it correctly handles both a UTF-8
    byte-order-mark (common from Windows tools like Excel/Notepad)
    and plain UTF-8 with no BOM, in a single pass. latin-1 never
    raises a decode error (it maps every byte to a character), so it
    is the guaranteed-to-succeed last resort — real garbled text at
    that point means the file wasn't actually latin-1/cp1252 either,
    but at least upload no longer hard-fails.
    """

    last_error = None

    for encoding in _CSV_ENCODING_CANDIDATES:

        try:
            return pd.read_csv(path_or_buffer, encoding=encoding, **kwargs)

        except UnicodeDecodeError as e:

            last_error = e

            # If given a file-like object rather than a path string,
            # it needs to be rewound before the next attempt reads it.
            if hasattr(path_or_buffer, "seek"):
                path_or_buffer.seek(0)

            continue

    # latin-1 above should always succeed, so this only fires for a
    # genuinely corrupt file — surface the real error rather than
    # swallowing it.
    raise last_error


# =====================================================
# DATA LOADER SERVICE
# =====================================================


def load_dataset(
    dataset_id: int,
    db: Session
) -> pd.DataFrame:
    """
    Universal dataset loader.

    Supports:
    1. CSV Upload
    2. Excel Upload
    3. MySQL Database Connection

    Returns:
        pandas DataFrame
    """

    dataset = (
        db.query(DBDataset)
        .filter(
            DBDataset.id == dataset_id
        )
        .first()
    )


    if not dataset:

        raise Exception(
            "Dataset not found"
        )



    # =================================================
    # CASE 1: FILE UPLOAD
    # =================================================

    if dataset.source_type in [
        "CSV",
        "EXCEL"
    ]:


        if not dataset.file_path:

            raise Exception(
                "Uploaded file path missing"
            )


        if not os.path.exists(
            dataset.file_path
        ):

            raise Exception(
                f"File not found: {dataset.file_path}"
            )



        if dataset.source_type == "CSV":


            df = read_csv_robust(

                dataset.file_path

            )


        else:


            df = pd.read_excel(

                dataset.file_path

            )



        return clean_dataframe(df)




    # =================================================
    # CASE 2: DATABASE CONNECTION
    # =================================================

    elif dataset.source_type in [
        "MYSQL",
        "DATABASE"
    ]:


        if not dataset.connection_config:

            raise Exception(
                "Database configuration missing"
            )


        config = json.loads(

            dataset.connection_config

        )


        return load_from_mysql(

            config

        )



    else:


        raise Exception(

            f"Unsupported source type: {dataset.source_type}"

        )







# =====================================================
# MYSQL LOADER
# =====================================================


def load_from_mysql(
    config: dict
) -> pd.DataFrame:


    """
    Loads data from external MySQL database.
    """


    from sqlalchemy import create_engine



    host = config.get(
        "host",
        "localhost"
    )


    port = config.get(
        "port",
        3306
    )


    user = config.get(
        "user"
    )


    password = config.get(
        "password"
    )


    database = config.get(
        "database"
    )


    table = config.get(
        "table"
    )



    if not all(
        [
            user,
            password,
            database,
            table
        ]
    ):

        raise Exception(
            "Invalid database configuration"
        )



    connection_url = (

        f"mysql+mysqlconnector://"

        f"{user}:{password}"

        f"@{host}:{port}/{database}"

    )



    engine = create_engine(

        connection_url

    )



    query = (

        f"SELECT * FROM {table}"

    )



    df = pd.read_sql(

        query,

        engine

    )



    return clean_dataframe(df)







# =====================================================
# DATA CLEANING
# =====================================================


def clean_dataframe(
    df: pd.DataFrame
) -> pd.DataFrame:


    """
    Common preprocessing before
    AI query and forecasting.
    """



    # Remove empty columns

    df = df.dropna(

        axis=1,

        how="all"

    )



    # Remove duplicate rows

    df = df.drop_duplicates()



    # Strip column names

    df.columns = [

        str(col)
        .strip()

        for col in df.columns

    ]



    return df