import sys
import os

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base, SessionLocal
from app.api.v1.router_api import api_router
from app.api.v1.facilitator import facilitator_router
from app.seed import seed_database

# Create Database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="XMesh — The Marketplace & Commerce Hub for x402 AI Services",
    description="Production-ready SaaS platform consuming official x402 Facilitator endpoints.",
    version=settings.PROJECT_VERSION,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

@app.get("/")
def root():
    return {
        "name": "XMesh — Marketplace & Commerce Hub for x402 AI Services",
        "version": settings.PROJECT_VERSION,
        "x402_facilitator_compliance": "v1.0-official",
        "docs": "/docs"
    }

# Mount routers
app.include_router(api_router, prefix=settings.API_V1_STR)
app.include_router(facilitator_router, prefix=settings.API_V1_STR)

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8008))
    host = os.getenv("HOST", "127.0.0.1")
    uvicorn.run("app.main:app", host=host, port=port, reload=True)
