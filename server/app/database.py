from typing import Optional
import certifi
from pymongo import AsyncMongoClient, ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase
from app.config import settings

_client: Optional[AsyncMongoClient] = None
_db: Optional[AsyncDatabase] = None


async def connect_to_mongo() -> AsyncDatabase:
    global _client, _db
    if not settings.MONGO_URI:
        raise RuntimeError("MONGO_URI is not configured in server/.env")

    client_kwargs = {"serverSelectionTimeoutMS": 10000}
    if settings.MONGO_URI.startswith("mongodb+srv://") or "tls=true" in settings.MONGO_URI.lower():
        client_kwargs["tlsCAFile"] = certifi.where()

    _client = AsyncMongoClient(settings.MONGO_URI, **client_kwargs)
    _db = _client[settings.MONGO_DB_NAME]

    # Verify connection
    await _client.admin.command("ping")

    # Ensure indexes
    await _db.users.create_index([("email", ASCENDING)], unique=True)
    await _db.users.create_index([("employeeCode", ASCENDING)], unique=True)
    await _db.attendances.create_index(
        [("user", ASCENDING), ("date", ASCENDING)], unique=True
    )
    await _db.attendances.create_index([("date", DESCENDING)])
    await _db.leave_transactions.create_index(
        [("user", ASCENDING), ("createdAt", DESCENDING)]
    )

    return _db


async def close_mongo_connection() -> None:
    global _client, _db
    if _client is not None:
        await _client.close()
        _client = None
        _db = None


def get_db() -> AsyncDatabase:
    if _db is None:
        raise RuntimeError("Database not initialized. Call connect_to_mongo() first.")
    return _db
