# Duty Board — Smart Roster Management System

**Urmila Kshirsagar · Datastraw Tech Internship Assignment · 8 December 2026**

Live app: [http://localhost:3000](http://localhost:3000)  
GitHub: [https://github.com/Urmila1945/roster-management-system](https://github.com/Urmila1945/roster-management-system)

---

## Setup

### Prerequisites
- Node.js 20+
- A Supabase project (free tier works)
- Docker (optional, for containerised deployment)

### Steps

1. **Clone and install**
   ```bash
   git clone https://github.com/Urmila1945/roster-management-system.git
   cd roster-management-system
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase project URL, anon key, and service role key.

3. **Apply the database schema**  
   Open the Supabase SQL editor for your project and run the contents of:
   ```
   supabase/apply_all.sql
   ```
   This creates all tables, indexes, RLS policies, and loads the full demo dataset.

4. **Run locally**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Run with Docker**
   ```bash
   docker build -t duty-board .
   docker run -d -p 3000:3000 --env-file .env --name duty-board duty-board
   ```

6. **Run tests**
   ```bash
   npm test
   ```

---

## Screens

| Route | Description |
|---|---|
| `/` or `/month` | Full month roster grid — employees × dates, colour-coded, pod filter |
| `/today` | Who is working today, uncovered processes, 7-day risk view |
| `/coverage` | Assigned vs required staffing per brand-process, all 31 days |
| `/person` | Individual employee month calendar |
| `/changes` | Leave preview — add a leave, see before/after blockers, ranked fixes |
| `/fragile` | Brands with zero or one backup — risk radar |
| `/setup` | Live master-data counts, add brand, remove brand |

---

## Demo Data

- **4 pods**: North, South, East, West
- **34 employees**: 4 pod leads, 4 floaters, 26 agents
- **20 brands** with fictional names — 16 single-owner (80%), 4 multi-person
- **21 brand-processes** across CS and NDR
- **3 calendar types** represented: ALL_365, HOLIDAYS_OFF, SUNDAY_HOLIDAYS_OFF
- **1 deliberately fragile brand** (Daybreak Active — no floater backup, publish blocked)
- **Demo month**: January 2027 with Republic Day (26 Jan) as a configurable holiday

---

## Architecture

```
src/
  app/           Next.js App Router pages (server components + one client component)
  app/lib/       Supabase data fetching (server-only, service role key)
  engine/        Pure TypeScript scheduling engine
    types.ts     All domain types
    rules.ts     Calendar, candidate, and constraint helpers
    generate.ts  Deterministic roster generator
    validate.ts  Independent validator (pure function)
    suggest.ts   Ranked fix suggestions
    repair.ts    Minimal-change repair with before/after diff
    engine.test.ts  Vitest tests — one passing and one failing case per rule
supabase/
  migrations/    Initial schema SQL
  seed.sql       Demo data
  apply_all.sql  Combined schema + seed for one-shot setup
```

---

## How It Works

### 1. Data model

Employees belong to **pods**. Brands also belong to pods. A **brand-process** joins a brand to a process and carries the operating calendar (`ALL_365`, `HOLIDAYS_OFF`, `SUNDAY_HOLIDAYS_OFF`), minimum staff count, and weekday overrides. **Assignments** link employees to brand-processes with a type (`primary` or `backup`) and a fractional load (0–1). This separation means the brand's operating calendar and the employee's personal schedule are independent — exactly as the brief requires.

### 2. Roster generation and validation

Generation is a greedy, most-constrained-first scheduler:

1. **Build demand** — for every date and brand-process, compute required staff using the calendar and weekday overrides.
2. **Mark leaves, comp-offs, holidays** — set initial day statuses from approved leaves and public holidays.
3. **Place weekly offs** — sort employees by constrainedness (primary owner with no backup scores highest). For each week, score candidate days by coverage impact, Sunday fairness, and preference. Pick the lowest-impact day.
4. **Fill coverage** — for each date, sort brand-processes by available candidate count (most constrained first). Fill primary → teammate → floater → lead, respecting the 1.0 daily load cap.
5. **Repair pass** — for each remaining gap, try moving a candidate's weekly off to another day in the same week. Accept the move if it reduces the gap count without violating consecutive-day limits.
6. **Validate** — run the independent `validate()` function. Anything left is reported as a blocker or warning with a human-readable reason.

The validator is a **pure function** completely separate from the generator. It runs after generation, after every manual edit, and before publishing. This is the key architectural decision — it means the UI can call it on any plan at any time without side effects.

### 3. Single-resource vs multi-person brands

The model is identical. Coverage is counted per brand-process per day. For a single-owner brand, the primary candidate list has one agent plus the floater and pod lead as fallbacks. For a multi-person brand, all primaries are candidates and the required count is met from the pool. The engine never treats them differently in code.

### 4. Solo owner unavailable

The gap is flagged immediately by the validator with a message like: *"14 Jan, Juniper & Coast, CS: requires 1 staff; 0 assigned. All authorized people are unavailable: approved leave."* The `suggest()` function then ranks alternatives: free backup → weekly-off swap → pod lead → escalate. If none works, the gap stays unresolved and publishing is blocked.

### 5. Conflicting requirements or insufficient staffing

Mandatory rules (minimum staff, leave conflict, daily load, consecutive days) are blockers — they prevent publishing. Preferences (preferred weekday off, Sunday fairness, floater/lead usage) are warnings. The engine never invents capacity. If a gap cannot be filled, it is reported with the exact reason and the roster is marked unpublishable.

### 6. Automation vs human control

**Automated**: roster generation, constraint checking, gap detection, fix suggestions, repair pass, comp-off credit calculation.  
**Human-controlled**: leave approval, applying a suggested fix, publishing the roster.  
This split is intentional. Automated decisions that affect people's schedules and client accounts need a human sign-off. The engine advises; the manager decides.

### 7. At double the team and brand count

Switch the greedy scheduler to a constraint solver (OR-Tools CP-SAT or Google OR-Tools via a Python microservice). Move generation to a background job queue (e.g. BullMQ on Redis) so the UI stays responsive. Add pod-level approval workflows, pagination on the roster grid, and role-based access so pod leads only see their own pod.

### 8. One more week

Add a proper approval workflow (pod lead → ops manager), compare two alternative roster plans side by side, and track backup training records so the fragile-brand radar can show *why* a brand has no backup (no one is trained, not just unassigned).

---

## Assumptions

- A "weekly off" is one day per calendar week (Mon–Sun). The engine enforces this.
- Comp-off credits are earned automatically when an employee works on a public holiday because their brand is ALL_365.
- The pod lead is always the last-resort backup for any brand in their pod, even without an explicit assignment.
- Fractional loads (e.g. 0.34 + 0.33 + 0.33 = 1.00) are used for multi-person brands to prevent double-booking.
- The demo month is January 2027. Republic Day (26 Jan) is the only configured holiday.
- Brand-16 (Daybreak Active) has no floater backup — this is deliberate to demonstrate the fragile-brand radar and an unresolvable gap.

---

## Trade-offs

A greedy scheduler is fast and explainable but may miss a solution that an exact solver would find. For 34 employees and 20 brands this is not a practical problem — the repair pass resolves all gaps in the demo data except the deliberately fragile one. At 3× scale, a constraint solver would be the right next step.

---

## Test coverage

```bash
npm test
```

Tests cover (one passing + one failing case per rule):
- Solo-owner leave gap with pod lead also unavailable
- Manual edit introducing a gap
- Unauthorized coverage and daily load > 1.0
- Three calendar types on a public holiday
- Consecutive-day limit across month boundary
- Monday minimum-staff override
- Shorter streak limit forcing extra rest days
- Three-person team with one absent
- Floater not double-booked across two brands
- Explicit gap preserved when no one is available
- Ranked suggestions (primary before lead)
- Floater side-effect reported
- Repair moves weekly off and returns correct diff
- Locked gaps and cells not touched by repair
- Repair targets only the requested date
