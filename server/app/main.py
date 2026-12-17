from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import settings
from app.database import close_mongo_connection, connect_to_mongo
from app.routers import attendance, auth, hr


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    yield
    await close_mongo_connection()


app = FastAPI(
    title="Employee Attendance Management System API",
    version="1.0.0",
    description="FastAPI + MongoDB REST API for Employee Attendance Management System",
    lifespan=lifespan,
)

# CORS configuration
allowed_origins = [
    origin.strip()
    for origin in settings.CLIENT_URL.split(",")
    if origin.strip()
]
for default_origin in (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "https://inner-eye-attendance.vercel.app",
    "https://client-azure-two.vercel.app",
):
    if default_origin not in allowed_origins:
        allowed_origins.append(default_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "detail": "Internal server error",
        },
    )


@app.get("/api/v1/health", tags=["Health"])
async def health_check():
    return {"success": True, "status": "ok", "service": "attendance-fastapi"}


app.include_router(auth.router)
app.include_router(attendance.router)
app.include_router(hr.router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=settings.PORT, reload=True)
