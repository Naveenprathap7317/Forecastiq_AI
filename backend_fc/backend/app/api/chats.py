import json
import datetime
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.database import get_db, DBChatSession, DBForecastSession, DBDataset
from app.services.llm_service import LLMService
from app.services.query_service import QueryService
from app.services.sql_generator import SQLGenerator
from app.services.data_loader import load_dataset
from app.schemas import ChatSessionCreate, ChatSessionUpdate, ChatSessionResponse, MessageInput
from app.api.history import log_history

router = APIRouter()

@router.post("/sessions")
def create_chat_session(req: ChatSessionCreate, db: Session = Depends(get_db)):
    """
    CREATE: Spawns a brand new chat session, optionally linked to a dataset or forecast session
    to ground the conversation.
    """
    # Verify relations if provided
    if req.dataset_id:
        ds = db.query(DBDataset).filter(DBDataset.id == req.dataset_id).first()
        if not ds:
            raise HTTPException(status_code=404, detail="Dataset not found")
    if req.forecast_session_id:
        fs = db.query(DBForecastSession).filter(DBForecastSession.id == req.forecast_session_id).first()
        if not fs:
            raise HTTPException(status_code=404, detail="Forecast Session not found")

    title = req.title or "New Analytical Conversation"
    
    db_chat = DBChatSession(
        dataset_id=req.dataset_id,
        forecast_session_id=req.forecast_session_id,
        title=title,
        messages_json=json.dumps([
            {
                "role": "assistant",
                "content": "Hello! I am your AI Forecasting Analyst. Ask me anything about your loaded datasets, AutoML comparison results, or fine-tuning gains.",
                "timestamp": datetime.datetime.utcnow().isoformat()
            }
        ])
    )
    db.add(db_chat)
    db.commit()
    db.refresh(db_chat)
    
    return {
        "success": True,
        "message": "Chat session created successfully",
        "chatSession": {
            "id": db_chat.id,
            "title": db_chat.title,
            "datasetId": db_chat.dataset_id,
            "forecastSessionId": db_chat.forecast_session_id,
            "createdAt": db_chat.created_at.isoformat(),
            "messages": json.loads(db_chat.messages_json)
        }
    }

@router.get("/sessions")
def list_chat_sessions(db: Session = Depends(get_db)):
    """READ: Lists all past and active chat sessions."""
    sessions = db.query(DBChatSession).all()
    results = []
    for s in sessions:
        results.append({
            "id": s.id,
            "title": s.title,
            "datasetId": s.dataset_id,
            "forecastSessionId": s.forecast_session_id,
            "createdAt": s.created_at.isoformat()
        })
    return results

@router.get("/sessions/{id}")
def get_chat_session(id: int, db: Session = Depends(get_db)):
    """READ: Retrieves full message logs and structural bindings of a chat session."""
    db_chat = db.query(DBChatSession).filter(DBChatSession.id == id).first()
    if not db_chat:
        raise HTTPException(status_code=404, detail="Chat session not found")
        
    return {
        "id": db_chat.id,
        "title": db_chat.title,
        "datasetId": db_chat.dataset_id,
        "forecastSessionId": db_chat.forecast_session_id,
        "createdAt": db_chat.created_at.isoformat(),
        "messages": json.loads(db_chat.messages_json)
    }

@router.put("/sessions/{id}")
def update_chat_session_title(id: int, req: ChatSessionUpdate, db: Session = Depends(get_db)):
    """UPDATE: Renames the conversation thread."""
    db_chat = db.query(DBChatSession).filter(DBChatSession.id == id).first()
    if not db_chat:
        raise HTTPException(status_code=404, detail="Chat session not found")
        
    db_chat.title = req.title
    db.commit()
    db.refresh(db_chat)
    
    return {
        "success": True,
        "message": "Chat session title updated.",
        "chatSession": {
            "id": db_chat.id,
            "title": db_chat.title
        }
    }

@router.delete("/sessions/{id}")
def delete_chat_session(id: int, db: Session = Depends(get_db)):
    """DELETE: Clears conversation history and removes the session."""
    db_chat = db.query(DBChatSession).filter(DBChatSession.id == id).first()
    if not db_chat:
        raise HTTPException(status_code=404, detail="Chat session not found")
        
    db.delete(db_chat)
    db.commit()
    return {
        "success": True,
        "message": "Chat session deleted successfully."
    }

@router.post("/sessions/{id}/message")
def post_chat_message(id: int, req: MessageInput, db: Session = Depends(get_db)):
    """
    DISPATCH: Appends user's natural language question, pulls linked forecasting results
    or dataset statistics as context, prompts Groq LLM, and logs the strategic response (UPDATE).
    """
    db_chat = db.query(DBChatSession).filter(DBChatSession.id == id).first()
    if not db_chat:
        raise HTTPException(status_code=404, detail="Chat session not found")
        
    messages = json.loads(db_chat.messages_json)
    
    # Append the user's message
    user_msg = {
        "role": "user",
        "content": req.content,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
    messages.append(user_msg)
    
    # Compile grounding context from linked entities if available
    grounding_context = ""
    
    if db_chat.forecast_session_id:
        fs = db.query(DBForecastSession).filter(DBForecastSession.id == db_chat.forecast_session_id).first()
        if fs:
            grounding_context += f"\n--- LINKED FORECAST RESULTS ---\n"
            grounding_context += f"Session Name: {fs.name}\n"
            grounding_context += f"Target Column: {fs.target_col}\n"
            grounding_context += f"Date Column: {fs.date_col}\n"
            grounding_context += f"Forecast Horizon: {fs.horizon} intervals\n"
            grounding_context += f"Best AutoML Model: {fs.best_model_name}\n"
            grounding_context += f"Model MAPE Score: {fs.mape or 'N/A'}%\n"
            grounding_context += f"Is Model Fine-Tuned/Optimized: {'Yes' if fs.is_fine_tuned == 1 else 'No'}\n"
            if fs.is_fine_tuned == 1:
                grounding_context += f"Optimized Hyperparameters: {fs.tuned_hyperparameters_json}\n"
                
            # Parse subset of actuals & predictions for the LLM
            hist_vals = json.loads(fs.historical_data_json)
            pred_vals = json.loads(fs.forecast_data_json)
            
            # Take last 10 historical values and first 15 forecast values to remain token-friendly
            grounding_context += f"Last 10 Historical Points: {str(hist_vals[-10:] if len(hist_vals) > 10 else hist_vals)}\n"
            grounding_context += f"Predicted Forecast Points: {str(pred_vals[:15] if len(pred_vals) > 15 else pred_vals)}\n"
            if fs.ai_insights:
                grounding_context += f"AutoML Executive Briefing: {fs.ai_insights[:1500]} (truncated)\n"
                
    elif db_chat.dataset_id:
        ds = db.query(DBDataset).filter(DBDataset.id == db_chat.dataset_id).first()
        if ds:
            grounding_context += f"\n--- LINKED DATASET METRICS ---\n"
            grounding_context += f"Dataset Name: {ds.name}\n"
            grounding_context += f"Description: {getattr(ds, 'description', None) or 'N/A'}\n"
            grounding_context += f"Row Count: {getattr(ds, 'row_count', 'N/A')}\n"
            grounding_context += f"Columns: {getattr(ds, 'columns_json', 'N/A')}\n"
            # A real few-row preview, loaded the same proven way
            # dashboard.py does it — DBDataset has no `csv_content`
            # field (that was the actual bug crashing every message).
            try:
                preview_df = load_dataset(db_chat.dataset_id, db)
                grounding_context += f"Dataset Preview Sample (first 5 rows):\n{preview_df.head(5).to_string()}\n"
            except Exception:
                pass

    # ------------------------------------------------------------------
    # LIVE DATA QUERY: actually run the user's question against the real
    # data (instead of only describing it), so questions like "what's
    # total revenue for March" or "which product will sell best next
    # quarter" get a computed answer, not a guess from a text preview.
    #
    # Uses load_dataset() — the same loader dashboard.py already relies
    # on — so this works uniformly whether the dataset is CSV, Excel, or
    # a connected MySQL database, without guessing at storage-specific
    # fields like a raw csv_content column (which doesn't actually exist
    # on DBDataset and was crashing every message before this fix).
    # ------------------------------------------------------------------
    data_query_result = None

    linked_dataset_id = None
    if db_chat.dataset_id:
        linked_dataset_id = db_chat.dataset_id
    elif db_chat.forecast_session_id:
        fs_for_dataset = db.query(DBForecastSession).filter(DBForecastSession.id == db_chat.forecast_session_id).first()
        linked_dataset_id = getattr(fs_for_dataset, "dataset_id", None) if fs_for_dataset else None

    if linked_dataset_id:
        try:
            live_df = load_dataset(linked_dataset_id, db)
            data_query_result = QueryService.handle_natural_language_query(
                req.content,
                dataframe_context=live_df
            )
        except Exception as load_err:
            data_query_result = {
                "success": False,
                "answer": f"Could not load dataset for live query: {str(load_err)}"
            }

    if data_query_result:
        if data_query_result.get("success"):
            grounding_context += "\n--- LIVE DATA QUERY (executed against the real dataset just now) ---\n"
            grounding_context += f"Generated Query: {data_query_result.get('generated_code', 'N/A')}\n"
            grounding_context += f"Computed Result: {data_query_result.get('data')}\n"
        else:
            grounding_context += "\n--- LIVE DATA QUERY ATTEMPT (failed) ---\n"
            grounding_context += f"{data_query_result.get('answer')}\n"

    # Assemble prompt
    history_str = ""
    # Take last 6 messages to preserve conversation context
    recent_msgs = messages[-7:-1] if len(messages) > 7 else messages[:-1]
    for m in recent_msgs:
        history_str += f"{m['role'].upper()}: {m['content']}\n"
        
    system_prompt = (
        "You are an elite Business Analytics & Machine Learning assistant.\n"
        "Ground your answers tightly in any attached datasets, forecasting scores, or optimization results.\n"
        "You write like a sharp analyst in a chat app, not a report generator: short, direct, skimmable."
    )

    # When the live data query returned a list/dict of multiple items
    # (e.g. a product ranking), the frontend renders that as a real
    # table/bar chart on its own — so the LLM shouldn't re-type every
    # row as prose. It just needs to add the 1-2 sentences of insight
    # a table can't say by itself.
    has_tabular_result = (
        data_query_result
        and data_query_result.get("success")
        and isinstance(data_query_result.get("data"), (dict, list))
        and len(data_query_result.get("data") or []) > 1
    )

    tabular_instruction = (
        "5. A table/chart of the full results is ALREADY being shown to the user separately — "
        "do NOT re-list every row or item yourself. Write only 2-3 short sentences of genuine "
        "insight (e.g. what stands out, a pattern, a recommendation), not a restatement of the data.\n"
        if has_tabular_result else
        "5. If a \"LIVE DATA QUERY\" result is present above, it was just computed directly from the "
        "user's real data — treat its Computed Result as ground truth and build your answer around it "
        "rather than estimating your own number.\n"
    )

    prompt = f"""
    You are answering a user question regarding a forecasting model or dataset.
    
    {grounding_context}
    
    RECENT CONVERSATION HISTORY:
    {history_str}
    
    USER'S NEW QUESTION:
    "{req.content}"
    
    INSTRUCTIONS:
    1. Deliver a highly professional, accurate, data-backed analytical response.
    2. Reference specific dates, values, MAPE improvements, or hyperparameters if present.
    3. Maintain an executive yet conversational tone. Be clear and specific.
    4. Do not make up facts; if data is not present in the context, clearly request the user to run an AutoML forecast or upload a file.
    {tabular_instruction}    6. Keep the whole response under ~80 words unless the question genuinely requires more (e.g. a multi-part strategic explanation).
    """
    
    try:
        # Prompt Groq
        ai_response_text = LLMService._generate_completion(prompt, system_prompt)
    except Exception as e:
        ai_response_text = f"I encountered an error querying the model: {str(e)}. Please check your Groq API key configuration."

    assistant_msg = {
        "role": "assistant",
        "content": ai_response_text,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
    messages.append(assistant_msg)
    
    # Save back to database
    db_chat.messages_json = json.dumps(messages)
    db.commit()
    db.refresh(db_chat)

    log_history(
        db,
        action="AI Chat",
        description=req.content[:255],
        type="chat",
        status="Success"
    )
    
    return {
        "success": True,
        "newMessage": assistant_msg,
        "dataQuery": data_query_result,
        "chatSession": {
            "id": db_chat.id,
            "title": db_chat.title,
            "messages": messages
        }
    }