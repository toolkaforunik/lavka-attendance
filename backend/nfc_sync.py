"""Синхронизация NFC карт с proxy-api (mirea-nfc-pass-api)."""

import logging

import aiohttp

from backend.config import PROXY_API_URL, PROXY_API_SERVICE_KEY

logger = logging.getLogger(__name__)


async def sync_delete_nfc_card_proxy(card_id: int):
    """Удаляет NFC карту из proxy-api по card_id (NFC ID)."""
    if not PROXY_API_URL:
        return
    try:
        url = f"{PROXY_API_URL.rstrip('/')}/api/service/nfc/cards/{card_id}"
        async with aiohttp.ClientSession() as session:
            async with session.delete(
                url, headers={"X-Service-API-Key": PROXY_API_SERVICE_KEY}
            ) as resp:
                if resp.status == 200:
                    logger.info(f"Synced NFC card {card_id} deletion to proxy-api")
                elif resp.status == 404:
                    logger.debug(f"NFC card {card_id} not found in proxy-api")
                else:
                    text = await resp.text()
                    logger.warning(f"Proxy-api delete failed ({resp.status}): {text}")
    except Exception as e:
        logger.warning(f"Failed to sync NFC card deletion to proxy-api: {e}")
