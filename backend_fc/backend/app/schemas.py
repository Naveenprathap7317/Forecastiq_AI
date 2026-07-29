from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

# --- Dataset Schemas ---
class DatasetCreate(BaseModel):
    name: str
    description: Optional[str] = None

class DatasetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class DatasetResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    columns_json: str
    row_count: int
# --- Column Mapping Schema ---

class ColumnMappingRequest(BaseModel):
    date_column: str
    target_column: str
    customer_column: Optional[str] = None
    product_column: Optional[str] = None
    category_column: Optional[str] = None
    
    class Config:
        from_attributes = True

# --- Database Connection Schema ---
# Backs the real "Connect Database" flow — data_loader.py already
# knows how to read from these fields via load_from_mysql(), this is
# just the request contract for actually creating that connection.
class DatabaseConnectionRequest(BaseModel):
    name: str
    host: str = "localhost"
    port: int = 3306
    user: str
    password: str
    database: str
    table: str

# --- Forecast Schemas ---
class ForecastRequest(BaseModel):
    datasetId: int
    name: str
    dateCol: str
    targetCol: str
    exogenousCols: List[str] = Field(default_factory=list)
    horizon: int = 30

class ForecastUpdate(BaseModel):
    name: Optional[str] = None

class ForecastSessionResponse(BaseModel):
    id: int
    dataset_id: int
    name: str
    target_col: str
    date_col: str
    exogenous_cols_json: str
    horizon: int
    best_model_name: Optional[str] = None
    mape: Optional[float] = None
    r2: Optional[float] = None
    created_at: datetime
    is_fine_tuned: int
    tuned_hyperparameters_json: str
    ai_insights: Optional[str] = None

    class Config:
        from_attributes = True

# --- Chat Schemas ---
class ChatSessionCreate(BaseModel):
    title: Optional[str] = "New Analytical Chat"
    dataset_id: Optional[int] = None
    forecast_session_id: Optional[int] = None

class ChatSessionUpdate(BaseModel):
    title: str

class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str
    timestamp: Optional[str] = None

class MessageInput(BaseModel):
    content: str

class ChatSessionResponse(BaseModel):
    id: int
    dataset_id: Optional[int] = None
    forecast_session_id: Optional[int] = None
    title: str
    created_at: datetime
    messages_json: str

    class Config:
        from_attributes = True