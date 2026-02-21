# get_james_employed.ai

> 🎯 AI-powered job hunting agent — scrapes Google Jobs, LinkedIn, and Indeed; analyzes ATS keywords locally; generates elite Gemini/ChatGPT prompts to tailor your resume.

## Architecture

```
Frontend (Vite + Vanilla JS)  ←→  Express API  ←→  Puppeteer Scrapers
         ↓                              ↓                    ↓
   localStorage              Local ATS Engine         Google / LinkedIn / Indeed
```

- **Zero external API calls** for core functionality
- **100% local** — your resume data never leaves your machine
- **3 live sources** — Puppeteer scrapes real job boards in real-time
- **Smart caching** — 30-min server-side cache with LRU eviction

## Quick Start

```bash
# Install dependencies
npm install

# Start both frontend + backend
npm start

# Or run separately:
npm run dev      # Vite frontend on :5173
npm run server   # Express backend on :3001
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Features

| Feature | Description |
|---------|-------------|
| 🔍 **Job Scraping** | Google Jobs, LinkedIn, Indeed via headless Puppeteer |
| 📊 **ATS Analysis** | Local keyword matching with 200+ skill taxonomy |
| ✨ **Prompt Generator** | Resume tailor, cover letter, interview prep, networking |
| ⭐ **Job Bookmarks** | Save and filter jobs by source |
| 📈 **Resume Quality** | Score format, metrics, verbs, and structure |
| 🔒 **100% Private** | All data stays in your browser's localStorage |
| ⚡ **Smart Cache** | 30-min server cache to avoid redundant scraping |
| 📡 **Live Progress** | SSE-powered real-time scraping progress bar |

## Tech Stack

- **Frontend**: Vite, Vanilla JS, CSS (no frameworks)
- **Backend**: Node.js, Express
- **Scraping**: Puppeteer, Cheerio
- **Analysis**: Custom keyword taxonomy engine

## Project Structure

```
├── index.html          # App shell
├── index.css           # Full stylesheet
├── vite.config.js      # Vite dev server + API proxy
├── server/
│   ├── index.js        # Express entry point
│   ├── routes/
│   │   ├── jobs.js     # /api/jobs/* endpoints
│   │   └── resume.js   # /api/resume/* endpoints
│   ├── services/
│   │   ├── scraper.js  # Puppeteer scraping engine
│   │   └── ai.js       # ATS analysis + prompt generation
│   └── utils/
│       └── keywords.js # Skill taxonomy + extraction
└── src/
    ├── main.js         # Client-side routing + state
    ├── utils/
    │   └── api.js      # API client
    └── pages/
        ├── dashboard.js
        ├── search.js
        ├── profile.js
        └── tailor.js
```

## License

MIT
