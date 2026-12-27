<p align="center"><img src="docs/screens/cover.jpg" alt="EVO on a Mac and two iPhones: the Today page, the Abroad stamps and the IIT IIM page" width="100%"></p>

# EVO

**A personal event radar for Mumbai.** Every night it reads about 100 public websites, throws out what you can't enter, joins the duplicates, and pins what's left on a paper noticeboard you can carry on your phone.

[![Tests](https://github.com/VibhuParab7/evo-event-radar/actions/workflows/tests.yml/badge.svg)](https://github.com/VibhuParab7/evo-event-radar/actions/workflows/tests.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-1f6f5c)](LICENSE) ![Next.js 16](https://img.shields.io/badge/Next.js-16-111) ![Running cost ₹0](https://img.shields.io/badge/running%20cost-%E2%82%B90-ffd94a)

On one day in late December 2026 it held 880 plans, 247 student contests, 90 college fests and 140 trips abroad.

## See it

| Today | An event | Radar |
|---|---|---|
| ![Today: one big pick, then smaller cards](docs/screens/home.jpg) | ![An event page with price, age rule and the way there](docs/screens/event.jpg) | ![A map of plans around college or home](docs/screens/radar.jpg) |
| **IIT IIM** | **Abroad** | **My plan** |
| ![Contests and fests as hall tickets](docs/screens/iit.jpg) | ![Trips abroad as stamped envelopes](docs/screens/abroad.jpg) | ![Saved plans pasted in like ticket stubs](docs/screens/plan.jpg) |

Each kind of event has a world of its own. Here are four of the eleven.

| Outdoors | Run | After dark | Wild |
|---|---|---|---|
| ![A contour map with a trail of treks](docs/screens/outdoors.jpg) | ![A running track](docs/screens/run.jpg) | ![A lit street at night](docs/screens/after-dark.jpg) | ![A page of odd finds](docs/screens/wild.jpg) |

On a bigger screen:

![EVO on a Mac: the Today page](docs/screens/mac-home.jpg)

![EVO on a Mac: summer programmes abroad](docs/screens/mac-abroad.jpg)

## What it does

- **Tells you if you can get in.** It reads each page's age rule and works out your age on the day of the event. If the page doesn't say, EVO says "Check first". It never guesses.
- **Shows the full price**, with fees and separate prices for women, men and couples. Expensive plans are never hidden.
- **Leaves gaps honest.** A date, price or hall that isn't on the page is written as "Not stated".
- **Finds student chances.** Contests, hackathons, fests and campus courses at the IITs and IIMs, with who may enter. The ones only for MBA students are hidden, with the reason.
- **Looks abroad.** Conferences, competitions and summer programmes that are free to apply to, with the visa, the likely cost of the whole trip, and who pays for what.
- **Plans the evening.** Saved events become ticket stubs, with clashes, travel time and the last train in mind.
- **Works offline**, installs on a phone like an app, and can send alerts.

## Try it

You need [Node 24](https://nodejs.org/) and Google Chrome. No keys, no accounts.

```bash
git clone https://github.com/VibhuParab7/evo-event-radar.git
cd evo-event-radar
npm install
npm run scan   # reads the websites and builds your list, about 6 minutes
npm run dev    # then open http://127.0.0.1:3026
```

This project holds no event list of its own, so the first scan makes one. It's your copy, on your computer.

## Make it yours

| To change | Edit |
|---|---|
| Where you study, where you live and what you like | [`data/hand/me.json`](data/hand/me.json) |
| Your course, for matching programmes abroad | [`data/hand/course.json`](data/hand/course.json) |
| The websites it reads | [`data/sources.json`](data/sources.json) and [`scan/sites`](scan/sites) |
| Plans and trips you type in yourself | [`data/hand`](data/hand) |

Your birth date and your budget go in the app's Settings, and stay on your device.

It's built around Mumbai. For another city, start with the areas and halls in [`scan/places.ts`](scan/places.ts) and the list of websites.

## Put it on your phone, free

```bash
npm run setup
```

This walks you through each free sign-in and tells you what to click. You can skip any of them. It then makes a private database (Supabase), puts the site online (Vercel) behind a sign-in only you have, and prints a six-digit code for your phone. No payment card is needed anywhere.

| Optional key | What it adds |
|---|---|
| Google AI Studio | Reads posters that are only pictures |
| YouTube | Organisers' videos and Shorts |
| Tavily | Web search for sites that can't be read directly |
| Instagram (Meta's official API) | Organisers' posts and reels |

To scan every night without your computer, keep your copy in a **private** GitHub project and switch on the timer in [`scan.yml`](.github/workflows/scan.yml). It fits in GitHub's free minutes. A few sites answer a home computer but not GitHub's, and `npm run keep` reads those from yours.

If you use Claude Code, [`MONTHLY.md`](MONTHLY.md) gives it a short check for the 1st of each month: about 35 questions that a program can't answer, picked from what your list lacks. It remembers what it asked, so it never searches everything twice.

## How it works

```mermaid
flowchart TD
  A[Public websites] --> B[Readers<br>one per site]
  P[Posters, videos,<br>web search] --> B
  B --> C[Check dates, prices,<br>age and entry rules]
  C --> D[Join duplicates]
  D --> E[Score and sort]
  E --> F[(One list)]
  F --> G[Mac and iPhone]
  F --> H[Alerts]
```

| Folder | What's in it |
|---|---|
| `src/app`, `src/ui` | The app: Next.js 16, React 19, TypeScript and hand-written CSS |
| `src/lib` | The rules: entry, price, dates, ranking, alerts and trip costs |
| `scan` | The nightly reader, with one small file per website in `scan/sites` |
| `data/hand` | Facts typed in by hand, each with its official link |
| `supabase` | The private database and its locks |
| `tests` | Over 300 tests that need no internet: `npm test` |

## Reading websites fairly

EVO opens public pages slowly, one at a time per site, and says it's an automatic reader. It follows `robots.txt`, never signs in, and never solves a "prove you're human" check. Of 242 places checked, 61 say no to automatic reading, so EVO leaves them alone. [`SOURCES.md`](SOURCES.md) lists every one and what happened.

If you run your own copy, please keep it that way. Check a site's terms before you add it, and don't republish the lists you collect.

## What it can't see

Private accounts, WhatsApp groups, Discord servers, Stories and sites that ask not to be read. For those, paste the link or a screenshot into **Add an event**.

## Licence and credits

The code is under the [MIT licence](LICENSE). Photos and fonts keep their own licences, listed in [`CREDITS.md`](CREDITS.md). Event names and facts belong to their organisers, so always check the official page before you pay or travel.
