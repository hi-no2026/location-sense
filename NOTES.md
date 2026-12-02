# Location Sense — notes

## How to run
1. Open a terminal in this folder.
2. Run: `node server.js`
3. Open http://localhost:3000 in a browser.

The model used is `gpt-5.6-luna`. The server connects to the AI through `getKey()` in `getKey.js`; the Keygen URL, token, and returned API key never go to the page. `.env` is ignored by Git.

After each save point, push it to GitHub.

## Done in Version 1
- Saved the project brief in `BRIEF.md` and send it as the AI's system instructions with every request.
- Added one main flow: enter a place, wait while the AI checks it, and read the possible difficulties.
- Added online fact lookup through the AI request, clear AI safety language, and a friendly error when the key or internet is unavailable.
- Added a few example place prompts and a visual explanation of how this differs from tools that focus mainly on relevant directions.
- Added browser `localStorage` saves in one small file: `public/app.js`. No real people or database are used.
- Saves on this computer only for now.
- Added a clearly labeled offline fallback: if the online AI key or connection is unavailable, a place-aware general hazard guide still appears so the MVP can be demonstrated safely. A valid `OPENAI_API_KEY` enables the online fact lookup again.
- The server gets and caches AI keys through `getKey()`, refreshes them when they expire or OpenAI rejects one, and shows MindDo error messages while logging their fixes.

## Put online with Vercel
- Vercel runs the page from `public/` and the AI server as the `api/analyze.js` function.
- In Vercel Project Settings → Environment Variables, add `KEYGEN_URL` and `KEYGEN_TOKEN` for the environments where you deploy (Preview and/or Production). Never paste the token or returned API key into GitHub or the page.
- No other Vercel setting is needed. The included `vercel.json` handles the page and API route.
- Local testing still uses `node server.js` and the two MindDo values in `.env`. The project will display the MindDo error message if those values are missing or invalid.

## Maybe Later
- Add a map and exact route information.
- Add voice input and text-to-speech.
- Let a trusted accessibility reviewer test the wording.
- Add a real database after the Version 1 demo is proven.
- Add a way to cite and review the online sources used by the AI.
