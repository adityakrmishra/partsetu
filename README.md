# PartSetu

**Find a spare part that fits, nearby, when a production line has stopped.**

Built for Junction 2027, Problem Statement 2: *The Missing Spare Part*.

- **Live demo:** https://partsetu-axz2.onrender.com
- **Demo video:** https://youtu.be/6rGT1RUlzrI

![What was understood and who can help](docs/screenshots/1-understood-and-ranked.jpg)

## The problem

A line stops for want of a bearing, sensor, belt or valve that may be sitting unused a few kilometres away. Finding it means ringing round, stock lives in paper registers and rough spreadsheets, and the first part that turns up may not fit.

## Try it in a minute

1. Tap the example **6205 2RS C3 bearing gaya, 2 nos**.
2. See what was understood, who can help, and which near-misses were rejected and why.
3. Press **Send SOS to the best 3**.
4. Press **Open their phone** to answer as a supplier, or **Simulate replies (demo)**.
5. Press **Confirm this one**. A 4-digit pickup code appears.
6. Open the chosen supplier's phone again and enter the code.
7. Press **Part fitted, line running**.

No sign-up. Every visitor gets a private sandbox. All firms, stock and history are **fictional sample data**.

## What it does

| Need | How PartSetu handles it |
|---|---|
| People describe parts their own way | Reads English, Hinglish, Hindi, Marathi and Devanagari digits, or a QR sticker on the machine |
| The wrong part wastes hours | Checks sizes, seals, clearance, PNP/NPN and coil voltage, and gives the reason for each verdict |
| Speed matters most | Orders sources by estimated restart time (reply, packing, ride, handover), marked down for a weaker fit or an old record |
| Nobody wants to be spammed | Asks three sources at a time and widens the search when needed |
| Suppliers will not install an app | They answer from a link: no app, no login. Each firm also has a private live inbox |
| Stock data is poor or missing | Paste lines, upload Excel or CSV, or just answer alerts. Every yes and no is remembered |
| Firms will not expose their shelves | No browsing and no directory of stock. Names appear only after the factory confirms |
| Handover needs trust | 4-digit pickup code, and a return date for borrowed parts |
| A pilot must be measurable | Time to first yes, time to part in hand, fill rate and demand nobody could meet |

Six part families are checked in detail: bearings, V-belts, proximity sensors, pneumatic solenoid valves, contactors and oil seals. Anything else is matched on its words.

## Run it

Needs Node.js 22.13 or newer (below 25).

```bash
npm install
npm start        # http://localhost:3000
npm test
```

| Setting | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Web server port |
| `DATA_DIR` | `./data` | Where the SQLite file is kept |
| `WAVE_SECONDS` | `60` | Wait before asking three more sources |
| `AI_API_KEY` | unset | Turns on reading a photo of a paper stock register |
| `AI_BASE_URL` | Gemini's OpenAI-compatible endpoint | Any OpenAI-compatible vision API |
| `AI_MODEL` | `gemini-3.8-flash` | Model used for photos |

Photo reading is optional. It has been tested only against a stand-in for the AI service, not a real one. The model only copies out the lines; the same rules then read them, and a person checks them before anything is saved.

## Screens

| Supplier's phone, in Marathi | Confirmed, with pickup code |
|---|---|
| ![Supplier view](docs/screenshots/2-supplier-phone-marathi.jpg) | ![Pickup code](docs/screenshots/3-confirmed-pickup-code.jpg) |

## Deploy on Render (free)

1. Put this repository on GitHub.
2. In Render choose **New > Blueprint** and pick the repository. `render.yaml` sets everything up.

By hand instead: **New > Web Service**, build command `npm ci --omit=dev`, start command `npm start`, instance type Free.

A free Render service sleeps after 15 minutes without visitors, so the next visit takes about a minute to load. Data does not survive a restart, which suits a demo but not a real pilot.

## How it is built

Node's built-in HTTP server and SQLite, server-sent events for live updates, and plain JavaScript in the browser with no build step. One runtime dependency (QR codes).

```
server.js            starts the server and the alert-round timer
src/engine/          catalog, text parser, fit check, ranking
src/service.js       requests, alert rounds, replies, handover, metrics
src/http.js          routes, live updates, static files
src/files.js         CSV and XLSX reading
src/ai.js            optional register-photo reading
public/              the web app (English, Hindi, Marathi on the main screens)
test/                engine and end-to-end flow tests
```

The text parser and fit check are rules, not an AI model, so each verdict can be traced and checked.

## Assumptions and limits

- Restart time assumes 22 km/h on 1.3 times the straight-line distance, plus usual reply, packing and handover times.
- Alerts ring only while the inbox page is open. Reaching a closed phone needs SMS or the WhatsApp Business API.
- There is no phone-number login or firm verification yet. A real pilot needs both.
- The network, stores, Pulse and How it works screens, fit reasons and the event log are in English only.
- The fit check is a first filter. A technician still confirms the label before fitting.

## Rollout plan

1. **Weeks 1 to 4:** 8 to 10 factories and 3 bearing, belt and electrical dealers in Hingna MIDC, onboarded in person.
2. **Months 2 and 3:** Butibori and MIHAN, with industry associations vouching for who can join.
3. **Later:** other Vidarbha clusters. Dealers pay a small fee per filled order; asking stays free for factories.

Pilot targets: median time to first yes under 10 minutes, and over 60% of requests filled within 2 hours.
