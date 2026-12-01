"""Crop-specific post-harvest freshness estimation, uncertainty modeling, and spoilage alert engine."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from market_service import normalize_commodity

# Credible post-harvest reference catalog (ICAR-IIHR Bengaluru, TNAU Agritech Portal, UC Davis Postharvest Center)
SEED_CROP_METADATA: List[Dict[str, Any]] = [
    {
        "commodity": "Spinach",
        "variety": "Palak / Tropical Leafy",
        "category": "Vegetables",
        "ambient_min_hours": 14.0,
        "ambient_max_hours": 30.0,
        "cold_min_hours": 120.0,
        "cold_max_hours": 240.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 4.0,
        "recommended_humidity_min_pct": 95.0,
        "recommended_humidity_max_pct": 98.0,
        "storage_type": "Hydro-cooled cold room / damp perforated crate",
        "perishability_tier": "ULTRA_PERISHABLE",
        "respiration_behavior": "Very high respiration and leaf transpiration; wilts rapidly under ambient heat.",
        "source_reference": "UC Davis Postharvest Technology Center & ICAR-IIHR Leafy Greens Guidelines",
        "conditions_and_limitations": "Shelf life drops sharply above 15°C or in unventilated sacks; washing without cooling accelerates bacterial decay.",
    },
    {
        "commodity": "Tomato",
        "variety": "Hybrid / Roma",
        "category": "Vegetables",
        "ambient_min_hours": 60.0,
        "ambient_max_hours": 120.0,
        "cold_min_hours": 192.0,
        "cold_max_hours": 336.0,
        "recommended_temp_min_c": 12.0,
        "recommended_temp_max_c": 16.0,
        "recommended_humidity_min_pct": 85.0,
        "recommended_humidity_max_pct": 92.0,
        "storage_type": "Cool shaded ventilated crates (avoid chilling below 10°C)",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Climacteric fruit; continues ripening post-harvest depending on breaker vs red-ripe maturity.",
        "source_reference": "ICAR-IIHR Postharvest Management of Tomato & UC Davis Produce Facts",
        "conditions_and_limitations": "Mature-red fruit softens 2x faster than turning/breaker fruit; stacking >3 layers increases bruising.",
    },
    {
        "commodity": "Chrysanthemum",
        "variety": "Poornima / Chandini Loose Flower",
        "category": "Flowers",
        "ambient_min_hours": 18.0,
        "ambient_max_hours": 42.0,
        "cold_min_hours": 96.0,
        "cold_max_hours": 168.0,
        "recommended_temp_min_c": 2.0,
        "recommended_temp_max_c": 5.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Shaded bamboo baskets / forced-air pre-cooled room",
        "perishability_tier": "ULTRA_PERISHABLE",
        "respiration_behavior": "High petal ethylene/heat sensitivity; moisture trapping causes rapid petal browning.",
        "source_reference": "ICAR-DFR (Directorate of Floricultural Research) & TNAU Floriculture Handbook",
        "conditions_and_limitations": "Field heat removal within 2 hours of harvest strongly determines garland usability.",
    },
    {
        "commodity": "Jasmine",
        "variety": "Mysore Mallige / Gundu",
        "category": "Flowers",
        "ambient_min_hours": 10.0,
        "ambient_max_hours": 24.0,
        "cold_min_hours": 48.0,
        "cold_max_hours": 72.0,
        "recommended_temp_min_c": 4.0,
        "recommended_temp_max_c": 8.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Cool damp muslin/corrugated box",
        "perishability_tier": "ULTRA_PERISHABLE",
        "respiration_behavior": "Unopened buds open rapidly above 22°C and lose fragrance within a day.",
        "source_reference": "TNAU Agritech Floriculture & ICAR-IIHR Postharvest Bulletins",
        "conditions_and_limitations": "Closed white buds last markedly longer than partially opened morning flowers.",
    },
    {
        "commodity": "Marigold",
        "variety": "African Orange / Yellow",
        "category": "Flowers",
        "ambient_min_hours": 24.0,
        "ambient_max_hours": 56.0,
        "cold_min_hours": 120.0,
        "cold_max_hours": 192.0,
        "recommended_temp_min_c": 4.0,
        "recommended_temp_max_c": 7.0,
        "recommended_humidity_min_pct": 88.0,
        "recommended_humidity_max_pct": 94.0,
        "storage_type": "Ventilated gunny/plastic crates",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Moderate-to-high respiration; petals shatter if compressed warm.",
        "source_reference": "ICAR-DFR Postharvest Handling Manual",
        "conditions_and_limitations": "Wet harvest petals risk fungal rot inside tight sacks.",
    },
    {
        "commodity": "Banana",
        "variety": "Yelakki / Robusta",
        "category": "Fruits",
        "ambient_min_hours": 72.0,
        "ambient_max_hours": 144.0,
        "cold_min_hours": 240.0,
        "cold_max_hours": 480.0,
        "recommended_temp_min_c": 13.0,
        "recommended_temp_max_c": 15.0,
        "recommended_humidity_min_pct": 88.0,
        "recommended_humidity_max_pct": 94.0,
        "storage_type": "Ventilated cushioned crates (never store below 12°C)",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Strong climacteric fruit; continues ripening rapidly after harvest as starch converts to sugar.",
        "source_reference": "ICAR-NRCB (National Research Centre for Banana) & UC Davis Produce Facts",
        "conditions_and_limitations": "Yellow-spotted full-ripe hands have <48h retail life; green-turning bunches have wider window.",
    },
    {
        "commodity": "Onion",
        "variety": "Bellary Red / Bangalore Rose",
        "category": "Vegetables",
        "ambient_min_hours": 240.0,
        "ambient_max_hours": 720.0,
        "cold_min_hours": 1440.0,
        "cold_max_hours": 2880.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 4.0,
        "recommended_humidity_min_pct": 65.0,
        "recommended_humidity_max_pct": 70.0,
        "storage_type": "Dry well-ventilated mesh bags / bamboo chawl",
        "perishability_tier": "DURABLE",
        "respiration_behavior": "Low respiration cured bulb; high humidity (>75%) triggers sprouting and neck rot.",
        "source_reference": "ICAR-DOGR (Directorate of Onion and Garlic Research)",
        "conditions_and_limitations": "Uncured or rain-harvested bulbs spoil much faster than field-cured bulbs.",
    },
    {
        "commodity": "Potato",
        "variety": "Jyoti / Kufri Pukhraj",
        "category": "Vegetables",
        "ambient_min_hours": 360.0,
        "ambient_max_hours": 840.0,
        "cold_min_hours": 1800.0,
        "cold_max_hours": 3600.0,
        "recommended_temp_min_c": 4.0,
        "recommended_temp_max_c": 10.0,
        "recommended_humidity_min_pct": 85.0,
        "recommended_humidity_max_pct": 90.0,
        "storage_type": "Dark cool ventilated bags / cold store",
        "perishability_tier": "DURABLE",
        "respiration_behavior": "Low respiration cured tuber; sunlight exposure causes chlorophyll greening.",
        "source_reference": "ICAR-CPRI (Central Potato Research Institute) Shimla",
        "conditions_and_limitations": "Skinned immature tubers or wet tubers rot early; bruised lots require rapid sorting.",
    },
    {
        "commodity": "Brinjal",
        "variety": "Purple Round / Bottle Brinjal",
        "category": "Vegetables",
        "ambient_min_hours": 48.0,
        "ambient_max_hours": 96.0,
        "cold_min_hours": 168.0,
        "cold_max_hours": 240.0,
        "recommended_temp_min_c": 10.0,
        "recommended_temp_max_c": 12.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Ventilated plastic crates",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Moderate respiration; chilling injury occurs below 10°C.",
        "source_reference": "TNAU Agritech & UC Davis Postharvest Eggplant Facts",
        "conditions_and_limitations": "Water loss leads to shrivelling when humidity drops below 85%.",
    },
    {
        "commodity": "Cabbage",
        "variety": "Green Compact Head",
        "category": "Vegetables",
        "ambient_min_hours": 72.0,
        "ambient_max_hours": 144.0,
        "cold_min_hours": 480.0,
        "cold_max_hours": 960.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 2.0,
        "recommended_humidity_min_pct": 95.0,
        "recommended_humidity_max_pct": 98.0,
        "storage_type": "Cool ventilated crates",
        "perishability_tier": "SEMI_PERISHABLE",
        "respiration_behavior": "Moderate respiration head brassica; outer wrapper leaves buffer moisture loss.",
        "source_reference": "UC Davis Postharvest Cabbage Facts",
        "conditions_and_limitations": "Ethylene exposure from ripening fruits causes leaf yellowing.",
    },
    {
        "commodity": "Cauliflower",
        "variety": "Snowball",
        "category": "Vegetables",
        "ambient_min_hours": 48.0,
        "ambient_max_hours": 84.0,
        "cold_min_hours": 336.0,
        "cold_max_hours": 504.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 2.0,
        "recommended_humidity_min_pct": 95.0,
        "recommended_humidity_max_pct": 98.0,
        "storage_type": "Crates with protective jacket leaves",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Curds brown and loosen rapidly above 18°C.",
        "source_reference": "UC Davis Postharvest Center & ICAR-IARI Guidelines",
        "conditions_and_limitations": "Removing jacket leaves too early increases scuffing and curd browning.",
    },
    {
        "commodity": "Carrot",
        "variety": "Ooty / Nantes",
        "category": "Vegetables",
        "ambient_min_hours": 96.0,
        "ambient_max_hours": 168.0,
        "cold_min_hours": 720.0,
        "cold_max_hours": 1440.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 2.0,
        "recommended_humidity_min_pct": 95.0,
        "recommended_humidity_max_pct": 98.0,
        "storage_type": "Topped washed crates in cold storage",
        "perishability_tier": "SEMI_PERISHABLE",
        "respiration_behavior": "Root crop; retains crispness well if kept humid and cool.",
        "source_reference": "UC Davis Postharvest Carrot Facts",
        "conditions_and_limitations": "Topped roots last much longer than bunched roots with greens attached.",
    },
    {
        "commodity": "Okra",
        "variety": "Arka Anamika",
        "category": "Vegetables",
        "ambient_min_hours": 24.0,
        "ambient_max_hours": 48.0,
        "cold_min_hours": 144.0,
        "cold_max_hours": 216.0,
        "recommended_temp_min_c": 7.0,
        "recommended_temp_max_c": 10.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Shallow perforated baskets",
        "perishability_tier": "ULTRA_PERISHABLE",
        "respiration_behavior": "Very high respiration and blackening if bruised or stored below 7°C.",
        "source_reference": "ICAR-IIHR Vegetable Postharvest Handbook",
        "conditions_and_limitations": "Friction bruising turns pods dark within 6 hours in deep sacks.",
    },
    {
        "commodity": "Mango",
        "variety": "Alphonso / Totapuri / Badami",
        "category": "Fruits",
        "ambient_min_hours": 72.0,
        "ambient_max_hours": 144.0,
        "cold_min_hours": 336.0,
        "cold_max_hours": 504.0,
        "recommended_temp_min_c": 12.0,
        "recommended_temp_max_c": 14.0,
        "recommended_humidity_min_pct": 85.0,
        "recommended_humidity_max_pct": 90.0,
        "storage_type": "Single-layer CFB boxes with ethylene vents",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Climacteric tropical fruit; tree-ripe fruits soften much faster than mature-green.",
        "source_reference": "ICAR-CISH & IIHR Mango Export & Postharvest Protocol",
        "conditions_and_limitations": "Chilling injury below 11°C; latex sap burn lowers visual grade.",
    },
    {
        "commodity": "Grapes",
        "variety": "Thompson Seedless / Bangalore Blue",
        "category": "Fruits",
        "ambient_min_hours": 36.0,
        "ambient_max_hours": 72.0,
        "cold_min_hours": 480.0,
        "cold_max_hours": 960.0,
        "recommended_temp_min_c": 0.0,
        "recommended_temp_max_c": 2.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Pre-cooled punnets / CFB grape cartons",
        "perishability_tier": "PERISHABLE",
        "respiration_behavior": "Non-climacteric berry; berry shatter & stem drying accelerate in dry warm air.",
        "source_reference": "ICAR-NRC Grapes Pune Postharvest Standards",
        "conditions_and_limitations": "Requires rapid cooling within 4–6h of harvest to prevent rachis browning.",
    },
    {
        "commodity": "Pomegranate",
        "variety": "Bhagwa",
        "category": "Fruits",
        "ambient_min_hours": 168.0,
        "ambient_max_hours": 336.0,
        "cold_min_hours": 1080.0,
        "cold_max_hours": 1800.0,
        "recommended_temp_min_c": 5.0,
        "recommended_temp_max_c": 7.0,
        "recommended_humidity_min_pct": 90.0,
        "recommended_humidity_max_pct": 95.0,
        "storage_type": "Ventilated corrugated cartons",
        "perishability_tier": "SEMI_PERISHABLE",
        "respiration_behavior": "Low-respiration hard rind fruit; loses moisture via husk if RH <85%.",
        "source_reference": "ICAR-NRCP Solapur Pomegranate Handling Manual",
        "conditions_and_limitations": "Surface cracking allows fungal entry; intact fruits hold well.",
    },
    {
        "commodity": "Rice",
        "variety": "Sona Masoori / Paddy",
        "category": "Grains & Cereals",
        "ambient_min_hours": 2160.0,
        "ambient_max_hours": 4320.0,
        "cold_min_hours": 4320.0,
        "cold_max_hours": 8640.0,
        "recommended_temp_min_c": 15.0,
        "recommended_temp_max_c": 25.0,
        "recommended_humidity_min_pct": 55.0,
        "recommended_humidity_max_pct": 65.0,
        "storage_type": "Dry hermetically sealed / moisture-barrier bags",
        "perishability_tier": "DURABLE",
        "respiration_behavior": "Dry cereal grain; requires grain moisture <=13% to avoid fungal heating.",
        "source_reference": "ICAR-NRRI & FAO Grain Postharvest Compendium",
        "conditions_and_limitations": "Moisture above 14.5% drives rapid mould and weevil activity.",
    },
    {
        "commodity": "Toor Dal",
        "variety": "Tur / Pigeon Pea",
        "category": "Pulses & Spices",
        "ambient_min_hours": 2160.0,
        "ambient_max_hours": 4320.0,
        "cold_min_hours": 4320.0,
        "cold_max_hours": 8640.0,
        "recommended_temp_min_c": 15.0,
        "recommended_temp_max_c": 25.0,
        "recommended_humidity_min_pct": 55.0,
        "recommended_humidity_max_pct": 65.0,
        "storage_type": "Dry ventilated woven/hermetic bags",
        "perishability_tier": "DURABLE",
        "respiration_behavior": "Dried legume pulse; stable when grain moisture <11%.",
        "source_reference": "ICAR-IIPR Kanpur Pulse Storage Guidelines",
        "conditions_and_limitations": "High ambient humidity promotes bruchid beetle infestation.",
    },
]

DEFAULT_CROP_METADATA: Dict[str, Any] = {
    "commodity": "General Produce",
    "variety": "Standard",
    "category": "General",
    "ambient_min_hours": 48.0,
    "ambient_max_hours": 96.0,
    "cold_min_hours": 168.0,
    "cold_max_hours": 336.0,
    "recommended_temp_min_c": 4.0,
    "recommended_temp_max_c": 12.0,
    "recommended_humidity_min_pct": 85.0,
    "recommended_humidity_max_pct": 95.0,
    "storage_type": "Clean ventilated shade / cold room if leafy or floral",
    "perishability_tier": "PERISHABLE",
    "respiration_behavior": "Crop-specific storage reference unavailable; wider uncertainty applied.",
    "source_reference": "General Postharvest Horticulture Baseline (ICAR / UC Davis)",
    "conditions_and_limitations": "Exact cultivar data missing; confirm via physical inspection.",
}


def resolve_metadata_for_crop(
    commodity: str,
    catalog: List[Dict[str, Any]],
) -> Dict[str, Any]:
    norm = normalize_commodity(commodity).lower()
    for row in catalog:
        if row["commodity"].lower() == norm:
            return row
    for row in SEED_CROP_METADATA:
        if row["commodity"].lower() == norm:
            return row
    return {**DEFAULT_CROP_METADATA, "commodity": normalize_commodity(commodity)}


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value or not str(value).strip():
        return None
    raw = str(value).strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        try:
            dt = datetime.strptime(raw[:10], "%Y-%m-%d")
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def calculate_freshness_assessment(
    listing: Dict[str, Any],
    metadata: Dict[str, Any],
    harvest_record: Optional[Dict[str, Any]] = None,
    storage_condition: Optional[Dict[str, Any]] = None,
    latest_ai_defect: Optional[Dict[str, Any]] = None,
    latest_human_qc: Optional[Dict[str, Any]] = None,
    stage_key: Optional[str] = None,
    now_dt: Optional[datetime] = None,
) -> Dict[str, Any]:
    """
    Calculate transparent crop-specific remaining freshness range with honest uncertainty
    when temperature, humidity, or exact harvest time are missing.
    Never marks produce 'SPOILED_REJECTED' from clock elapsed time alone.
    """
    now = now_dt or datetime.now(timezone.utc)
    inputs_used: List[str] = [f"Crop metadata ({metadata['commodity']} · {metadata['source_reference']})"]
    missing_inputs: List[str] = []

    # Elapsed hours since harvest
    harvest_iso = (harvest_record or {}).get("harvest_datetime") or listing.get("harvest_date")
    harvest_dt = _parse_iso_dt(harvest_iso)
    if harvest_dt:
        elapsed_hours = max(0.0, (now - harvest_dt).total_seconds() / 3600.0)
        # Preserve listing hours_since_harvest floor when harvest_date had no timestamp
        if len(str(harvest_iso)) <= 10 and listing.get("hours_since_harvest"):
            elapsed_hours = max(elapsed_hours, float(listing["hours_since_harvest"]))
        inputs_used.append(f"Harvest timestamp ({harvest_dt.strftime('%Y-%m-%d %H:%M UTC')})")
    else:
        elapsed_hours = float(listing.get("hours_since_harvest") or 4.0)
        missing_inputs.append("Exact harvest timestamp (used hours_since_harvest estimate)")

    # Determine cold vs ambient storage baseline
    storage_type = (storage_condition or {}).get("storage_type") or listing.get("storage_note") or ""
    is_cold_storage = any(
        k in storage_type.lower()
        for k in ("cold", "chiller", "refrigerat", "hydro", "reefer")
    )
    if is_cold_storage:
        base_min = float(metadata["cold_min_hours"])
        base_max = float(metadata["cold_max_hours"])
        inputs_used.append(f"Cold-chain storage ({storage_type})")
    else:
        base_min = float(metadata["ambient_min_hours"])
        base_max = float(metadata["ambient_max_hours"])
        if storage_type:
            inputs_used.append(f"Ambient/ventilated storage ({storage_type})")
        else:
            missing_inputs.append("Storage conditions & packaging details")

    # Temperature & humidity modifier
    temp_c = (storage_condition or {}).get("temperature_c")
    humidity_pct = (storage_condition or {}).get("humidity_pct")
    rate_multiplier = 1.0

    if temp_c is not None:
        t = float(temp_c)
        opt_max = float(metadata["recommended_temp_max_c"])
        opt_min = float(metadata["recommended_temp_min_c"])
        inputs_used.append(f"Measured temperature ({t:.1f}°C vs optimal {opt_min:.0f}–{opt_max:.0f}°C)")
        if t > opt_max:
            # Biological respiration accelerates significantly above optimal max temperature
            excess = t - opt_max
            rate_multiplier *= min(2.4, 1.0 + (excess * 0.055))
        elif t < opt_min and metadata["commodity"].lower() in ("tomato", "banana", "mango", "okra", "brinjal"):
            # Chilling injury stress
            rate_multiplier *= 1.18
    else:
        missing_inputs.append("Measured storage temperature (°C)")

    if humidity_pct is not None:
        rh = float(humidity_pct)
        inputs_used.append(f"Measured humidity ({rh:.0f}% RH)")
        if rh < float(metadata["recommended_humidity_min_pct"]) - 12:
            rate_multiplier *= 1.15
        elif rh > float(metadata["recommended_humidity_max_pct"]) + 5 and metadata["perishability_tier"] == "DURABLE":
            rate_multiplier *= 1.25
    else:
        missing_inputs.append("Measured humidity (% RH)")

    # Visual AI & Human inspection quality modifiers
    deteriorating_faster = False
    confirmed_spoilage = False
    quality_factor = 1.0

    if latest_human_qc:
        inputs_used.append(
            f"Human hub inspection (Grade {latest_human_qc['assigned_grade']}, spoilage {latest_human_qc['spoilage_pct']}%, freshness {latest_human_qc['freshness']})"
        )
        sp = float(latest_human_qc.get("spoilage_pct") or 0.0)
        dmg = float(latest_human_qc.get("visible_damage_pct") or 0.0)
        if latest_human_qc.get("assigned_grade") == "REJECTED" or sp >= 15.0:
            confirmed_spoilage = True
            quality_factor *= 0.2
            deteriorating_faster = True
        elif latest_human_qc.get("freshness", "").lower() == "low" or dmg >= 10.0 or sp >= 4.0:
            quality_factor *= 0.55
            deteriorating_faster = True
        elif latest_human_qc.get("assigned_grade") == "C":
            quality_factor *= 0.65
        elif latest_human_qc.get("assigned_grade") == "B":
            quality_factor *= 0.85
    elif latest_ai_defect:
        inputs_used.append(
            f"Crop Vision screening ({latest_ai_defect['visible_condition']}, est. damage {latest_ai_defect['estimated_damage_pct']}%)"
        )
        ai_dmg = float(latest_ai_defect.get("estimated_damage_pct") or 0.0)
        cond_low = str(latest_ai_defect.get("visible_condition") or "").lower()
        if "mould" in cond_low or "rot" in cond_low or ai_dmg >= 18.0:
            quality_factor *= 0.50
            deteriorating_faster = True
        elif "wilting" in cond_low or "bruis" in cond_low or ai_dmg >= 8.0:
            quality_factor *= 0.72
            if elapsed_hours < base_min * 0.35:
                deteriorating_faster = True
    else:
        missing_inputs.append("Visual AI or human physical inspection")

    # Climacteric ripening factor (Banana/Tomato/Mango)
    maturity = (harvest_record or {}).get("maturity_stage") or "Market Mature"
    if "ripe" in maturity.lower() and metadata["commodity"].lower() in ("banana", "tomato", "mango"):
        quality_factor *= 0.75
        inputs_used.append(f"Maturity stage ({maturity})")

    effective_min = (base_min * quality_factor) / rate_multiplier
    effective_max = (base_max * quality_factor) / rate_multiplier

    rem_min = max(0.0, effective_min - elapsed_hours)
    rem_max = max(rem_min + 2.0, effective_max - elapsed_hours)

    # Widen uncertainty range when temperature/storage/inspection inputs are missing
    uncertainty_penalty = len(missing_inputs)
    if uncertainty_penalty >= 3:
        confidence_level = "LOW"
        rem_min = max(0.0, rem_min * 0.75)
        rem_max = rem_max * 1.30
    elif uncertainty_penalty >= 1:
        confidence_level = "MEDIUM"
        rem_min = max(0.0, rem_min * 0.88)
        rem_max = rem_max * 1.15
    else:
        confidence_level = "HIGH"

    rem_min = round(rem_min, 1)
    rem_max = round(rem_max, 1)

    # Honest status classification (never declares SPOILED_REJECTED on clock time alone)
    if confirmed_spoilage:
        freshness_status = "SPOILED_REJECTED"
        spoilage_risk = "CRITICAL"
        rec_action = "Halted by inspection: divert from fresh sale to compost/biogas/salvage immediately."
    elif deteriorating_faster or (rem_min <= 10.0 and metadata["perishability_tier"] in ("ULTRA_PERISHABLE", "PERISHABLE")):
        freshness_status = "HIGH_SPOILAGE_RISK"
        spoilage_risk = "HIGH"
        rec_action = "Urgent: prioritize immediate local buyer pickup or cold-room staging now."
    elif rem_min <= 24.0 or (rem_min / max(base_max, 1.0)) <= 0.25:
        freshness_status = "USE_OR_DISPATCH_SOON"
        spoilage_risk = "ELEVATED"
        rec_action = "Dispatch within today's window; prefer nearby buyers or processors."
    elif (rem_min / max(base_max, 1.0)) <= 0.55:
        freshness_status = "FRESHNESS_DECLINING"
        spoilage_risk = "MODERATE"
        rec_action = "Schedule hub collection or buyer confirmation promptly."
    elif elapsed_hours <= base_min * 0.25 and not deteriorating_faster:
        freshness_status = "FRESH"
        spoilage_risk = "LOW"
        rec_action = "Peak post-harvest freshness; connect with best net-return buyers."
    else:
        freshness_status = "GOOD"
        spoilage_risk = "LOW"
        rec_action = "Good market condition; proceed with scheduled collection or buyer matching."

    window_text = _format_window_text(rem_min, rem_max)
    explanation = (
        f"Calculated from {metadata['commodity']} reference storage window ({int(base_min)}–{int(base_max)}h under "
        f"{'cold' if is_cold_storage else 'ambient'} storage) minus {elapsed_hours:.1f}h elapsed since harvest. "
    )
    if missing_inputs:
        explanation += (
            f"Estimate carries {confidence_level.lower()} certainty with a wider range because "
            f"{', '.join(missing_inputs)} not recorded — never a guaranteed expiry date."
        )
    else:
        explanation += "All primary storage and inspection inputs recorded; estimate remains advisory, not a guaranteed expiry."

    return {
        "listing_id": int(listing["id"]),
        "stage_key": stage_key or listing.get("current_stage") or "PRODUCE_LISTED",
        "remaining_min_hours": rem_min,
        "remaining_max_hours": rem_max,
        "estimated_usable_window_text": window_text,
        "freshness_status": freshness_status,
        "spoilage_risk": spoilage_risk,
        "confidence_level": confidence_level,
        "deteriorating_faster": deteriorating_faster,
        "recommended_action": rec_action,
        "inputs_used": inputs_used,
        "missing_inputs": missing_inputs,
        "explanation": explanation,
        "assessed_at": now.isoformat(),
    }


def _format_window_text(min_h: float, max_h: float) -> str:
    if max_h >= 72.0:
        min_d = max(0.5, round(min_h / 24.0, 1))
        max_d = round(max_h / 24.0, 1)
        return f"~{min_d}–{max_d} days ({int(round(min_h))}–{int(round(max_h))} hrs)"
    return f"~{int(round(min_h))}–{int(round(max_h))} hours"


def evaluate_freshness_alerts(
    listing: Dict[str, Any],
    assessment: Dict[str, Any],
    metadata: Dict[str, Any],
    storage_condition: Optional[Dict[str, Any]] = None,
    latest_human_qc: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """Build timestamped spoilage & handling alerts from real consignment state."""
    alerts: List[Dict[str, Any]] = []
    tracking_id = listing.get("tracking_id") or f"BS-TRK-{int(listing['id']):04d}"
    commodity = metadata["commodity"]
    status = assessment["freshness_status"]
    rem_min = float(assessment["remaining_min_hours"])
    stage = listing.get("current_stage") or "PRODUCE_LISTED"
    snapshot = {
        "commodity": commodity,
        "freshness_status": status,
        "remaining_min_hours": rem_min,
        "remaining_max_hours": assessment["remaining_max_hours"],
        "confidence_level": assessment["confidence_level"],
        "stage": stage,
        "temperature_c": (storage_condition or {}).get("temperature_c"),
        "humidity_pct": (storage_condition or {}).get("humidity_pct"),
    }

    if status in ("HIGH_SPOILAGE_RISK", "SPOILED_REJECTED"):
        alerts.append(
            {
                "listing_id": int(listing["id"]),
                "tracking_id": tracking_id,
                "commodity": commodity,
                "alert_type": "HIGH_SPOILAGE_RISK",
                "severity": "CRITICAL",
                "freshness_status": status,
                "reason": (
                    f"{commodity} estimated remaining window is {assessment['estimated_usable_window_text']} "
                    f"with {assessment['spoilage_risk'].lower()} spoilage risk."
                ),
                "recommended_action": assessment["recommended_action"],
                "data_snapshot": snapshot,
            }
        )
    elif status in ("USE_OR_DISPATCH_SOON", "FRESHNESS_DECLINING"):
        alerts.append(
            {
                "listing_id": int(listing["id"]),
                "tracking_id": tracking_id,
                "commodity": commodity,
                "alert_type": "SHORT_REMAINING_WINDOW",
                "severity": "HIGH" if rem_min <= 20.0 else "MODERATE",
                "freshness_status": status,
                "reason": (
                    "Recorded time since harvest and available storage information indicate "
                    "increased deterioration risk."
                ),
                "recommended_action": "Prioritise collection and match with nearby buyers.",
                "data_snapshot": snapshot,
            }
        )

    if stage == "PRODUCE_LISTED" and float(listing.get("hours_since_harvest") or 0) >= 6.0 and metadata["perishability_tier"] == "ULTRA_PERISHABLE":
        alerts.append(
            {
                "listing_id": int(listing["id"]),
                "tracking_id": tracking_id,
                "commodity": commodity,
                "alert_type": "COLLECTION_OVERDUE",
                "severity": "HIGH",
                "freshness_status": status,
                "reason": f"Ultra-perishable {commodity} still awaiting hub collection ({listing.get('hours_since_harvest')}h post-harvest).",
                "recommended_action": "Book nearest cold-storage BeleSiri Hub slot immediately.",
                "data_snapshot": snapshot,
            }
        )

    if storage_condition and storage_condition.get("temperature_c") is not None:
        temp = float(storage_condition["temperature_c"])
        opt_max = float(metadata["recommended_temp_max_c"])
        if temp > opt_max + 3.0:
            alerts.append(
                {
                    "listing_id": int(listing["id"]),
                    "tracking_id": tracking_id,
                    "commodity": commodity,
                    "alert_type": "TEMPERATURE_EXCEEDED",
                    "severity": "HIGH",
                    "freshness_status": status,
                    "reason": f"Recorded storage temperature ({temp:.1f}°C) exceeds recommended upper limit ({opt_max:.1f}°C) for {commodity}.",
                    "recommended_action": "Move lot to chilled bay or expedite buyer dispatch.",
                    "data_snapshot": snapshot,
                }
            )

    if latest_human_qc and float(latest_human_qc.get("spoilage_pct") or 0) >= 4.0:
        alerts.append(
            {
                "listing_id": int(listing["id"]),
                "tracking_id": tracking_id,
                "commodity": commodity,
                "alert_type": "INSPECTION_DETERIORATION",
                "severity": "HIGH" if float(latest_human_qc["spoilage_pct"]) < 10.0 else "CRITICAL",
                "freshness_status": status,
                "reason": f"Hub inspection recorded {latest_human_qc['spoilage_pct']}% spoilage and Grade {latest_human_qc['assigned_grade']}.",
                "recommended_action": "Route to fast-turnaround processing buyers or discounted retail.",
                "data_snapshot": snapshot,
            }
        )

    return alerts
