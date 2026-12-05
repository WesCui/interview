from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services.storage.knowledge import (
    get_history,
    get_mistakes,
    get_overview,
    get_summary,
    reset_all,
    set_bookmark,
)

router = APIRouter()
ABILITY_SESSION_TYPES = ("assist", "practice")


class BookmarkBody(BaseModel):
    bookmarked: bool = True


@router.get("/knowledge/summary")
async def api_knowledge_summary():
    return {"tags": get_summary(ABILITY_SESSION_TYPES)}


@router.get("/knowledge/history")
async def api_knowledge_history(page: int = 1, page_size: int = 20):
    return get_history(page, page_size, ABILITY_SESSION_TYPES)


@router.delete("/knowledge/reset")
async def api_knowledge_reset():
    reset_all()
    return {"ok": True}


@router.get("/growth/overview")
async def api_growth_overview():
    return get_overview(ABILITY_SESSION_TYPES)


@router.get("/growth/mistakes")
async def api_growth_mistakes(limit: int = 50):
    return {"items": get_mistakes(ABILITY_SESSION_TYPES, limit=limit)}


@router.post("/growth/mistakes/{record_id}")
async def api_growth_toggle_mistake(record_id: int, body: BookmarkBody):
    ok = set_bookmark(record_id, body.bookmarked)
    if not ok:
        raise HTTPException(404, "记录不存在")
    return {"ok": True, "bookmarked": body.bookmarked}
