import logging

from fastapi import APIRouter, Depends, HTTPException, status

from backend.attendance import EmailCodeRequiredError
from backend.dependencies import init_data
from backend.utils_helper import db

logger = logging.getLogger(__name__)

from .crud import _get_attendance_forecast, _get_compare_points, _getter_pr

router = APIRouter(prefix="/api", tags=["Point"])


@router.get("/get_points")
async def get_us_point(tg_userid=Depends(init_data)):
    """
    Получает баллы пользователя.

    Args:
        tg_userid: Telegram ID пользователя из зависимости init_data

    Returns:
        Баллы пользователя

    Raises:
        HTTPException: При ошибке получения баллов (статус 500)
    """
    try:
        await db.connect()

        res = await _getter_pr(db, tg_userid)
        return res

    except EmailCodeRequiredError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email code required",
        )
    except Exception as e:
        logger.error(f"Error getting points for user {tg_userid}: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve points",
        )

    finally:
        await db.disconnect()


@router.get("/get_attendance_forecast")
async def get_attendance_forecast(tg_userid=Depends(init_data)):
    """
    Рассчитывает предварительные баллы за посещаемость по всем дисциплинам.

    Формула: 30 / (всего_занятий − кол_У) × кол_посещений(+)
    """
    try:
        await db.connect()

        res = await _get_attendance_forecast(db, tg_userid)
        return res

    except EmailCodeRequiredError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email code required",
        )
    except Exception as e:
        logger.error(f"Error getting attendance forecast for user {tg_userid}: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to calculate attendance forecast",
        )
    finally:
        await db.disconnect()


@router.post("/get_points_compare")
async def get_points_compare(data: dict, tg_userid=Depends(init_data)):
    """
    Сравнение баллов БРС нескольких пользователей из одной группы.

    Args:
        data: Словарь с ключом "user_ids" — список Telegram ID для сравнения
        tg_userid: Telegram ID запрашивающего пользователя

    Returns:
        Словарь с баллами выбранных пользователей
    """
    try:
        await db.connect()

        user_ids = data.get("user_ids", [])
        if not user_ids or not isinstance(user_ids, list):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="user_ids is required and must be a list",
            )

        if len(user_ids) > 10:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Maximum 10 users for comparison",
            )

        res = await _get_compare_points(db, tg_userid, user_ids)
        return res

    except HTTPException:
        raise
    except EmailCodeRequiredError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email code required",
        )
    except Exception as e:
        logger.error(f"Error comparing points: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to compare points",
        )
    finally:
        await db.disconnect()
