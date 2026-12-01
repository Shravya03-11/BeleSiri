# BeleSiri (ಬೆಳೆಸಿರಿ) — Intelligent Agricultural Surplus Management & Redistribution

**Tagline:** *ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ.*

BeleSiri connects farmers with suitable alternative buyers and calculates realistic net returns after transportation, handling, and commission so unsold perishable produce is rescued before losing value.

---

## Architecture

- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS, fluid `clamp()` typography, structured 6-language JSON translations (`kn`, `en`, `te`, `ta`, `hi`, `ml`), browser Speech Recognition + Speech Synthesis voice assistant with manual fallback.
- **Backend (`backend/`)**: Python FastAPI + Pydantic v2 + SQLite (`belesiri.db`), deterministic rule-based matching & net-return optimization engine (`engine.py`), and AGMARKNET / CSV market data integration (`market_service.py`).
- **Containers**: `backend/Dockerfile`, `frontend/Dockerfile` (Nginx + `/api` reverse proxy), and `docker-compose.yml` with persistent `belesiri_data` volume.

---

## Quick Start with Docker

```bash
cp .env.example .env
docker compose up --build
```

- **Web App:** http://localhost:3000
- **Backend API & Swagger Docs:** http://localhost:8000/docs

---

## Local Development Setup

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Run tests:
```powershell
pytest -v test_engine.py
```

### 2. Frontend (Vite + React)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173/

---

## Market Data & Transparency

- **AGMARKNET Live Sync:** Set `DATA_GOV_API_KEY` in `.env` (from `data.gov.in`) and trigger `POST /api/market-prices/sync` or use the **Market Data** tab in the Buyer Portal.
- **CSV Import:** Upload or paste AGMARKNET-format CSV rows via `POST /api/market-prices/import-csv` (prices in Quintal or kg are normalized to `₹/kg`).
- **Demonstration Seed Data:** Pre-seeded Karnataka records (Chikkaballapur, Bengaluru Rural, Bengaluru across Tomatoes, Onions, Potatoes, Chrysanthemums, Marigold, and Jasmine) are explicitly labeled as `Demonstration Seed` / `Sample Data` and are never misrepresented as live prices.
