"""
Обработка Telegram-апдейтов для long polling.
Логика идентична webhook-хэндлеру в views.py.
"""

import logging
from typing import Any, Dict

from backend.admin_endpoint_v1.crud import _create_user_part_1_new
from backend.config import (
    BOT_USERNAME,
    DONATE_URL,
    NEWS_CHANNEL_URL,
    WEBAPP_URL,
)
from backend.utils_helper import db

from .crud import (
    get_telegram_file,
    is_mirea_totp,
    parse_totp_qr,
    send_telegram_message,
)

logger = logging.getLogger(__name__)


async def process_update(data: Dict[str, Any]) -> None:
    """Обрабатывает один Telegram update (аналог telegram_webhook)."""
    try:
        if "message" not in data:
            return

        message = data["message"]
        chat_id = message.get("chat", {}).get("id")
        text = message.get("text", "")
        user_agent = message.get("from", {}).get("user_agent", "")

        # /start
        if text.strip().lower().startswith("/start"):
            parts = text.strip().split()
            if len(parts) > 1 and parts[1].startswith("ref_"):
                ref_code = parts[1]
                ref_url = f"https://t.me/{BOT_USERNAME}?start={ref_code}"

                await db.connect()
                try:
                    result = await _create_user_part_1_new(
                        db, chat_id, url=ref_url, user_agent=user_agent
                    )

                    if isinstance(result, list) and result[0] is None:
                        success_message = "🎉 Вы успешно зарегистрировались по реферальной ссылке!"
                        if not result[1]:
                            success_message += (
                                "\n⚠️ Внимание: вы зарегистрированы без прокси."
                            )
                        await send_telegram_message(chat_id, success_message)
                    else:
                        error_message = (
                            result.get("Exception", "Неизвестная ошибка")
                            if isinstance(result, dict)
                            else "Неизвестная ошибка"
                        )
                        if "user already exists" in str(error_message):
                            await send_telegram_message(
                                chat_id, "Вы уже зарегистрированы в системе."
                            )
                        elif "add_data_for_login_with_reff" in error_message:
                            await send_telegram_message(
                                chat_id, f'{error_message.split(":")[1]}'
                            )
                        else:
                            await send_telegram_message(
                                chat_id, f"Ошибка при регистрации: {error_message}"
                            )
                except Exception as e:
                    logger.error(
                        f"Ошибка при регистрации пользователя: {str(e)}",
                        exc_info=True,
                    )
                    await send_telegram_message(
                        chat_id, f"Произошла ошибка: {str(e)}"
                    )
                finally:
                    await db.disconnect()

                await _send_welcome(chat_id)
                return

            elif "donate" in text.strip().lower():
                await _send_donate(chat_id)
                return
            else:
                await _send_welcome(chat_id)
                return

        # Токены внешней авторизации
        elif len(text.strip()) >= 20 and not text.startswith("/"):
            token = text.strip()
            try:
                await db.connect()
                token_data = await db.get_external_token(token)

                if token_data:
                    if token_data["status"] == "pending":
                        user = await db.get_user_by_id(chat_id)
                        if user:
                            await db.approve_external_token(token, chat_id)
                            await send_telegram_message(
                                chat_id,
                                "✅ Авторизация успешна!\n\n"
                                f"Ваш Telegram ID: {chat_id}\n"
                                "Теперь вы можете использовать внешний сервис.",
                            )
                        else:
                            await send_telegram_message(
                                chat_id,
                                "❌ Вы не зарегистрированы в системе.\n"
                                "Сначала пройдите регистрацию через /start",
                            )
                    elif token_data["status"] == "approved":
                        await send_telegram_message(
                            chat_id, "ℹ️ Этот токен уже был подтвержден ранее."
                        )
                    elif token_data["status"] == "rejected":
                        await send_telegram_message(
                            chat_id, "ℹ️ Этот токен был отклонен."
                        )
            except Exception as e:
                logger.error(f"Ошибка при обработке токена: {e}", exc_info=True)
            finally:
                await db.disconnect()
            return

        # /delete_totp
        elif text.strip().lower() == "/delete_totp":
            try:
                await db.connect()
                user = await db.get_user_by_id(chat_id)
                if not user:
                    await send_telegram_message(
                        chat_id,
                        "❌ Вы не зарегистрированы в системе.",
                    )
                    return

                has_secret = await db.has_totp_secret(chat_id)
                if not has_secret:
                    await send_telegram_message(
                        chat_id,
                        "ℹ️ У вас нет сохранённого TOTP-ключа.",
                    )
                    return

                await db.delete_totp_secret(chat_id)
                await send_telegram_message(
                    chat_id,
                    "✅ TOTP-ключ удалён.\n\n"
                    "Теперь вам нужно будет вводить код вручную при входе в MIREA.",
                )
                logger.info(f"TOTP secret deleted for user {chat_id}")
            except Exception as e:
                logger.error(f"Ошибка при удалении TOTP: {e}", exc_info=True)
                await send_telegram_message(
                    chat_id, f"❌ Ошибка: {str(e)}"
                )
            finally:
                await db.disconnect()
            return

        # /donate
        elif text.strip().lower() == "/donate":
            await _send_donate(chat_id)
            return

        # Фото с QR-кодом
        elif "photo" in message:
            photos = message.get("photo", [])
            if photos:
                largest_photo = max(photos, key=lambda p: p.get("file_size", 0))
                file_id = largest_photo.get("file_id")

                try:
                    await db.connect()

                    user = await db.get_user_by_id(chat_id)
                    if not user:
                        await send_telegram_message(
                            chat_id,
                            "❌ Вы не зарегистрированы в системе.\n"
                            "Сначала пройдите регистрацию через /start",
                        )
                        return

                    image_bytes = await get_telegram_file(file_id)
                    if not image_bytes:
                        await send_telegram_message(
                            chat_id,
                            "❌ Не удалось загрузить изображение. Попробуйте ещё раз.",
                        )
                        return

                    secret, issuer = parse_totp_qr(image_bytes)

                    if not secret:
                        if issuer and "ключей" in str(issuer):
                            await send_telegram_message(
                                chat_id,
                                f"❌ {issuer}\n\n"
                                "Пожалуйста, экспортируйте только ключ от MIREA.\n"
                                "В Google Authenticator выберите один конкретный аккаунт "
                                "для экспорта.",
                            )
                        else:
                            await send_telegram_message(
                                chat_id,
                                "❌ QR-код не найден или не содержит TOTP-ключ.\n\n"
                                "Убедитесь, что вы отправляете скриншот с QR-кодом "
                                "из Google Authenticator (функция «Экспорт аккаунтов»).",
                            )
                        return

                    if not is_mirea_totp(issuer):
                        await send_telegram_message(
                            chat_id,
                            f"❌ Этот ключ не от MIREA.\n\n"
                            f"Издатель: {issuer or 'не указан'}\n\n"
                            "Пожалуйста, экспортируйте только ключ от аккаунта MIREA/РТУ.",
                        )
                        return

                    await db.set_totp_secret(chat_id, secret)

                    await send_telegram_message(
                        chat_id,
                        "✅ TOTP-ключ успешно сохранён!\n\n"
                        "Теперь код двухфакторной аутентификации будет "
                        "вводиться автоматически при входе в систему MIREA.\n\n"
                        "Вы можете удалить этот ключ в любой момент, "
                        "отправив команду /delete_totp",
                    )
                    logger.info(f"TOTP secret saved for user {chat_id}")

                except Exception as e:
                    logger.error(
                        f"Ошибка при обработке QR-кода: {str(e)}", exc_info=True
                    )
                    await send_telegram_message(
                        chat_id,
                        f"❌ Произошла ошибка при обработке QR-кода: {str(e)}",
                    )
                finally:
                    await db.disconnect()
                return

    except Exception as e:
        logger.error(f"Ошибка в обработке update: {str(e)}", exc_info=True)


async def _send_welcome(chat_id: int) -> None:
    webapp_button = {
        "inline_keyboard": [
            [
                {
                    "text": "Отметка посещаемости",
                    "web_app": {"url": WEBAPP_URL},
                }
            ],
            [
                {
                    "text": "🤝 Поддержать проект",
                    "url": DONATE_URL,
                }
            ],
        ]
    }
    welcome_message = (
        "👋 Привет! Я бот для отметки посещаемости.\n\n"
        "Нажмите на кнопку ниже, чтобы запустить приложение для отметки посещаемости.\n\n"
        f"Подпишись пожалуйста на новостной канал!\n{NEWS_CHANNEL_URL}\nТам всегда актуальная инфа"
    )
    await send_telegram_message(chat_id, welcome_message, webapp_button)


async def _send_donate(chat_id: int) -> None:
    donate_info_message = (
        "🙏 Спасибо за желание поддержать проект!\n\n"
        "Ваша поддержка помогает нам развивать сервис и делать его лучше.\n\n"
        f"Поддержать: {DONATE_URL}"
    )
    donate_button = {
        "inline_keyboard": [
            [
                {
                    "text": "🤝 Поддержать проект",
                    "url": DONATE_URL,
                }
            ],
        ]
    }
    await send_telegram_message(chat_id, donate_info_message, donate_button)
