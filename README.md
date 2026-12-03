# AI Resume Improver (React + Django + Gemini)

Full-stack AI Resume Improver built for VS Code with a React (Vite) frontend and a Django + DRF backend using `google-genai` structured outputs.

## Quick Start

### 1. Backend (Django)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # Add your GEMINI_API_KEY
python manage.py migrate
python manage.py runserver 8000
```

### 2. Frontend (React)
```bash
cd frontend
npm install
npm run dev
```
