# BrainRot AI Web Application (React + Express + Gemini)

## Run on Windows (One-Click)
1. Install Node.js 20+ (LTS) from https://nodejs.org/ if not already installed.
2. Double-click `run_web_app.bat`.
3. On first run, it installs packages (`npm install --legacy-peer-deps`) and opens `.env` in Notepad so you paste your `GEMINI_API_KEY` (`AIza...`) once and save.
4. Your browser opens automatically at http://localhost:3000.

## Run Manually (Any OS)
```bash
npm install --legacy-peer-deps
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="YOUR_AIza_KEY"
npm run dev
```
