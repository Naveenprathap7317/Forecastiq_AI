import pandas as pd

from fastapi import (
    APIRouter,
    HTTPException,
    Depends
)

from sqlalchemy.orm import Session

from pydantic import BaseModel

from typing import Optional, Dict, Any


from app.database import (
    get_db
)

from app.services.data_loader import load_dataset

from app.services.query_service import QueryService



router = APIRouter()



# =====================================================
# REQUEST MODEL
# =====================================================

class QueryRequest(BaseModel):

    question: str

    datasetId: Optional[int] = None

    datasetName: Optional[str] = None

    db_config: Optional[
        Dict[str, Any]
    ] = None






# =====================================================
# AI QUERY
# =====================================================

@router.post("/query")
async def answer_user_query(

    req: QueryRequest,

    db: Session = Depends(get_db)

):


    try:


        dataframe_context = None



        # ============================================
        # CSV / EXCEL DATASET MODE
        # ============================================

        if req.datasetId:


            dataframe_context = load_dataset(

                req.datasetId,

                db

            )



        response = QueryService.handle_natural_language_query(

            question=req.question,

            db_config=req.db_config,

            dataframe_context=dataframe_context

        )


        # QueryService.handle_natural_language_query already returns
        # a full {"success", "answer", "data", ...} dict (see
        # query_service.py's query_dataframe) — wrapping it again
        # under another top-level "answer" key here would nest the
        # whole dict inside .answer instead of the actual text,
        # breaking every caller expecting aiResponse.answer to be a
        # plain string.
        return response



    except Exception as e:


        raise HTTPException(

            status_code=500,

            detail=f"AI Query failed: {str(e)}"

        )