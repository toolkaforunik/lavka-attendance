import asyncio
import logging
from typing import Dict, List

from backend.attendance import get_user_points
from backend.database import DBModel

logger = logging.getLogger(__name__)


async def _getter_pr(db: DBModel, tg_userid: int):
    """
    Получает баллы пользователя с использованием его user agent.

    Args:
        db: Экземпляр модели базы данных
        tg_userid: Telegram ID пользователя

    Returns:
        Результат запроса баллов пользователя

    Raises:
        Exception: При ошибке получения данных
    """
    try:
        user_agent = await db.get_user_agent(tg_userid)

        res = await get_user_points(db, tg_userid, user_agent)

        return res

    except Exception as e:
        raise e


async def _get_points_for_user(db: DBModel, tg_userid: int) -> Dict:
    """Получает баллы одного пользователя, возвращает dict с fio и points."""
    try:
        fio = await db.get_fio(tg_userid)
        if not fio:
            user = await db.get_user_by_id(tg_userid)
            fio = user.get("fio") if user else None
        if not fio:
            fio = f"Студент #{tg_userid}"

        user_agent = await db.get_user_agent(tg_userid)
        points = await get_user_points(db, tg_userid, user_agent)

        return {"tg_id": tg_userid, "fio": fio, "points": points}
    except Exception as e:
        logger.warning(f"Failed to get points for user {tg_userid}: {e}")
        return {"tg_id": tg_userid, "fio": f"Студент #{tg_userid}", "points": [], "error": str(e)}


async def _get_compare_points(db: DBModel, tg_userid: int, compare_ids: List[int]) -> Dict:
    """
    Получает баллы для нескольких пользователей из одной группы для сравнения.

    Args:
        db: Экземпляр модели базы данных
        tg_userid: ID запрашивающего пользователя
        compare_ids: Список ID пользователей для сравнения

    Returns:
        Словарь с результатами сравнения
    """
    # Проверяем, что запрашивающий пользователь в группе
    user = await db.get_user_by_id(tg_userid)
    if not user or not user.get("group_name"):
        raise Exception("Пользователь или группа не найдены")

    group_name = user["group_name"]

    # Проверяем, что все запрашиваемые пользователи из той же группы
    group_users = await db.get_users_from_group(group_name)
    group_tg_ids = {u["tg_userid"] for u in group_users}

    valid_ids = [uid for uid in compare_ids if uid in group_tg_ids]
    if not valid_ids:
        raise Exception("Нет доступных пользователей для сравнения")

    # Получаем баллы параллельно
    tasks = [_get_points_for_user(db, uid) for uid in valid_ids]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    users_data = []
    for result in results:
        if isinstance(result, Exception):
            continue
        if isinstance(result, dict):
            users_data.append(result)

    return {"users": users_data}
