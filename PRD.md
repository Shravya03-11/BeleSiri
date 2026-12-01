# Product Requirements Document (PRD)
## BeleSiri — Perishable Surplus Prediction, Rescue & Redistribution Engine

> **Buildathon Scope:** 6-Hour Working MVP  
> **Primary Flagship Commodity:** Chrysanthemum (*Sevanthige*) — Karnataka Flower Corridor (Chikkaballapur / Mandya / Bengaluru)  
> **Secondary Generalization Preset:** Tomatoes — Kolar / Madanapalle Corridor  
> **Core Thesis:** Marketplaces list buyers. **BeleSiri** detects price crashes early and optimizes *where* unsold perishable produce goes to maximize **net farmer return** after transport, handling, shelf-life decay, and rejection fallbacks—before it gets dumped on the road.

---

## 1. Problem Statement & Real-World Context

### The Pain
When market arrivals spike or demand drops suddenly, perishable produce prices collapse below harvesting and transport costs:
- **Real-world trigger (Chrysanthemum Crash):** In Karnataka hubs like Chikkaballapur and Mandya, chrysanthemum (*Sevanthige*) prices have crashed to **₹1/kg**. Because harvesting, packing, and transporting flowers costs ₹3–₹5/kg, farmers suffer a *deeper net loss* if they sell at the mandi—forcing them to **dump entire harvests on the roadside**.
- **Broader perishable loss:** Post-harvest losses in India remain high (NABCONS study: **6.02–15.05%** in fruits, **4.87–11.61%** in vegetables, **11.61%** in tomatoes).

### Why Existing Platforms Aren't Enough (Judge Defense)
| Platform | What It Does | The Gap BeleSiri Solves |
| :--- | :--- | :--- |
| **e-NAM** | Online mandi bidding & price discovery | Assumes produce reaches the mandi and buyers exist at viable prices; no pre-harvest glut warning or non-mandi salvage routing. |
| **AgriBazaar / Ninjacart** | B2B marketplace, sourcing, standard retail supply chain | Built for planned Grade-A procurement; doesn't dynamically reroute *distressed, time-critical, lower-grade* surplus across alternative uses (garlands, temples, agarbatti/dye processors) with instant rejection fallbacks. |

### Final Problem Statement
> *"How might we predict approaching agricultural surplus and price crashes, then dynamically match and redirect unsold perishable produce to the highest net-return buyers or alternative processors—with instant fallback rerouting—to minimize farmer losses and prevent roadside dumping?"*

---

## 2. Target Users & Personas

1. **Primary User — Small/Medium Farmer or FPO Coordinator (e.g., Ramesh in Chikkaballapur)**
   - Needs a 30-second mobile-friendly intake: enter crop, kg, grade, harvest time, location.
   - Needs an immediate, trustworthy **"Do I harvest / where do I send this?"** answer in ₹ net profit, not a confusing directory of 50 phone numbers.
2. **Secondary User — Alternative & Bulk Buyers (Florists, Garland Makers, Temple Trusts, Event Decorators, Incense/Dye Processors, Food Processors)**
   - Needs visibility into discounted surplus lots matching their accepted quality grade, capacity, and delivery window.
   - Can accept or **reject** an incoming dispatch (triggering BeleSiri's fallback rerouting).
3. **Demo / Judging Persona — Market Analyst / Admin**
   - Views the **Pre-Crash Surplus Radar** and **Rescue Impact Dashboard** (kg rescued, ₹ recovered vs. ₹1/kg dump baseline, CO₂/waste avoided).

---

## 3. Product Goals & 6-Hour Scope Boundaries

### P0 — Must Ship (Hours 0–4.5)
1. **Stage 1: Pre-Crash Market Risk Indicator (Early Warning)**
   - Simulated regional market feed (Chikkaballapur, KR Market Bengaluru, Mandya, Hosur, Kolar) clearly badged as `Simulated Market Feed`.
   - Computes **Crash Risk Level** (`LOW` / `ELEVATED` / `CRASH ALERT`) from arrival spike ratio, 7-day price drop %, and buyer demand index.
   - Surfaces actionable pre-harvest advice (e.g., *"Hold non-urgent cut / pre-route Grade B & C to processors"*).
2. **Stage 2: Rapid Surplus Intake + Demo Scenario Presets**
   - Form fields: Commodity (`Chrysanthemum` / `Tomato`), Quantity (kg), Grade (`A - Fresh`, `B - Slight Wilting/Bruised`, `C - Processing/Salvage Only`), Harvest Time (hours ago), Origin Hub.
   - **1-Click Judge Demo Presets**:
     - *Preset 1:* `500 kg Chrysanthemum · Grade B · Chikkaballapur (Local Mandi: ₹1/kg crash)`
     - *Preset 2:* `2,000 kg Tomatoes · Grade B · Madanapalle (Local Mandi: ₹4/kg glut)`
3. **Stage 3: Intelligent Net-Return Optimization & Destination Ranking**
   - Filters out infeasible buyers (insufficient remaining shelf life vs. transit time, unaccepted quality grade, insufficient remaining daily capacity, or net return ≤ ₹0).
   - Ranks viable destinations by **Net Return (₹ and ₹/kg)** = `Gross Offer - Transport Cost - Handling/Packing Cost - Transit Spoilage Penalty`.
   - Shows a **Transparent Math Breakdown** ("Why #1 Won") for every destination, plus **Rejected/Infeasible Reasons** for disqualified buyers (proves real constraint logic, not hardcoded mocks).
4. **Stage 4: Signature Feature — "Buyer Rejected -> Auto-Reroute Plan B"**
   - Interactive button on the #1 Recommended Buyer: **`Simulate Buyer Rejection`**.
   - Advances simulated clock / transit delay (e.g., +2 hrs), recalculates remaining shelf life, excludes the rejecting buyer, and **instantly reroutes** the lot to the #2 best viable destination (or triggers lot-splitting / salvage mode if needed) while displaying updated net recovery vs. dumping.
5. **Stage 5: Impact Analytics & Route Visualization**
   - Visual corridor map/network showing origin → ranked buyers (green = recommended, amber = backup, red = rejected/infeasible).
   - Live metrics: **Produce Rescued (kg)**, **Farmer Net Recovery (₹)**, **Avoided Loss vs. ₹1/kg Mandi Dump**, and **Waste Diverted (%)**.

### P1 — Nice-to-Have Polish (Only if P0 works by Hour 4.5)
- **Smart Lot Splitting:** If Buyer #1 only has 300 kg capacity for a 500 kg lot, automatically split `300 kg → Buyer #1` + `200 kg → Buyer #2`.
- **Kannada / Simple Farmer View Toggle:** Key labels & action summary in simple bilingual English/Kannada cards for Chikkaballapur/Mandya authenticity.

### P2 — Explicitly Out of Scope (Do NOT Build in 6 Hours)
- Real payment gateway / UPI settlement.
- Live scraping of e-NAM / government portals (use cleanly structured, clearly labeled simulated datasets).
- Custom-trained deep learning computer vision for flower grading (use explicit Grade A/B/C selector with visual criteria).
- User authentication / OTP login flows (use quick persona switcher: Farmer / Buyer / Analyst).

---

## 4. Core User Flows (The 3-Minute Winning Demo Script)

1. **Act 1 — The Early Warning (Before Waste Happens) [45 sec]**
   - Judge sees the **Market Risk Radar**: Chikkaballapur Chrysanthemum arrivals are **+185% above normal** and price has fallen **82% to ₹1/kg (`CRASH ALERT`)**.
   - System explains why: local mandi demand is saturated; harvesting & hauling to local mandi loses money (`₹1 offer - ₹3.50 cost = -₹2.50/kg`).
2. **Act 2 — Surplus Rescue & Net-Return Optimization [60 sec]**
   - Click **`Load Preset: 500 kg Chrysanthemum (Grade B, Chikkaballapur)`**.
   - Engine evaluates 8 regional buyers across florists, garland makers, temple trusts, event decorators, and agarbatti/natural-dye units:
     - *Local Chikkaballapur Mandi* → **Disqualified** (Net: **-₹2.50/kg** — dumping zone).
     - *KR Market Florist (Bengaluru)* → **#2 Backup** (Higher gross ₹16/kg, but ₹4.20 transport + ₹2.10 spoilage penalty + 300 kg cap → Net **₹9.70/kg**).
     - *Devanahalli Temple & Garland Collective* → **#1 Recommended** (Gross ₹14/kg, nearby 22 km, low spoilage, 600 kg cap → Net **₹10.90/kg**, total **₹5,450 net rescued** vs. **-₹1,250 loss**).
     - *Hosur Agarbatti & Natural Dye Extractor* → **#3 Salvage Backup** (Accepts Grade B & C at ₹8.50/kg → Net **₹5.20/kg**).
   - Click **"Show Math"** to prove real transparent optimization.
3. **Act 3 — The Twist: Rejection & Instant Fallback Reroute [45 sec]**
   - Click **`Simulate Rejection by #1 Buyer`**.
   - System marks Devanahalli Collective as `REJECTED`, deducts 2 hours of shelf life, re-runs constraints, and automatically promotes **KR Market Florist (300 kg @ ₹9.70/kg)** + **Hosur Agarbatti Unit (200 kg @ ₹5.00/kg)** (or single best #2 fallback), still saving **₹3,910 net** instead of roadside dumping.
4. **Act 4 — Generalization Proof [30 sec]**
   - Toggle preset to **2,000 kg Tomatoes (Grade B, Madanapalle)** → Engine shifts shelf-life curve and routes to **Tomato Pulp Processor** over distant wholesale market.

---

## 5. Success Metrics (How Judges Evaluate Us)

- **Technical Credibility:** Deterministic, explainable optimization with real constraints (shelf life, transit time, grade compatibility, capacity, net ₹ math)—zero fake hardcoded outputs.
- **Clarity of Differentiation:** Judges immediately grasp *"Early Crash Detection + Net-Return Rescue + Fallback Rerouting"* vs. generic farmer-buyer marketplaces.
- **Demo Reliability:** End-to-end flow runs locally in <100ms per query with zero external API dependencies.
