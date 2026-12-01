# Technical Requirements Document (TRD)
## BeleSiri — Architecture, Algorithms, APIs & 6-Hour Build Plan

---

## 1. System Architecture (Zero-Friction 6-Hour Stack)

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 18 + Vite + Tailwind CSS + Lucide Icons | Instant HMR, clean responsive dashboard, zero build friction. |
| **Map / Route UI** | SVG Interactive Hub Graph (or `react-leaflet` with offline SVG fallback) | Hackathon venue Wi-Fi often blocks/throttles map tiles; a crisp interactive SVG Karnataka corridor network is 100% reliable and fast. |
| **Backend API** | Python 3.11+ + FastAPI + Pydantic v2 | Clean typed schemas, automatic Swagger docs (`/docs`), sub-10ms engine execution. |
| **Optimization Engine** | Pure Python deterministic solver (`engine.py`) | Explainable constraint satisfaction + net-return ranking + shelf-life decay; no brittle ML training required. |
| **Database** | SQLite (`belesiri.db` via built-in `sqlite3` or SQLModel) | Zero setup, single-file persistence, seeded deterministically on startup. |

### Directory Structure
```text
belesiri/
├── backend/
│   ├── main.py              # FastAPI app, CORS, startup seed, route handlers
│   ├── models.py            # Pydantic request/response & domain schemas
│   ├── db.py                # SQLite schema & deterministic Karnataka seed data
│   ├── engine.py            # Pre-crash risk detector, spoilage model, net-return optimizer & fallback rerouter
│   └── test_engine.py       # Pytest unit tests for constraints & rejection rerouting
└── frontend/
    ├── src/
    │   ├── api/client.ts    # Typed fetch wrapper for FastAPI
    │   ├── components/
    │   │   ├── MarketRadar.tsx        # Stage 1: Crash risk & arrival/price alerts
    │   │   ├── SurplusForm.tsx        # Stage 2: Lot intake + 1-click judge presets
    │   │   ├── RescueResults.tsx      # Stage 3: Ranked buyers, math breakdown & disqualified reasons
    │   │   ├── CorridorGraph.tsx      # Interactive SVG origin -> destination route visualizer
    │   │   └── ImpactBanner.tsx       # Stage 5: Kg rescued, ₹ recovered vs dump baseline
    │   └── App.tsx
    └── package.json
```

---

## 2. Core Algorithmic & Mathematical Specifications

> **Design Principle:** Every number shown on screen must come from explicit, inspectable formulas inside `engine.py`.

### 2.1 Stage 1 — Pre-Crash Surplus & Price Risk Detector
For each `(commodity, market_hub)` in simulated market snapshots:

$$\text{Price Drop \%} = \frac{P_{\text{7d\_avg}} - P_{\text{spot}}}{P_{\text{7d\_avg}}} \times 100$$

$$\text{Arrival Surge Ratio} = \frac{A_{\text{today}}}{A_{\text{7d\_avg}}}$$

$$\text{Risk Score } (0\text{–}100) = \text{clamp}\Big(0.45 \cdot \text{Price Drop \%} + 30 \cdot \max(0, \text{Arrival Surge Ratio} - 1) + 25 \cdot (1 - \text{Demand Index}),\; 0,\; 100\Big)$$

- **Thresholds:**
  - `Risk Score >= 70` **OR** `Spot Price <= Harvest + Base Transport Cost` → **`CRASH_ALERT`** (Red)
  - `40 <= Risk Score < 70` → **`ELEVATED_RISK`** (Amber)
  - `< 40` → **`NORMAL`** (Green)

---

### 2.2 Stage 2 — Remaining Shelf Life & Spoilage Decay Model
Each commodity has baseline shelf life (at ambient Karnataka transport conditions) and grade multipliers:

| Commodity | Base Shelf Life ($L_{\text{base}}$) | Grade A Factor | Grade B Factor | Grade C Factor | Harvest + Pack Cost ($C_{\text{harvest}}$) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Chrysanthemum** | 36 hours | 1.0 (36h) | 0.70 (25.2h) | 0.45 (16.2h) | ₹3.50 / kg |
| **Tomato** | 72 hours | 1.0 (72h) | 0.70 (50.4h) | 0.45 (32.4h) | ₹2.00 / kg |

$$\text{Remaining Shelf Life } (L_{\text{rem}}) = \max\Big(0,\; (L_{\text{base}} \times F_{\text{grade}}) - \text{Hours Since Harvest} - \text{Extra Delay Hours}\Big)$$

- **Transit Time:** $T_{\text{transit}} = \frac{\text{Distance (km)}}{\text{Avg Speed (35 km/h)}} + \text{Loading Buffer (0.5h)}$
- **Hard Shelf-Life Constraint:**
  - For fresh/retail buyers (`requires_fresh = True`): requires $L_{\text{rem}} - T_{\text{transit}} \ge \text{Min Residual Shelf Life (e.g., 6h)}$.
  - For industrial/processing buyers (agarbatti/dye/pulp): requires $L_{\text{rem}} - T_{\text{transit}} \ge 1\text{h}$.

---

### 2.3 Stage 3 — Net-Return Optimization & Constraint Solver

For each candidate buyer $b$ and lot $(Q, \text{grade}, \text{origin})$:

1. **Hard Feasibility Filters (collect explicit rejection reasons for UI transparency):**
   - `commodity_match`: Buyer accepts this commodity.
   - `grade_accepted`: Lot grade $\in b.\text{accepted\_grades}$.
   - `capacity_check`: $b.\text{available\_capacity\_kg} > 0$ (if `< Q`, either cap allocated kg or mark partial-fill).
   - `shelf_life_check`: $L_{\text{rem}} - T_{\text{transit}} \ge b.\text{min\_residual\_hours}$.
   - `not_excluded`: $b.\text{id} \notin \text{rejected\_buyer\_ids}$.

2. **Unit Economics per kg (for feasible buyers):**
   - **Gross Offer ($P_b$):** Buyer's quoted price/kg adjusted by grade multiplier (`A: 1.00`, `B: 0.88`, `C: 0.65`—unless buyer is a processor paying flat salvage rate).
   - **Transport Cost ($C_{\text{trans}}$):**
     $$C_{\text{trans}} = \frac{\text{Base Dispatch Fee (₹300)} + (\text{Distance km} \times \text{₹18/km})}{Q_{\text{alloc}}}$$
     *(Scaled smoothly per kg, clamped realistically for small vs. bulk trucks.)*
   - **Handling & Packaging Cost ($C_{\text{hand}}$):** Buyer/channel-specific (e.g., `₹0.80/kg` crates for retail vs `₹0.30/kg` gunny/bulk sacks for processors).
   - **Expected Transit Spoilage Loss ($C_{\text{spoil}}$):**
     $$\text{Spoilage Rate} = \min\Big(0.35,\; \frac{T_{\text{transit}}}{L_{\text{rem}}} \times 0.40\Big), \quad C_{\text{spoil}} = P_b \times \text{Spoilage Rate}$$
     *(Note: Processors of dye/agarbatti/pulp have reduced spoilage sensitivity factor `0.15` vs `0.40` for fresh florists.)*
   - **Net Return per kg:**
     $$\text{Net}_{b} = P_b - C_{\text{trans}} - C_{\text{hand}} - C_{\text{spoil}}$$
   - **Total Lot Net Return (₹):**
     $$\text{Total Net} = \text{Net}_{b} \times Q_{\text{alloc}}$$

3. **Viability Rule (Anti-Dump Check):**
   - If $\text{Net}_{b} \le 0$: classify as **`ECONOMICALLY_UNVIABLE`** (selling loses money vs. leaving unharvested/dumping).
   - Sort all viable buyers descending by **Total Net Return (₹)** (and tie-break by shorter $T_{\text{transit}}$).

---

### 2.4 Stage 4 — Fallback Rerouting & Optional Lot Splitting
When the user clicks **`Simulate Buyer Rejection`** on `buyer_id`:
1. Add `buyer_id` to `excluded_buyer_ids`.
2. Increment `extra_delay_hours += 2.0` (simulating negotiation/waiting delay).
3. Re-run `optimize_rescue()` with updated remaining shelf life $L_{\text{rem}}$.
4. **If top remaining buyer has `available_capacity_kg < Q`:**
   - Allocate `min(Q, cap_1)` to Buyer #2 and greedily allocate remaining `Q - cap_1` to Buyer #3 (**Multi-Destination Split Rescue**), summing total net recovery!
5. **If zero buyers have `Net > 0`:**
   - Trigger **`ZERO_DUMP_SALVAGE_MODE`**: recommend nearest composting / bio-waste / temple-waste collection at break-even transport subsidy to prevent roadside littering.

---

## 3. Data Model & Seed Dataset (SQLite)

### Tables
1. `market_snapshots`: `id, commodity, hub_name, lat, lng, spot_price_per_kg, avg_7d_price_per_kg, arrivals_today_tons, avg_7d_arrivals_tons, demand_index, updated_at`
2. `buyers`: `id, name, buyer_type, hub_name, lat, lng, commodity, accepted_grades_json, offer_price_per_kg, flat_grade_pricing, available_capacity_kg, min_residual_hours, handling_cost_per_kg, spoilage_sensitivity, phone_sim`
3. `rescue_logs`: `id, commodity, origin_hub, quantity_kg, grade, hours_since_harvest, recommended_buyer_id, net_return_total, avoided_loss_total, status, created_at`

### Seed Hubs & Coordinates (Karnataka Corridor)
- **Origins:** `Chikkaballapur` (13.4355, 77.7315), `Mandya` (12.5218, 76.8951), `Kolar` (13.1362, 78.1291), `Madanapalle` (13.5503, 78.5029)
- **Seeded Buyers (8–10 Chrysanthemum + 5 Tomato):**
  1. *Chikkaballapur Local Mandi* (Mandi — ₹1/kg crash benchmark → proves negative net return)
  2. *Devanahalli Temple & Garland Collective* (Garland/Temple — 22 km from Chikkaballapur, ₹14/kg, cap 600 kg, Grades A/B)
  3. *KR Market Wholesale Florists (Bengaluru)* (Retail/Wholesale — 58 km, ₹16/kg, cap 350 kg, Grade A/B, strict shelf life)
  4. *Yelahanka Event Decorators Hub* (Decorator — 42 km, ₹15/kg, cap 250 kg, Grade A only)
  5. *Hosur Agarbatti & Natural Dye Unit* (Processor — 95 km, ₹8.50/kg flat salvage, cap 3,000 kg, Grades A/B/C, low spoilage sensitivity)
  6. *Ramanagara Bio-Extract & Compost Co-op* (Salvage Processor — 105 km, ₹5.50/kg flat, cap 5,000 kg, Grades B/C)
  7. *Tumakuru Flower Retailers Association* (Retailer — 88 km, ₹12.50/kg, cap 400 kg, Grades A/B)
  8. *(Plus 4–5 Tomato buyers: Kolar Retailer, Bengaluru Supermarket DC, Hosur Tomato Pulp & Puree Processor, Chittoor Ketchup Plant, Distant Mandi)*

*(Distances calculated via Haversine × `1.28` road tortuosity factor—accurate within ~5–10% without needing Google Maps API keys!)*

---

## 4. API Contract (FastAPI)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check + DB seed status |
| `GET` | `/api/market-risk?commodity=chrysanthemum` | Returns all hubs with risk score, `CRASH_ALERT` badge, price drop %, and pre-harvest advisory |
| `GET` | `/api/presets` | Returns the 1-click judge demo presets (Chrysanthemum ₹1/kg crash & Tomato Grade B glut) |
| `POST` | `/api/rescue/optimize` | Runs constraint solver + net-return ranking + optional lot splitting + disqualified buyer reasons |
| `POST` | `/api/rescue/reroute` | Accepts prior lot + `rejected_buyer_ids[]` + `extra_delay_hours`, returns updated Plan B recommendation |
| `GET` | `/api/analytics/impact` | Aggregated kg rescued, ₹ farmer income recovered, dump baseline comparison |
| `POST` | `/api/rescue/commit` | Logs a farmer's accepted rescue dispatch into `rescue_logs` to update live impact counters |

### Example `POST /api/rescue/optimize` Request & Response
```json
// Request
{
  "commodity": "chrysanthemum",
  "origin_hub": "Chikkaballapur",
  "quantity_kg": 500,
  "grade": "B",
  "hours_since_harvest": 4.0,
  "rejected_buyer_ids": [],
  "extra_delay_hours": 0.0
}
```
```json
// Response (abbreviated)
{
  "lot_summary": {
    "remaining_shelf_life_hours": 21.2,
    "local_mandi_net_per_kg": -2.5,
    "local_mandi_total_net": -1250.0
  },
  "recommended_plan": {
    "primary": {
      "buyer_id": 2,
      "buyer_name": "Devanahalli Temple & Garland Collective",
      "buyer_type": "Garland & Temple Bulk",
      "allocated_kg": 500,
      "distance_km": 24.6,
      "transit_hours": 1.2,
      "breakdown": {
        "gross_offer_per_kg": 12.32,
        "transport_per_kg": 1.49,
        "handling_per_kg": 0.50,
        "spoilage_loss_per_kg": 0.28,
        "net_return_per_kg": 10.05
      },
      "total_net_return": 5025.0,
      "recovery_vs_mandi": 6275.0
    },
    "split_allocations": []
  },
  "ranked_alternatives": [ ... ],
  "disqualified_buyers": [
    {
      "buyer_name": "Yelahanka Event Decorators Hub",
      "reason": "Grade B not accepted (requires Grade A)"
    },
    {
      "buyer_name": "Chikkaballapur Local Mandi",
      "reason": "Economically unviable (Net -₹2.50/kg; below transport & handling)"
    }
  ]
}
```

---

## 5. Team Division & 6-Hour Execution Timeline

### 4-Person Team Split
| Role | Ownership | Key Deliverables |
| :--- | :--- | :--- |
| **Dev 1 — Engine & Math** | `engine.py`, `test_engine.py` | Risk score, Haversine distance, shelf-life decay, net-return formula, rejection rerouter & lot splitter |
| **Dev 2 — Backend & Seed Data** | `db.py`, `models.py`, `main.py` | SQLite setup, realistic Karnataka hubs/buyers seed, FastAPI endpoints, CORS & Swagger |
| **Dev 3 — Core UI & Flow** | `SurplusForm.tsx`, `RescueResults.tsx`, `App.tsx` | Form + judge presets, ranked cards, "Show Math" breakdown, "Simulate Rejection" button |
| **Dev 4 — Radar, Map & Pitch** | `MarketRadar.tsx`, `CorridorGraph.tsx`, `ImpactBanner.tsx` | Crash alert dashboard, interactive SVG hub route graph, simulated data badge, 3-min pitch deck |

### Hour-by-Hour Milestones
- **Hour 0:00 – 0:30 | Alignment & Scaffold:** Init Git repo, Python venv + Vite React Tailwind app, freeze JSON contract above.
- **Hour 0:30 – 2:00 | Parallel Core Build:**
  - Backend team completes `db.py` + `engine.py` + `/api/rescue/optimize` and verifies with `pytest` + Swagger `/docs`.
  - Frontend team builds layout shell, `MarketRadar`, `SurplusForm` with presets, and mocks JSON temporarily.
- **Hour 2:00 – 3:30 | Integration Checkpoint #1:** Connect React frontend to live FastAPI backend. Verify Preset 1 (Chrysanthemum 500 kg) and Preset 2 (Tomato 2,000 kg) render real calculations.
- **Hour 3:30 – 4:30 | Signature Feature & Polish:** Wire `Simulate Buyer Rejection` → `/api/rescue/reroute`, lot-splitting fallback, disqualified-buyer drawer, and SVG `CorridorGraph` highlighting active route changes.
- **Hour 4:30 – 5:15 | Stress Test & Hardening:** Test edge cases (0h vs 20h post-harvest, 50 kg vs 5,000 kg, Grade C salvage, multiple consecutive rejections). Verify `"Simulated Karnataka Market Feed"` badges are visible.
- **Hour 5:15 – 6:00 | Demo Freeze & Rehearsal:** `git tag demo-ready`. No new code after 5:30! Run the 3-minute live demo script 3 times and prepare answers for judge Q&A.

---

## 6. Judge Q&A Cheat Sheet (Technical Defense)

1. **"How is this different from e-NAM or Ninjacart?"**  
   *"e-NAM discovers mandi prices; Ninjacart procures planned Grade A produce. BeleSiri is a **two-stage rescue engine**: it flags price-crash risk before harvest and optimizes distressed/lower-grade lots across non-traditional channels (temples, garland collectives, agarbatti/dye extractors) by net return after spoilage and transport—with automated Plan B rerouting on rejection."*
2. **"Where does your market & buyer data come from?"**  
   *"For this 6-hour prototype, we use a realistic simulated dataset modeled on Karnataka flower & tomato corridors (Chikkaballapur, KR Market, Devanahalli, Hosur, Madanapalle), explicitly badged as simulated. In production, Stage 1 ingests Agmarknet/e-NAM daily arrival & modal price feeds, and Stage 2 pulls live capacity from onboarded processors and FPO buyers."*
3. **"Why deterministic optimization instead of training an ML model?"**  
   *"Farmers need **explainable, constraint-safe decisions** in seconds—knowing exact ₹ transport cost, capacity limits, and shelf-life cutoffs. A deterministic net-return optimizer gives 100% transparent math and zero black-box hallucinations; ML slots in later only for 7-day price-crash forecasting."*
