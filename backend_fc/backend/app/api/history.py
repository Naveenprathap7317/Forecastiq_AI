from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database import get_db, DBHistoryLog

router = APIRouter()


# =====================================================
# LOG HELPER
# =====================================================
# Called from other routers (upload, forecast, chats, dashboard, auth)
# right after the real action they're logging actually succeeds.
#
# Never raises: a logging failure should never break the feature that
# triggered it (e.g. a forecast should still return successfully even
# if, for some reason, writing the audit row fails). The caller's own
# db session/commit is used, so this only adds one extra row to an
# already-happening transaction rather than opening a new one.

def log_history(
    db: Session,
    action: str,
    description: str = "",
    type: str = "system",
    status: str = "Success",
    user_id: Optional[int] = None
):
    try:
        entry = DBHistoryLog(
            action=action,
            description=description,
            type=type,
            status=status,
            user_id=user_id
        )
        db.add(entry)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"[history log failed] action='{action}': {e}")


# =====================================================
# LIST HISTORY (with optional type/search filtering)
# =====================================================
# Path is "/logs" (not just "/") to match what the frontend's
# fetchHistoryLogs() was already calling before this router existed.

@router.get("/logs")
def list_history(
    type: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):

    query = db.query(DBHistoryLog)

    if type and type.lower() != "all":
        query = query.filter(DBHistoryLog.type == type)

    if search:
        like = f"%{search}%"
        query = query.filter(
            (DBHistoryLog.action.ilike(like))
            | (DBHistoryLog.description.ilike(like))
        )

    logs = (
        query
        .order_by(desc(DBHistoryLog.created_at))
        .limit(500)
        .all()
    )

    return [
        {
            "id": log.id,
            "action": log.action,
            "description": log.description,
            "type": log.type,
            "status": log.status,
            "user": log.user.username if log.user else "System",
            # created_at is stored as a naive UTC datetime
            # (datetime.utcnow()). Appending "Z" tells the browser's
            # Date parser this is UTC, so it converts to the user's
            # local time correctly instead of treating the raw UTC
            # clock numbers as if they were already local — without
            # this, times display ~5:30 hours off for IST users
            # (date usually still looks right since that offset
            # rarely crosses midnight, which matches "date correct,
            # time wrong").
            "time": log.created_at.isoformat() + "Z"
        }
        for log in logs
    ]