# Twiggy Genie — Deployment Guide

## Architecture

- **Frontend**: React + Vite → Vercel (deployed)
- **Backend**: Python FastAPI → Render (manual deploy required — needs your Render account)
- **AI**: Groq API (`GROQ_API_KEY` in backend env only — never exposed to frontend)
- **Data**: `restaurants.json`, `dishes.json`, `intents.json` at repo root (read by backend)

## 1. Backend → Render (manual, ~5 min)

1. Push this repo to GitHub (or use Render's "Deploy from repo root" with the folder).
2. In Render dashboard → **New → Blueprint** and point it at `render.yaml`, **or** create a Web Service manually. Two supported configurations:

   **Option A — Root Directory `backend/`** (what `render.yaml` uses):
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

   **Option B — Root Directory = repository root** (e.g. service `twiggy-genie-backend`):
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - The root `main.py` re-exports the app from `backend/app/main.py`.
   - Do NOT use `uvicorn app.main:app` from the repo root — the `app` package only exists under `backend/`.

   - Health Check Path: `/health`
3. Environment variables (Render → Environment):
   - `GROQ_API_KEY` = your Groq key (already in root `.env`, copy it here)
   - `FRONTEND_URL` = `https://frontend-gamma-ecru-m8dndislo7.vercel.app`
   - `ENVIRONMENT` = `production`
   - `GROQ_MODEL` = `openai/gpt-oss-20b` (optional)
   - `PORT` is injected by Render automatically — do not set it.
4. Deploy. Your API will be at `https://<service-name>.onrender.com`.
   - Verify: `https://<service-name>.onrender.com/health` → `{"status":"ok"}`
   - Swagger docs: `https://<service-name>.onrender.com/docs`

> Note: dataset JSON files are read from the repo root (`DATA_DIR` defaults to
> the parent of `backend/`), so keep `restaurants.json`, `dishes.json`,
> `intents.json` at the repository root.

## 2. Frontend → Vercel (CLI)

Already deployed once. After the Render backend URL exists:

```bash
cd frontend
# set the backend URL for production builds
vercel env add VITE_API_BASE_URL production   # paste: https://<service>.onrender.com
vercel --prod --yes                            # rebuild + redeploy
```

Current deployment: https://frontend-gamma-ecru-m8dndislo7.vercel.app
(it was deployed before the backend URL existed, so API calls will 404 until
the env var above is set and the frontend is redeployed).

## 3. Local development

```bash
# terminal 1 — backend (reads root .env for GROQ_API_KEY)
cd backend && python -m uvicorn app.main:app --port 8000 --reload

# terminal 2 — frontend (Vite proxies /api -> localhost:8000)
cd frontend && npm run dev
```

## 4. Evaluation suite

```bash
cd backend && python run_eval.py
```

Runs all 40 intents from `intents.json` through the assistant pipeline and
verifies diet, allergens, budgets, clarifications, confirmations, the ₹2000
rule and prompt-injection resistance. Latest run: **40/40 passed**.

## API overview (see /docs for full OpenAPI)

- `GET /health`, `GET /api/meta`
- `GET /api/restaurants`, `GET /api/restaurants/{id}`, `GET /api/restaurants/{id}/menu`
- `GET /api/dishes`
- `POST/GET /api/cart`, `POST /api/cart/{id}/items`, `PATCH/DELETE /api/cart/{id}/items/{dish}`
- `GET /api/cart/{id}/eta?lat=&lng=`
- `POST /api/cart/{id}/checkout` (confirm → confirm_large_order flow)
- `GET /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/status`
- `POST /api/assistant/chat`
