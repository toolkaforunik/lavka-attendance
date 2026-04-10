import asyncio
import json
import logging
from datetime import date, datetime
from typing import Any, Dict, List, Optional

from backend.attendance import get_user_points
from backend.database import DBModel
from backend.mirea_api.get_lesson_attendance import (
    AttendanceParser,
    get_attendance_report,
    get_disciplines,
    get_visiting_logs,
)
from backend.mirea_api.protobuf_decoder import timestamp_to_datetime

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


def _find_student_uuid(students: Dict[str, Dict], user_fio: str) -> Optional[str]:
    """
    Ищет UUID студента в словаре студентов по ФИО.
    Поддерживает как короткий формат "Фамилия И. О.", так и полный "Фамилия Имя Отчество".
    """
    if not user_fio:
        return None

    user_fio_lower = user_fio.lower().strip()

    # Извлекаем фамилию из ФИО пользователя
    user_surname = user_fio_lower.split()[0] if user_fio_lower else ""

    # Точное совпадение
    for uuid, info in students.items():
        if info.get("fio", "").lower().strip() == user_fio_lower:
            return uuid

    # Совпадение по фамилии + первая буква имени
    for uuid, info in students.items():
        student_surname = info.get("surname", "").lower().strip()
        if student_surname == user_surname:
            return uuid

    # Совпадение по фамилии из ФИО
    for uuid, info in students.items():
        fio_parts = info.get("fio", "").lower().split()
        if fio_parts and fio_parts[0] == user_surname:
            return uuid

    return None


async def _get_attendance_forecast(
    db: DBModel,
    tg_userid: int,
) -> List[Dict[str, Any]]:
    """
    Рассчитывает предварительные баллы за посещаемость по каждой дисциплине.

    Формула: 30 / (всего_занятий − кол_У) × кол_посещений(+)
    - "+" — посещение, даёт баллы
    - "Н" — неявка, 0 баллов, но считается в знаменателе
    - "У" — уважительная, убирается из знаменателя
    - Будущие занятия (после сегодня) считаются как "Н"
    """
    user_agent = await db.get_user_agent(tg_userid)
    user_fio = await db.get_fio(tg_userid)

    # Получаем cookies
    cookie_record = await db.get_cookie(tg_userid)
    if not cookie_record or not cookie_record.get("cookies"):
        raise Exception("Cookies не найдены")

    cookies = json.loads(cookie_record["cookies"])

    # Получаем семестры
    logs = await get_visiting_logs(cookies, user_agent)
    if not logs:
        raise Exception("Не удалось получить список семестров")

    current_log = logs[0]

    # Получаем дисциплины
    disciplines = await get_disciplines(current_log["id"], cookies, user_agent)
    if not disciplines:
        raise Exception("Не удалось получить список дисциплин")

    today = date.today()
    parser = AttendanceParser()
    results = []

    # Запрашиваем отчёты параллельно (до 5 одновременно чтобы не перегружать API)
    semaphore = asyncio.Semaphore(5)

    async def process_discipline(disc: Dict) -> Optional[Dict[str, Any]]:
        async with semaphore:
            try:
                report_data = await get_attendance_report(
                    disc["id"], current_log["id"], cookies, user_agent
                )
                if not report_data:
                    return None

                parsed = parser.parse(report_data)
                students = parsed["students"]
                lessons = parsed["lessons"]
                attendance = parsed["attendance"]

                if not students or not lessons:
                    return None

                # Ищем текущего пользователя
                student_uuid = _find_student_uuid(students, user_fio)
                if not student_uuid:
                    logger.warning(
                        f"Не найден студент {user_fio} в дисциплине {disc['name']}"
                    )
                    return None

                total_lessons = len(lessons)
                count_present = 0  # +
                count_excused = 0  # У
                count_absent = 0   # Н
                count_future = 0   # будущие (считаются как Н)
                future_lessons = []  # список будущих занятий

                for lesson in lessons:
                    lesson_date_str = lesson.get("date", "")
                    lesson_time_str = lesson.get("time", "")
                    lesson_type_str = lesson.get("type", "")
                    lesson_index = lesson.get("index")

                    # Определяем, прошло ли занятие
                    is_future = False
                    try:
                        if lesson_date_str and "-" in lesson_date_str:
                            lesson_date = datetime.strptime(
                                lesson_date_str, "%Y-%m-%d"
                            ).date()
                            is_future = lesson_date > today
                    except (ValueError, TypeError):
                        pass

                    if is_future:
                        count_future += 1
                        future_lessons.append({
                            "date": lesson_date_str,
                            "time": lesson_time_str,
                            "type": lesson_type_str,
                            "will_attend": False,
                        })
                        continue

                    # Получаем статус студента для этого занятия
                    lesson_att = attendance.get(lesson_index, {})
                    status_code = lesson_att.get(student_uuid, 0)

                    if status_code == 3:
                        count_present += 1
                    elif status_code == 2:
                        count_excused += 1
                    else:
                        count_absent += 1

                # Сортируем будущие занятия по дате
                future_lessons.sort(key=lambda x: x["date"])

                denominator = total_lessons - count_excused
                if denominator <= 0:
                    score = 30.0
                else:
                    score = (30.0 / denominator) * count_present

                score = round(score, 2)

                return {
                    "subject": disc["name"],
                    "score": score,
                    "max_score": 30.0,
                    "total_lessons": total_lessons,
                    "present": count_present,
                    "absent": count_absent,
                    "excused": count_excused,
                    "future": count_future,
                    "future_lessons": future_lessons,
                }

            except Exception as e:
                logger.error(
                    f"Ошибка расчёта для {disc['name']}: {e}", exc_info=True
                )
                return None

    tasks = [process_discipline(disc) for disc in disciplines]
    raw_results = await asyncio.gather(*tasks, return_exceptions=True)

    for result in raw_results:
        if isinstance(result, dict):
            results.append(result)

    # Сортируем по названию
    results.sort(key=lambda x: x["subject"])
    return results
