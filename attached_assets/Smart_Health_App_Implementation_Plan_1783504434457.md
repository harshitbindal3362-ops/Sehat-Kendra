# Implementation Plan: "SwasthyaLink" — Smart Health Center & Supply Chain App
### Track 3 (Smart Health) — H2S "Build with AI: Code for Communities"

---

## 0. How to use this document

This is a complete build plan for an **Android mobile app** that solves Track 3's problem statement: real-time PHC/CHC management covering medicine stock, patient footfall, bed availability, doctor attendance, and test availability — with AI-driven forecasting and resource redistribution. It is written so a solo builder or a small team can follow it top to bottom without needing to make further research calls. I've grounded the feature set in how Indian public health supply chains actually work today (e-Aushadhi, ABDM/ABHA, HFR, eSushrut, Ayushman Sarathi), not in a generic hackathon template, so the app looks like it solves a real problem instead of an imagined one.

I did **not** invent an app name attachment to your brand — "SwasthyaLink" is a placeholder; swap it for whatever you register with H2S.

---

## 1. Grounding: what's actually broken today (use this in your pitch deck)

Real-world evidence, not assumptions:

- India's own drug-inventory systems (e-Aushadhi in Rajasthan, similar state systems elsewhere) already digitize **indenting and dispatch** at the state/district warehouse level, but visibility usually stops at the **district drug store** — individual PHCs/CHCs still track day-to-day stock on paper registers, so a warehouse can show "stock available" while the actual sub-centre has run out for weeks.
- Independent surveys of PHCs/CHCs have repeatedly found essential-medicine availability sitting around **45–55%**, with categories like anti-diabetics chronically under-stocked, precisely because stock-outs are discovered *after* a patient is turned away, not before.
- ABDM (Ayushman Bharat Digital Mission) has built strong **identity and interoperability rails** — ABHA (patient ID), HFR (facility registry), HPR (doctor registry), and newer tools like the eSushrut Lite HMIS and the Ayushman Sarathi WhatsApp bot — but these are national-identity and record-exchange layers. **None of them do local operational forecasting** (predicting *which* PHC will run out of *which* drug *next week*) or automatic cross-facility redistribution. That gap is exactly what this hackathon track is asking you to fill, and it's why your app should be positioned as an **operational intelligence layer that plugs into this existing digital health stack**, not a replacement for it.

This framing matters for the "Problem-Solution Fit" (20%) and "Impact Potential" (10%) judging criteria — you're not proposing a brand-new bureaucracy, you're proposing the missing analytics/ops layer on top of infrastructure that already exists.

---

## 2. Product scope

### 2.1 In scope for the hackathon build (MVP)
1. Medicine stock monitoring per facility + early stock-out warning
2. Patient footfall logging + trend view
3. Bed availability tracker (ward-level, real-time)
4. Doctor attendance tracker (check-in/out, roster vs. actual)
5. Test/diagnostic equipment availability audit
6. AI demand forecast per facility per medicine (7/14/30-day horizon)
7. AI-flagged "at-risk" facilities for the district admin, with a plain-language reason
8. Smart redistribution suggestions ("Move 200 ORS packets from PHC Sector-12 to CHC Bhiwadi — 3 days before Bhiwadi runs out")
9. Multilingual UI + voice input (Hindi/English minimum, extensible)
10. Role-based access: Health Worker (pharmacist/ANM), Medical Officer, District Admin

### 2.2 Explicitly out of scope for MVP (mention as "roadmap" in the pitch deck — shows maturity without over-promising)
- Full EHR / clinical records (that's ABDM's job — you integrate, not duplicate)
- Payments, billing, insurance claims
- Telemedicine / video consults
- Full offline peer-to-peer sync between facilities (v1 does offline-first single-device queueing only, described below)

Being explicit about what you *didn't* build and why scores well on "Deployability & Scalability" — judges specifically look for realistic scope, not a kitchen sink.

---

## 3. Users & roles

| Role | Who they are in real life | Primary device context | Core need |
|---|---|---|---|
| **Health Worker** (Pharmacist / ANM / Nurse) | Runs day-to-day stock entry, footfall counts, bed status at one PHC/CHC | Shared Android phone or tablet at the facility, patchy 2G/3G, may have low digital literacy | Fast, big-button, voice-assisted data entry; near-zero typing |
| **Medical Officer (MO)** | In-charge doctor of one facility | Personal Android phone | Attendance check-in, view own facility's stock/forecast, request restock |
| **District Health Administrator** | Sits at district HQ, oversees 20–150 PHCs/CHCs | Android phone/tablet or web (stretch) | District-wide map/heatmap, ranked risk list, approve redistribution, drill into any facility |
| *(Stretch, post-MVP)* Citizen | Rural resident | Any Android phone / feature phone via SMS | Check "is medicine X available near me" before travelling |

Design every screen for the **Health Worker persona first** — they generate the raw data everything else depends on, and they're the most time-pressured, least tech-comfortable user. If their screen takes more than 3 taps to log stock, the whole data pipeline dies at the source. This directly maps to the "Inclusivity & Accessibility" criterion (15%).

---

## 4. Feature list mapped to the problem statement (nothing missing, nothing decorative)

| Problem statement line | Feature(s) that answer it |
|---|---|
| "medicine stock-outs" | Stock ledger, reorder-point alerts, AI stock-out forecast, redistribution engine |
| "unmanaged patient footfall" | Daily footfall counter (walk-in tally by department), trend charts, footfall-vs-staffing insight |
| "bed unavailability" | Live bed board (occupied/vacant/reserved) per ward, admin-wide bed heatmap |
| "unpredictable doctor attendance" | Geofenced check-in/out, roster-vs-actual view, attendance trend per facility |
| "tracked manually with no real-time visibility" | Cloud sync (Firestore) with live listeners; admin dashboard updates without refresh |
| "generate early stock-out warnings" | Threshold + ML-forecast hybrid alerting (Section 8.2) |
| "AI-driven demand forecasts" | Vertex AI Forecasting / BigQuery ML ARIMA_PLUS model per facility–medicine pair |
| "smart resource redistribution recommendations" | Linear-programming-style matching of surplus facilities to deficit facilities (Section 8.4) |
| "automatically flag underperforming or under-resourced centres" | Composite Facility Health Score + Gemini-generated plain-language explanation |
| "multilingual" | In-app locale switch + Cloud Translation + voice I/O via Speech-to-Text/Text-to-Speech |

---

## 5. System architecture

### 5.1 High-level layers

```
┌───────────────────────────────────────────────────────────────────┐
│  ANDROID APP (Flutter)                                            │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐            │
│  │ Health Worker │ │ Medical       │ │ District      │            │
│  │ Module        │ │ Officer Module│ │ Admin Module  │            │
│  └───────────────┘ └───────────────┘ └───────────────┘            │
│        │ offline queue (Hive/SQLite) — syncs when online          │
└──────────────────────────────┬──────────────────────────────────--┘
                                │  HTTPS / Firebase SDK
┌──────────────────────────────▼──────────────────────────────────┐
│  FIREBASE (edge / app backend)                                  │
│  • Firebase Auth (role-based custom claims)                     │
│  • Firestore (live operational data: stock, beds, attendance)   │
│  • Cloud Functions (validation, alert triggers, redistribution  │
│    request writer)                                               │
│  • Firebase Cloud Messaging (push alerts)                        │
└──────────────────────────────┬───────────────────────────────────┘
                                │ scheduled export / streaming
┌──────────────────────────────▼───────────────────────────────────┐
│  GOOGLE CLOUD (analytics / AI backend)                           │
│  • BigQuery — historical warehouse (stock, footfall, weather,    │
│    census/NFHS reference data)                                   │
│  • BigQuery ML / Vertex AI Forecasting — demand forecast model   │
│  • Vertex AI custom scoring job — Facility Health Score          │
│  • Gemini API — plain-language explanations, multilingual chat,  │
│    redistribution rationale text                                 │
│  • Cloud Translation API + Speech-to-Text/Text-to-Speech —       │
│    multilingual & voice layer                                    │
│  • Cloud Run — lightweight REST endpoints the app calls for      │
│    forecast results / recommendations (keeps Vertex AI calls off │
│    the client, keeps API keys server-side)                       │
└────────────────────────────────────────────────────────────────--┘
```

### 5.2 Why this split (defend this in Q&A)
- **Firestore** for anything that must feel instant and work offline (stock counts, bed board, attendance) — it has built-in offline persistence and live listeners, which is exactly the "real-time visibility" the problem statement demands.
- **BigQuery** for anything historical/analytical — you don't want to run forecasting queries against your live transactional database.
- **Cloud Run**, not calling Vertex AI directly from the Android app: never ship a Google Cloud API key inside an APK. Cloud Run holds the service account, the app only ever talks to your own authenticated endpoint.
- **Cloud Functions** for "when stock is written, check threshold, write an alert doc" — this is cheap, event-driven, and doesn't need a full server.

### 5.3 Offline-first design (non-negotiable for rural connectivity)
- All write actions (stock update, footfall tally, bed status, attendance check-in) hit **local storage first** (Firestore's own offline cache is enough for most of this — avoid hand-rolling a second local DB unless you need custom conflict rules).
- UI confirms the action immediately ("Saved — will sync when online" toast), never blocks on network.
- A small persistent sync-status indicator (green dot/orange dot) in the app bar, not a blocking spinner.
- Conflict rule: **last-write-wins per field**, except stock quantities, which use **increment/decrement operations** (Firestore `FieldValue.increment`) instead of overwriting absolute numbers — this avoids two offline devices both "writing 40" and silently losing one worker's transaction.

---

## 6. Screen-by-screen UI/UX plan

### 6.1 Design language — how to *not* look "AI generated"
Generic AI-generated app mockups tend to default to: purple/blue gradients, glassmorphism, floating blobs, overly rounded everything, stock "robot" icons, Inter/Poppins with huge font sizes and no real content density. Avoid all of that. Instead:

- **Reference point:** look and feel like a well-built Indian government/public-service utility app (think UMANG, DigiLocker, or a well-designed NIC-built app) crossed with a clean fintech app (Groww/CRED-level polish) — **not** a sci-fi AI dashboard.
- **Palette (light theme only):**
  - Background: `#FAFAF7` (warm off-white, not pure white — easier on eyes in bright outdoor light where these workers often are)
  - Primary: `#0B6E4F` (deep clinical teal-green — signals "health" without being a cliché bright red cross)
  - Secondary/alerts: `#C0392B` (muted brick red for stock-out alerts), `#D9822B` (amber for "at risk"), `#1E8E3E` (green for "healthy")
  - Text: `#1A1A1A` primary, `#5F6368` secondary — real contrast, not light-grey-on-white
  - Surfaces: white cards `#FFFFFF` with a 1px `#E3E3DE` border instead of heavy drop shadows (flat, print-like, trustworthy)
- **Typography:** a single, real, slightly humanist sans — **Noto Sans** (has full Devanagari + other Indian script support out of the box, which regular Roboto/Inter/Poppins don't handle as well). Using Noto Sans everywhere is itself a quiet accessibility decision worth calling out to judges.
- **Iconography:** Material Symbols (outlined, not filled) at consistent 24dp — no custom "cute" AI-illustration mascots on every empty state. One simple line illustration on true empty states only (e.g., "no alerts today").
- **Density:** real data tables, real numbers, real dates — this is an operations tool for professionals, not a marketing app. Favor information density over whitespace-heavy "hero" layouts.
- **Motion:** minimal — a 150ms fade/slide on navigation, no bouncy springs, no confetti. Confidence, not delight.

### 6.2 Navigation shell
- Bottom navigation with **3–4 tabs max**, role-dependent:
  - Health Worker: `Home` · `Stock` · `Beds/Footfall` · `Alerts`
  - Medical Officer: `Home` · `Attendance` · `Facility` · `Alerts`
  - District Admin: `Overview` · `Facilities` · `Redistribute` · `Alerts`
- A single top app bar with: facility name (or district name for admin), sync-status dot, language switcher, profile.

### 6.3 Core screens

**A. Onboarding / Login**
- Phone number + OTP (Firebase Auth) → role auto-detected from a pre-seeded staff→facility mapping (admin registers staff in advance; this avoids self-declared roles, which is both more secure and more realistic for a government deployment).
- Language picker as the very first screen, before login — large flags/script previews, not a dropdown of English names.

**B. Health Worker — Home**
- Big status card: facility name, today's date, sync status.
- 3 large tappable tiles: "Log Stock" · "Log Footfall" · "Update Beds" — each a single glanceable icon + label, thumb-reachable.
- Below: "Today at a glance" — 3 numbers (patients so far, beds free, active alerts).

**C. Stock Management**
- List view grouped by medicine category, each row: name, current qty, days-of-stock-left (computed client-side from consumption rate), color dot (green/amber/red).
- Tap a row → quick +/- stepper and a numeric keypad, plus a **voice button** ("Say the quantity") using Speech-to-Text for low-literacy users — this is a direct, load-bearing use of the "Language & voice" tools the hackathon lists, not decoration.
- "Scan invoice" (stretch): camera + Gemini multimodal to read a paper delivery challan and pre-fill quantities — big "AI doing real work" moment for the 25% AI/Technical Execution score, but keep it as a clearly-labeled optional stretch feature so its absence doesn't block your MVP demo.

**D. Footfall Logging**
- One-tap tally counters per department (OPD, Emergency, Maternity, etc.) — big "+1" buttons, a running total, and an end-of-day "confirm & lock" action.

**E. Bed Availability**
- Ward-wise grid, each bed a tappable chip: Vacant (grey) / Occupied (teal) / Reserved (amber) / Under cleaning (light red). No text entry needed for the common case — just tap to cycle state.

**F. Doctor Attendance**
- MO taps "Check in" → GPS + geofence match against facility's registered coordinates (from HFR ideally) → timestamped record. "Check out" mirrors it.
- Health Worker view (read-only): today's roster vs. who has actually checked in, so district admin doesn't need to phone anyone to find out.

**G. Test/Diagnostic Availability Audit**
- Simple checklist per facility (e.g., "Blood glucose test", "X-ray", "Hemoglobin test") toggled Available / Not available / Awaiting technician — a weekly audit reminder notification nudges the health worker to update it.

**H. Alerts**
- Chronological feed, each card: severity color, plain-language sentence generated via Gemini (e.g., *"Paracetamol at PHC Neemrana is projected to run out in 4 days at current consumption."*), and an action button ("Request restock" / "View facility").

**I. District Admin — Overview**
- Top: 4 KPI tiles (facilities at risk, total active alerts, avg. bed occupancy, doctor attendance rate today).
- Below: **Google Maps Platform** view with pins colored by Facility Health Score (green/amber/red) — tap a pin for a summary sheet.
- Below that: ranked list "Facilities needing attention today" sorted by risk score, each row showing the 1-line Gemini-generated reason.

**J. Redistribution**
- AI-suggested transfer cards: source facility → destination facility, item, quantity, "why" (plain language), estimated days saved. Admin taps **Approve** or **Dismiss** — approving writes a task both facilities see in their app the moment they're online.

**K. Forecast Detail** (drill-down from Stock or Alerts)
- Simple line chart: last 30 days actual consumption + next 7/14/30-day forecast band. No jargon like "ARIMA" in the UI — label it "Projected usage."

**L. Settings**
- Language, text size (accessibility), data-saver mode (reduces sync frequency/image quality on 2G), help/FAQ, "Report a problem".

### 6.4 Accessibility checklist (score directly against the 15% criterion)
- All tap targets ≥ 48dp.
- Color is never the *only* signal — every status also has a text label and/or icon (color-blind safe).
- Full Hindi + English at launch, architecture ready for any language via Cloud Translation without new app releases (strings pulled from Firestore/remote config, not hardcoded).
- TalkBack (Android screen reader) labels on every interactive element.
- Voice input for the 2–3 highest-friction data-entry fields (stock quantity, footfall confirmation).
- Data-saver mode + tiny payloads (Firestore listeners scoped to `facility_id`, not the whole collection) for low-connectivity areas.

---

## 7. Data model (Firestore — MVP)

```
facilities/{facilityId}
  name, type (PHC/CHC), district, block, lat, lng, hfr_id (optional link to ABDM HFR)

facilities/{facilityId}/stock/{medicineId}
  name, unit, current_qty, reorder_point, last_updated, updated_by

facilities/{facilityId}/stock/{medicineId}/ledger/{entryId}
  delta (+/-), reason (received/dispensed/expired/adjusted), timestamp, staff_id

facilities/{facilityId}/beds/{wardId}/{bedId}
  status (vacant/occupied/reserved/cleaning), updated_at

facilities/{facilityId}/footfall/{yyyy-mm-dd}
  department_counts: { opd: n, emergency: n, maternity: n }, locked (bool)

facilities/{facilityId}/attendance/{yyyy-mm-dd}/{staffId}
  check_in_ts, check_out_ts, lat, lng, roster_expected (bool)

facilities/{facilityId}/diagnostics/{testId}
  name, status, last_audited

alerts/{alertId}
  facility_id, type (stockout/understaffed/overcrowded/underperforming),
  severity, message_en, message_hi, created_at, status (open/acknowledged/resolved)

redistribution_suggestions/{id}
  source_facility_id, dest_facility_id, item, qty, reason, confidence, status
```

`users/{uid}`: role, facility_id (null for district admin), district_id, language_pref.

BigQuery mirrors the `ledger`, `footfall`, `attendance` sub-collections via a scheduled Cloud Function export (or Firestore→BigQuery extension) — that's your training/analysis warehouse, kept separate from the live operational store.

---

## 8. AI/ML design (this is where the 25% "AI/Technical Execution" score is won or lost)

Be honest in your pitch deck about which of these are genuinely working models vs. rule-based logic dressed as "AI" — judges are explicitly told to check if "the AI is doing real work (not decorative)."

### 8.1 What counts as *real* AI here
1. A trained forecasting model producing a number nobody hand-coded (Section 8.2)
2. A scoring/ranking model with learned or clearly-justified weights (Section 8.3)
3. An optimization routine matching surplus↔deficit (Section 8.4) — arguably classic OR, not ML, but still "the AI doing real work end-to-end," which is what's graded
4. Gemini used for **generation/reasoning tasks** (turning numbers into plain-language explanations, multilingual responses) — this is legitimate LLM use, not decoration, as long as it's not just a chatbot wrapper with no pipeline behind it

### 8.2 Demand forecasting
- **Model:** BigQuery ML `ARIMA_PLUS` (fast to stand up, explainable, handles seasonality/holidays natively) trained per `facility_id × medicine_id` pair on the ledger history. If you have GCP credits and time, swap in **Vertex AI Forecasting (AutoML)** for a stronger model with the same interface — architecture doesn't change, only which endpoint Cloud Run calls.
- **Cold-start problem (you will hit this — plan for it now):** a brand-new facility/medicine pair has no history. Fallback: use the **median consumption rate of similar facilities** (same block/district, similar population per Census data) until ≥14 days of local data exist, then blend into the local model. State this explicitly in your demo — it shows you understand real deployment constraints, which is exactly what "Deployability & Scalability" (25%) rewards.
- **Output:** predicted daily consumption for next 7/14/30 days → converted to "days of stock remaining" against `current_qty`.

### 8.3 Facility Health Score (drives the "underperforming/under-resourced" flag)
A transparent, explainable composite score (0–100), not a black box — judges and a "non-technical MP's office" (per the Presentation & Clarity criterion) need to understand it in 5 minutes:

```
score = 100
      − 25 × (stockout_ratio)              // % of tracked medicines currently below reorder point
      − 20 × (doctor_absence_rate)         // roster vs. actual, last 7 days
      − 20 × (bed_overload_ratio)          // occupied beds / total beds, capped
      − 20 × (diagnostic_gap_ratio)        // % of expected tests marked unavailable
      − 15 × (footfall_surge_unstaffed)    // footfall trend up while attendance trend down
```
Weights are a starting point — expose them as configurable in an admin config screen (or at least a config file) rather than hardcoding, and say so explicitly: "weights are policy decisions, not fixed by the algorithm" is a strong, honest line for judges.

Gemini API then turns the top contributing factors into one sentence per facility (prompt: *"Given these metrics for {facility}, write one concise sentence in {language} explaining why it is flagged, for a district health officer."*) — this is the multilingual, plain-language layer that makes the score usable by a non-technical audience.

### 8.4 Redistribution engine
- Not a deep model — a constrained matching problem, and that's fine to say out loud: for each medicine with a facility below reorder point, search sibling facilities in the same district with `current_qty − projected_14day_need > buffer`, rank candidates by distance (Google Maps Platform Distance Matrix) and surplus size, and propose the top match.
- Gemini generates the human-readable rationale card text from the structured match result.
- Every suggestion requires **human approval** (the district admin) before anything is marked "in transit" — never auto-execute a physical medicine transfer. This is both a safety point and a strong answer if a judge asks "what happens if the AI is wrong?"

### 8.5 Multilingual & voice layer
- **Cloud Translation API** for UI strings and Gemini-generated alert text (translate once server-side, cache per language, don't call the API on every screen render).
- **Cloud Speech-to-Text** for voice-entry fields (stock quantities, quick notes).
- **Cloud Text-to-Speech** to read alerts aloud — genuinely useful for low-literacy health workers, and directly answers the "voice/low-literacy access" line under the Inclusivity criterion.
- **Dialogflow** (optional stretch): a simple "Ask SwasthyaLink" chat box where a health worker can type/speak "How much paracetamol do we have?" in Hindi and get an answer — nice demo moment but not load-bearing; don't let it eat your build time if the core pipeline (8.2–8.4) isn't solid yet.

### 8.6 Vision (clearly optional/stretch — call it out as such)
- Gemini multimodal or Vertex AI Vision to photograph a stock shelf or a paper delivery challan and extract item/quantity — genuinely impressive in a demo video, but brittle under time pressure (handwriting, lighting). Build it **after** the core numeric pipeline works, and demo it as "here's where this is headed," not as a core dependency.

---

## 9. Data sources for a working prototype

You will not get live production access to state health department systems in hackathon time — plan for this instead of being blocked by it:

1. **Synthetic but realistic data generator** (build this first, day 1): a script that creates N facilities across 2–3 districts, M medicines with realistic consumption curves (seasonality for things like ORS during summer, antibiotics during monsoon), random-but-plausible bed/attendance/footfall history for 60–90 days. This is what your forecasting model actually trains on for the demo — say so plainly in the pitch deck ("prototype trained on synthetic data modeled on published PHC/CHC consumption patterns; production version ingests real e-Aushadhi/HMIS feeds").
2. **Reference/context data** (real, public, used for realism and for cold-start fallback logic):
   - `data.gov.in` — health facility and scheme datasets
   - Census/NFHS — population per block, used to sanity-check expected footfall/demand per facility size
   - CPCB air quality / IMD weather — useful only if you want a respiratory-illness-demand-spike angle; nice-to-have, not required
3. **Integration story (for judges, not necessarily built):** describe exactly which field in ABDM's Health Facility Registry (HFR) would supply `facility_id`/coordinates in a real deployment, and how e-Aushadhi's existing district-warehouse stock data would feed your `stock` collection instead of manual entry over time. This shows integration thinking without requiring you to actually get government API credentials in two weeks.

---

## 10. Tech stack (mapped to the hackathon's own "recommended" list)

| Layer | Choice | Why |
|---|---|---|
| Mobile app | **Flutter** (Android target) | Single codebase, strong offline packages, fast to build polished UI in hackathon timeframe; matches H2S's own "Apps" recommendation |
| Auth | Firebase Auth (phone/OTP) | Free, fast, integrates with Firestore security rules |
| Live operational DB | Firestore | Offline persistence + live listeners out of the box |
| Serverless logic | Cloud Functions | Alert triggers, validation, scheduled BigQuery export |
| Analytics warehouse | BigQuery | Forecast training data, historical reporting |
| Forecasting | BigQuery ML (ARIMA_PLUS) → Vertex AI Forecasting if time allows | Fast MVP path with an upgrade path |
| LLM reasoning/text | Gemini API | Plain-language alert text, redistribution rationale, multilingual generation |
| Voice | Cloud Speech-to-Text, Cloud Text-to-Speech | Low-literacy accessibility |
| Translation | Cloud Translation API | Multilingual without duplicating UI strings per language |
| Maps | Google Maps Platform | District facility map, distance for redistribution ranking |
| Vision (stretch) | Vertex AI Vision / Gemini multimodal | Shelf photo / challan OCR |
| API layer | Cloud Run | Hosts your forecast/recommendation endpoints, keeps service-account keys server-side |
| Push notifications | Firebase Cloud Messaging | Alert delivery to health workers/admin |
| Hosting for deployed prototype link | Firebase Hosting (for a companion web admin view, if you build one) + Cloud Run (API) | Satisfies the "deployed prototype link" submission requirement even for a mobile-first app |

---

## 11. Non-functional requirements

- **Security & privacy:** role-based Firestore security rules (a Health Worker can only write to their own `facility_id`; District Admin has read-across, write only to `redistribution_suggestions`). No patient-identifiable data in this MVP at all — it operates on aggregate counts (footfall, beds, stock), which sidesteps most clinical-data-privacy complexity while still solving the stated problem. Say this explicitly — it's a deliberate, defensible scope decision.
- **Performance:** Firestore listeners scoped per facility/district, pagination on alert/history lists, image/voice payloads compressed before upload.
- **Scalability:** Firestore scales horizontally by design; BigQuery is built for this; the only real scaling question is Cloud Run concurrency for forecast requests, which is configurable and cheap to raise.
- **Reliability under connectivity loss:** covered in Section 5.3.
- **Localization-readiness:** no hardcoded UI strings; all copy in a translation table from day one, even before you wire up Cloud Translation, so adding a language later is a data change, not a code change.

---

## 12. Explicit mapping to evaluation parameters (self-check before you submit)

| Criterion | Weight | Where this plan addresses it |
|---|---|---|
| Problem-Solution Fit | 20% | Section 1 (real evidence), Section 4 (1:1 feature mapping) |
| AI/Technical Execution | 25% | Section 8 — real trained forecast model + explainable scoring + optimization + LLM reasoning, explicitly separated from decorative AI |
| Deployability & Scalability | 25% | Sections 5, 9, 11 — offline-first, cold-start handling, clear real-data integration path via HFR/e-Aushadhi, honest MVP scoping |
| Inclusivity & Accessibility | 15% | Sections 6.1, 6.4, 8.5 — Noto Sans, voice I/O, color+text status, data-saver mode, Hindi at launch |
| Impact Potential | 10% | Section 1 stats, Section 8.4 redistribution reducing stock-outs across a whole district, not one facility |
| Presentation & Clarity | 5% | Section 8.3's plain-language score explanation, Section 6.1's "explain to a non-technical MP's office" design bar |

---

## 13. Build plan / phased timeline

Use the actual dates from H2S's **Timeline** tab to compress/stretch this — it's written as proportions of your total build window, split into 5 phases:

**Phase 0 — Setup (first ~10% of time)**
- Register team, confirm track, set up GitHub repo (see structure below), Firebase project, GCP project + billing/credits, Flutter project skeleton, design tokens (colors/type from Section 6.1) as a Flutter theme file.
- Write the synthetic data generator (Section 9.1) — do this early, everything downstream depends on having realistic data to build against.

**Phase 1 — Core operational app, no AI yet (~30%)**
- Auth, role routing, Firestore schema live, and screens B–G from Section 6.3 fully working with real read/write against Firestore, offline persistence tested (literally switch to airplane mode and verify).
- This phase alone should already be demo-able — a functioning end-to-end flow for stock/beds/attendance is the "minimum" the hackathon page explicitly asks for.

**Phase 2 — AI layer (~30%)**
- BigQuery export pipeline, ARIMA_PLUS model trained on synthetic ledger data, Cloud Run endpoint serving forecasts, Facility Health Score computed (start as a Cloud Function, move to Vertex AI custom job only if time allows), Gemini integration for alert/rationale text, redistribution matching logic, alerts screen wired to real data.

**Phase 3 — Multilingual, voice, polish (~20%)**
- Cloud Translation wiring, Speech-to-Text/Text-to-Speech on the 2–3 highest-value fields, accessibility pass (tap targets, TalkBack labels, color+text status), visual QA against the design language in 6.1, empty/error/loading states for every screen, app icon and splash screen.

**Phase 4 — Submission package (~10%)**
- Deploy Cloud Run + (optional) Firebase Hosting admin web view → this is your "deployed prototype link."
- Record the 3–5 minute demo video: script it as **problem → live app walkthrough (stock alert → forecast → redistribution approval) → one sentence on the tech behind it → impact statement**. Don't narrate settings screens; show the money path.
- Build the 10–12 slide pitch deck using the structure in Section 14 below.
- Clean the GitHub repo: README with setup instructions, architecture diagram, and this document (or a trimmed version) as `/docs/implementation-plan.md`.

---

## 14. Suggested pitch deck outline (10–12 slides, matches the required submission item)

1. Title + track
2. The problem, with the real stats from Section 1 (not generic "healthcare is broken" framing)
3. Who suffers today (Health Worker / MO / District Admin / patient — one line each)
4. Your solution in one sentence + one screenshot
5. Architecture diagram (simplified version of Section 5.1)
6. AI/ML — what's real (forecast model + score + optimization), shown with an actual chart from your app
7. Multilingual/accessibility approach (screenshot of Hindi UI + voice input)
8. Demo screenshots — 3–4 key screens
9. Deployability: how this plugs into existing ABDM/e-Aushadhi infrastructure rather than replacing it
10. Impact potential — projected stock-out reduction, district-wide view
11. Roadmap (what's next, out-of-scope items from Section 2.2)
12. Team + ask

---

## 15. Repository structure

```
smart-health-app/
├── android_app/                 # Flutter project
│   ├── lib/
│   │   ├── core/                # theme, constants, localization
│   │   ├── data/                # Firestore models & repositories
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── stock/
│   │   │   ├── footfall/
│   │   │   ├── beds/
│   │   │   ├── attendance/
│   │   │   ├── diagnostics/
│   │   │   ├── alerts/
│   │   │   └── admin/
│   │   └── main.dart
│   └── pubspec.yaml
├── cloud_functions/              # Firestore triggers, alert logic
├── cloud_run_service/            # forecast + recommendation API
├── bigquery_ml/                  # SQL for ARIMA_PLUS models, views
├── data_generator/                # synthetic data script
├── docs/
│   ├── implementation-plan.md    # this document
│   └── architecture-diagram.png
└── README.md
```

---

## 16. Risks & mitigations

| Risk | Mitigation |
|---|---|
| No real government data access in time | Synthetic generator (Section 9.1), explicit "trained on synthetic data" disclosure — judges respect honesty over fake claims of real integration |
| Small/synthetic dataset makes forecasting look trivial | Make the synthetic generator genuinely noisy/seasonal (not a straight line) so the model has to do real work; show a forecast-vs-actual backtest chart in the demo |
| Firestore offline conflicts corrupt stock counts | Use increment operations, not overwrites (Section 5.3) |
| Team runs out of time before AI layer | Phase 1 (Section 13) is independently demo-able; never let AI features block a working core app |
| Judges can't understand the AI in 5 minutes | Facility Health Score is deliberately transparent and explainable (Section 8.3), not a black box |
| App looks like a generic AI-template UI | Follow Section 6.1's specific palette/typography/density decisions exactly — resist default Flutter/Material purple theme and default rounded-everything look |

---

## 17. Immediate next steps (do these today)

1. Lock the team's role split: 1 person on Flutter UI, 1 on Firebase/Cloud Functions, 1 on BigQuery ML/Vertex AI + Gemini, 1 on data generation + pitch deck (adjust for team size).
2. Create the Firebase + GCP projects and confirm any hackathon-provided credits are applied.
3. Build the synthetic data generator before any UI — you need realistic numbers to design good charts and alerts against.
4. Set up the Flutter theme file from Section 6.1 first, before building any screen — this is what keeps five people's screens looking like one coherent app instead of five different AI-generated mockups stitched together.
