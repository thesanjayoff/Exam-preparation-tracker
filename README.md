# Thervu (தேர்வு) — Competitive Exam Preparation Tracker

An offline-first, mobile-first, privacy-first preparation tracker for **TNPSC Group 1, 2/2A, and 4**, **GATE**, and **UPSC Civil Services** aspirants, bilingual in **English and Tamil (தமிழ்)** throughout.

> Rename the application in a single file: edit `APP_CONFIG` in [`src/config/app.ts`](src/config/app.ts).

---

## 1. Tech Stack & Architecture Justification

- **Stack:** React 19 + TypeScript + Vite PWA (`vite-plugin-pwa` / Workbox) + IndexedDB (`idb`) + Web Crypto API (`PBKDF2-SHA256` + `AES-GCM-256`) + `ts-fsrs` (FSRS-6) + `pdfjs-dist` + `jszip` & `sql.js` (`.apkg` SQLite) + `dompurify`.
- **Why PWA (Offline-First, Mobile-First):**
  1. Works across Android, iOS, and desktop laptops from one codebase with zero Play Store/App Store lock-in.
  2. Installs to the home screen and works 100% offline via Workbox precaching and local encrypted IndexedDB storage.
  3. Zero third-party trackers, zero ads, zero coaching promotions, and zero server dependencies in default mode.

---

## 2. Quick Start & Commands

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check (tsc -b) + production PWA bundle in dist/
npm test         # Run unit, integration, privacy, and evaluation tests
npm run eval     # Run the evaluation benchmark suite (src/eval/)
```

### Demo Data on First Run
First launch seeds a synthetic aspirant profile (`src/data/demoData.ts`) with:
- TNPSC Group 4 (`Code 496`) study plan, 8 weeks of study sessions (including Sunday rest days and logged missed days)
- 6 mock tests with 20 questions each and categorized error logs
- Bilingual Tamil & English FSRS flashcards with review logs
- Current affairs notes (URLs + user notes only), past-paper tags, and Markdown notes.

---

## 3. Official Data Sources, Verification & Conflicts

Every exam pattern, marking scheme, syllabus version, and key date records its `sourceUrl`, `retrievalDate`, and `verificationStatus` (`official_verified`, `user_confirmed`, or `unverified`) in [`src/data/officialExams.ts`](src/data/officialExams.ts) and is validated by [`src/lib/sourceValidation.ts`](src/lib/sourceValidation.ts).

| Exam | Conducting Body | Official Source Verified (2026-12-13) | Notes |
| --- | --- | --- | --- |
| TNPSC Group 4 (Code 496) | TNPSC | `https://tnpsc.gov.in/static_pdf/syllabus/496_Group%20IV%20Syllabus.pdf` | Part A GS (6 Units, 75 Qs), Part B Apt (2 Units, 25 Qs), Part C Tamil (7 Units, 100 Qs, 40% qualifying). |
| TNPSC Group 2/2A (Code 495 / 469) | TNPSC | `https://tnpsc.gov.in/static_pdf/syllabus/495_Group%20II%20and%20IIA%20prelims.pdf` | Prelims + Mains Paper I (Tamil Eligibility 40% qualifying) & Paper II GS. |
| TNPSC Group 1 (Code 497 / 498) | TNPSC | `https://tnpsc.gov.in/static_pdf/syllabus/497_group%201%20preliminary%20syllabus.pdf` | Prelims (175 GS + 25 Apt) + Mains (Papers I–IV). |
| GATE CS & EC (2026) | IIT Guwahati | `https://gate2026.iitg.ac.in/exam-papers-and-syllabus.html` | 1-mark MCQ (-1/3), 2-mark MCQ (-2/3), MSQ/NAT (0 negative). |
| UPSC CSE | UPSC | `https://upsc.gov.in/active-examinations/` | Prelims GS1 (+2 / -2/3), CSAT (+2.5 / -5/6, 33% qualifying), Mains. |

### Secondary-Source Conflicts Recorded
- **2 conflicts documented and resolved to official PDFs** (`TNPSC Group 4` and `TNPSC Group 2/2A`): many secondary coaching blogs still publish the legacy 10-Unit General Studies split and 3-part General Tamil outline, whereas current official TNPSC PDFs (`496_Group IV Syllabus.pdf` and `495_Group II and IIA prelims.pdf`) use **6 Units in Part A General Studies** and **7 Units in Part C Language**.
- Upcoming cycle exam dates that are not yet officially notified are marked `PENDING` and `unverified` rather than guessed.

### How to Update & Verify Exam Data
1. Click **"Check official notification"** in the top exam strip or open **More → Exam Dates & iCalendar**.
2. To import a new official PDF, open **Syllabus → Import PDF**, inspect the extracted tree side-by-side against the original page text, fix any extraction issues, and check **"I reviewed..."** before saving. Unreviewed imports are never marked `official_verified`.

---

## 4. FSRS-6 Flashcard Integration

- Implemented in [`src/lib/fsrsEngine.ts`](src/lib/fsrsEngine.ts) using **`ts-fsrs` (v5.2.3)** with **FSRS-6 default 21 parameters** (`FSRS6_DEFAULT_DECAY`) and `enable_short_term: true`.
- Full review history (`ReviewLogRecord[]`) is persisted so recall calibration and log-loss can be evaluated.
- **Per-user parameter optimization:** Unlocked once at least **100 review logs** exist (`APP_CONFIG.fsrsMinReviewsForOptimization = 100`), minimizing binary cross-entropy log-loss over the user's own history.
- Supports **cloze deletions** (`{{c1::answer::hint}}`), **Anki `.apkg` import/export** (`jszip` + `sql.js`), and sanitized **CSV import/export**.

---

## 5. Constraint-Based Planner & Kind Re-planning

Implemented in [`src/lib/planner.ts`](src/lib/planner.ts):
- Respects weekly rest days (`restDayOfWeek`), weekday/weekend available hours, leave/travel exceptions, and the configurable daily hard cap (`dailyHardCapHours`).
- Reserves time for daily FSRS flashcards, current affairs notes, weekend mocks + error-log review, and periodic catch-up buffers.
- Interleaves subjects across consecutive study blocks (with transparent reasons shown to the user).
- **Kind re-planning:** Missed days redistribute remaining topics gently without guilt streaks or shaming copy, drop lowest-priority items first if tight, and display an honest warning with concrete options when remaining hours cannot cover the syllabus before the target date.

---

## 6. Wellbeing & Support Design

- **No guilt-based streaks:** Rest days are scheduled first-class items; skipping a session records an optional non-judgmental reason and rebalances gently.
- **Configurable reminders:** Sleep wind-down reminder and continuous-study break intervals (`src/components/WellbeingPanel.tsx`).
- **Verified Helplines (India, verified `2026-12-13`):**
  - **Tele-MANAS (MoHFW):** `14416` / `1800-891-4416` (24/7 toll-free, Tamil, English & 20+ languages — `https://telemanas.mohfw.gov.in/`)
  - **KIRAN (Ministry of Social Justice & Empowerment):** `1800-599-0019` (24/7 toll-free)
- Explicitly states that the app provides study pacing only and is **not medical advice**.

---

## 7. Privacy, Security & Optional AI

- **Encryption at Rest:** All user state (sessions, mock responses, notes, flashcards, error logs) is stored locally in IndexedDB encrypted with **PBKDF2-SHA256 (100,000 iterations) + AES-GCM-256** (`src/lib/cryptoStorage.ts`). Users can set a custom App Lock PIN.
- **Zero Default Network Calls:** Verified by test (`src/__tests__/App.test.tsx`); default mode makes zero `fetch` requests.
- **DPDP Act Compliance:** Bilingual plain-language privacy notice (`DPDP_PRIVACY_NOTICE`), 1-tap JSON/CSV/Anki/ICS export, soft-delete undo, and 1-tap permanent deletion.
- **Untrusted Import Sandboxing:** PDF/CSV/APKG/JSON imports enforce 15 MB size caps, 15s parse timeouts, CSV formula-injection neutralization, and DOMPurify HTML sanitization.
- **Optional AI (`src/lib/aiAssistant.ts`):** Off by default (`VITE_AI_PROVIDER=none`), supports local Ollama or BYO endpoint, redacts emails/phones/IDs, wraps untrusted content against prompt injection, displays the exact redacted payload preview before sending, retrieves strictly from the user's own notes with citations, and labels all AI drafts separately from official material.

---

## 8. Evaluation Results (Observed)

Run `npm test` and `npm run eval` to reproduce all automated benchmarks:

1. **Automated Test Suite (`npm test`):** 16 test files, 43 tests passing (covering source validation, syllabus diff, Tamil Unicode/stemming/search, FSRS-6 test vectors, Anki `.apkg`/CSV round-trip, revision scheduling, mock scoring, question tagging, analytics, planner constraints, PDF import sandboxing, iCalendar export, AES-GCM encryption & sync merge, AI guardrails, and full UI bilingual + zero-network check).
2. **Real Official PDF Extraction Benchmark (11 PDFs from `tnpsc.gov.in` & `gate2026.iitg.ac.in`):**
   - Parsed all 11 official PDFs in **19–138 ms** each (`gate_cs.pdf`: 10/10 sections; `gate_ec.pdf`: 8/8 sections; `gate_ce.pdf`: 7 sections; `gate_me.pdf`: 4/4 sections; `tnpsc_g4.pdf`: 48 unit hits & 12,518 Tamil Unicode chars; `tnpsc_g2_prelims.pdf`: 33 unit hits & 13,741 Tamil Unicode chars; `tnpsc_g1_mains.pdf`: 18 unit hits & 16,386 Tamil Unicode chars).
   - **Observed Failure Cases:** `gate_ga.pdf` and `tnpsc_tamil_elig.pdf` use bullet/numeric sublists without `Section N:` / `Unit I:` headings (yielding 0 unit hits without manual tree editing), and older TNPSC bilingual PDFs contain CID-font spacing artifacts in Tamil words (`ச ொற்கள்`), confirming why side-by-side human review is enforced before marking imports verified.
   - **Structured Extraction Benchmark (`src/eval/evaluationSuite.test.ts`):** `12/12` unit extraction recall across 4 representative exam structures.
3. **Data Integrity:** `6/6` starter official exam definitions passed with `0` validation issues and `2` real secondary-source conflicts surfaced and resolved to official PDFs.
4. **Scoring Correctness:** `20/20` official paper & answer-key scenarios (TNPSC 1.5/0 + 40% Tamil qualifying, GATE 1m/2m/MSQ/NAT + MTA key drops, UPSC +2/-0.667) passed with `0` scoring errors.
5. **FSRS Calibration & Optimization (`N = 250` synthetic volunteer logs):**
   - Fixed-interval baseline log-loss: `0.8442`
   - FSRS-6 default log-loss: `0.9240`
   - FSRS-6 user-optimized log-loss: **`0.8122`** (outperforms both default and fixed baseline).
6. **Planner Simulation (`N = 1,000` synthetic aspirants):**
   - Constraint planner full-coverage rate: **`54.6%`** (vs **`71.1%`** naive even-split, which omits weekly rest days, daily flashcards/current affairs, and weekend mocks).
   - Average revision blocks scheduled per aspirant: **`96.6`**.
   - Honest impossibility warnings triggered when hours were insufficient: **`289/289` (`100%`)**.
7. **Analytics & Tagging Validity:** Topic tag suggestion recall on 8 benchmark queries: **`6/8 (75%)`**; weak-topic detection accurately flagged low-accuracy (`20%`) topics while avoiding false positives on `100%` topics.
8. **8-Week Field User Study Protocol:** Tooling and consent/weekly-check-in schema are implemented in [`src/eval/userStudyProtocol.ts`](src/eval/userStudyProtocol.ts); live recruitment and 8-week cohort metrics are pending real aspirant participation and are not fabricated here.

---

## 9. Known Limitations

- **Client-side Scanned PDF OCR:** Native PDF text extraction via `pdfjs-dist` is built-in and detects scanned/image-only pages (`needsOcrOrManualReview`), while full optical OCR requires passing an optional Tesseract/worker hook or reviewing side-by-side manually.
- **Bhashini / Sarvam TTS & E2EE Sync Relay:** Provider adapters and E2EE encrypted export/merge bundles are implemented cleanly; live cloud relay/API usage requires user-supplied endpoints/credentials in `.env`.
- **UPSC Detailed Sub-topic Breakdown:** Seeded at Paper/GS-Unit granularity from `upsc.gov.in`; users can expand subtopics manually or import a custom PDF/JSON tree.
