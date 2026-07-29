import os
from datetime import datetime

from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Float,
    ForeignKey
)

from sqlalchemy.orm import (
    declarative_base,
    sessionmaker,
    relationship
)

from dotenv import load_dotenv


load_dotenv()



# =====================================================
# DATABASE CONFIG
# =====================================================


DB_USER = os.getenv(
    "DB_USER",
    "root"
)

DB_PASSWORD = os.getenv(
    "DB_PASSWORD",
    ""
)

DB_HOST = os.getenv(
    "DB_HOST",
    "localhost"
)

DB_PORT = os.getenv(
    "DB_PORT",
    "3306"
)

DB_NAME = os.getenv(
    "DB_NAME",
    "forecastiq_ai"
)



DATABASE_URL = (
    f"mysql+mysqlconnector://"
    f"{DB_USER}:"
    f"{DB_PASSWORD}@"
    f"{DB_HOST}:"
    f"{DB_PORT}/"
    f"{DB_NAME}"
)



print(
    f"Attempting to connect to MySQL database at {DB_HOST}:{DB_PORT}/{DB_NAME}..."
)



engine = create_engine(
    DATABASE_URL,
    echo=False,
    pool_pre_ping=True
)



SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)



Base = declarative_base()





# =====================================================
# DB SESSION
# =====================================================


def get_db():

    db = SessionLocal()

    try:

        yield db

    finally:

        db.close()






# =====================================================
# USER TABLE
# =====================================================


class DBUser(Base):

    __tablename__ = "users"


    id = Column(
        Integer,
        primary_key=True,
        index=True
    )


    username = Column(
        String(255),
        unique=True,
        nullable=False
    )


    hashed_password = Column(
        String(255),
        nullable=False
    )


    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )


    datasets = relationship(
        "DBDataset",
        back_populates="user",
        cascade="all, delete"
    )




# =====================================================
# DATASET TABLE
# =====================================================


class DBDataset(Base):

    __tablename__ = "datasets"



    id = Column(

        Integer,

        primary_key=True,

        index=True

    )



    user_id = Column(

        Integer,

        ForeignKey(
            "users.id"
        ),

        nullable=True

    )



    name = Column(

        String(255),

        nullable=False

    )



    description = Column(

        Text,

        nullable=True

    )



    source_type = Column(

        String(50),

        default="CSV"

    )



    # Physical uploaded file path

    file_path = Column(

        String(500),

        nullable=True

    )



    # Future DB connection support

    connection_config = Column(

        Text,

        nullable=True

    )



    columns_json = Column(

        Text,

        nullable=True

    )

    column_mapping = Column(
    Text,
    nullable=True
    )

    row_count = Column(

        Integer,

        default=0

    )



    created_at = Column(

        DateTime,

        default=datetime.utcnow

    )



    # Relationships


    user = relationship(

        "DBUser",

        back_populates="datasets"

    )



    forecasts = relationship(

        "DBForecastSession",

        back_populates="dataset",

        cascade="all, delete"

    )







# =====================================================
# FORECAST SESSION TABLE
# =====================================================


class DBForecastSession(Base):

    __tablename__ = "forecast_sessions"



    id = Column(

        Integer,

        primary_key=True,

        index=True

    )



    dataset_id = Column(

        Integer,

        ForeignKey(
            "datasets.id"
        ),

        nullable=False

    )



    name = Column(

        String(255),

        nullable=False

    )



    target_col = Column(

        String(255)

    )



    date_col = Column(

        String(255)

    )



    exogenous_cols_json = Column(

        Text

    )



    horizon = Column(

        Integer

    )



    best_model_name = Column(

        String(255)

    )



    mape = Column(

        Float,

        nullable=True

    )



    r2 = Column(

        Float,

        nullable=True

    )



    forecast_data_json = Column(

        Text

    )



    historical_data_json = Column(

        Text

    )



    ai_insights = Column(

        Text

    )



    is_fine_tuned = Column(

        Integer,

        default=0

    )



    tuned_hyperparameters_json = Column(

        Text,

        default="{}"

    )



    created_at = Column(

        DateTime,

        default=datetime.utcnow

    )



    dataset = relationship(

        "DBDataset",

        back_populates="forecasts"

    )




# =====================================================
# CHAT SESSION TABLE
# =====================================================

class DBChatSession(Base):

    __tablename__ = "chat_sessions"


    id = Column(

        Integer,

        primary_key=True,

        index=True

    )


    dataset_id = Column(

        Integer,

        ForeignKey(
            "datasets.id"
        ),

        nullable=True

    )


    forecast_session_id = Column(

        Integer,

        ForeignKey(
            "forecast_sessions.id"
        ),

        nullable=True

    )


    title = Column(

        String(255),

        nullable=True

    )


    messages_json = Column(

        Text,

        default="[]"

    )


    created_at = Column(

        DateTime,

        default=datetime.utcnow

    )


    updated_at = Column(

        DateTime,

        default=datetime.utcnow,

        onupdate=datetime.utcnow

    )


    dataset = relationship(

        "DBDataset",

        backref="chat_sessions"

    )


    forecast_session = relationship(

        "DBForecastSession",

        backref="chat_sessions"

    )



# =====================================================
# HISTORY LOG TABLE
# =====================================================

class DBHistoryLog(Base):

    __tablename__ = "history_logs"


    id = Column(

        Integer,

        primary_key=True,

        index=True

    )


    # Nullable because most routes in this app don't currently have a
    # verified "current user" available (no auth dependency wired in
    # yet) — only the login route can reliably attach a real user_id
    # today. Everything else logs with user_id=None until that's built.
    user_id = Column(

        Integer,

        ForeignKey(
            "users.id"
        ),

        nullable=True

    )


    action = Column(

        String(255),

        nullable=False

    )


    description = Column(

        Text,

        nullable=True

    )


    type = Column(

        String(50),

        nullable=False

    )


    status = Column(

        String(20),

        default="Success"

    )


    created_at = Column(

        DateTime,

        default=datetime.utcnow,

        index=True

    )


    user = relationship(

        "DBUser"

    )



# =====================================================
# CREATE TABLES
# =====================================================


def init_db():

    Base.metadata.create_all(

        bind=engine

    )

    print(
        "Database initialized successfully."
    )