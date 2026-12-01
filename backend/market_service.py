"""AGMARKNET / Open Government Data (data.gov.in) market price service with CSV import & safe caching."""

import csv
import io
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

COMMODITY_ALIASES: Dict[str, str] = {
    "chrysanthemum": "Chrysanthemum",
    "sevanthige": "Chrysanthemum",
    "tomato": "Tomato",
    "tomatoes": "Tomato",
    "country tomatoes": "Tomato",
    "onion": "Onion",
    "onions": "Onion",
    "red onions": "Onion",
    "potato": "Potato",
    "potatoes": "Potato",
    "marigold": "Marigold",
    "jasmine": "Jasmine",
}


def normalize_commodity(name: str) -> str:
    clean = name.strip().lower()
    for key, canonical in COMMODITY_ALIASES.items():
        if key in clean:
            return canonical
    return name.strip().title()


def normalize_price_to_per_kg(raw_price: float, unit_hint: str = "quintal") -> float:
    """Convert mandi price (typically Rs/Quintal = 100 kg) to Rs/kg."""
    hint = unit_hint.lower()
    if "kg" in hint:
        return round(raw_price, 2)
    # Standard AGMARKNET quotes are Rs per Quintal (100 kg)
    if raw_price > 120:
        return round(raw_price / 100.0, 2)
    return round(raw_price, 2)


def fetch_agmarknet_records(
    commodity: str | None = None,
    state: str = "Karnataka",
    limit: int = 25,
) -> Tuple[List[Dict[str, Any]], str]:
    """
    Retrieve live market records from data.gov.in AGMARKNET API if DATA_GOV_API_KEY is set.
    Never fabricates live data; returns empty list + status reason if key is absent or API errors.
    """
    api_key = os.getenv("DATA_GOV_API_KEY", "").strip()
    resource_id = os.getenv("AGMARKNET_RESOURCE_ID", "9ef84268-d588-465a-a308-a864a43d0070").strip()

    if not api_key:
        return [], "DATA_GOV_API_KEY not configured; serving cached/demonstration market records."

    params: Dict[str, str] = {
        "api-key": api_key,
        "format": "json",
        "limit": str(limit),
        "filters[state]": state,
    }
    if commodity:
        params["filters[commodity]"] = normalize_commodity(commodity)

    url = f"https://api.data.gov.in/resource/{resource_id}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "BeleSiri/1.0"})

    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        return [], f"External AGMARKNET API unavailable ({exc}); using cached records."

    records = payload.get("records", [])
    now_iso = datetime.now(timezone.utc).isoformat()
    normalized: List[Dict[str, Any]] = []

    for rec in records:
        try:
            min_p = normalize_price_to_per_kg(float(rec.get("min_price", 0) or 0))
            max_p = normalize_price_to_per_kg(float(rec.get("max_price", 0) or 0))
            modal_p = normalize_price_to_per_kg(float(rec.get("modal_price", 0) or 0))
        except (TypeError, ValueError):
            continue

        if modal_p <= 0:
            continue

        normalized.append(
            {
                "commodity": normalize_commodity(str(rec.get("commodity", "Produce"))),
                "market_name": str(rec.get("market", "APMC Market")),
                "district": str(rec.get("district", state)),
                "state": str(rec.get("state", state)),
                "min_price_per_kg": min_p,
                "max_price_per_kg": max_p,
                "modal_price_per_kg": modal_p,
                "prev_modal_price_per_kg": modal_p,
                "price_date": str(rec.get("arrival_date", now_iso[:10])),
                "arrivals_tons": 0.0,
                "avg_arrivals_tons": 0.0,
                "demand_index": 0.6,
                "source": "AGMARKNET (data.gov.in)",
                "source_type": "verified_agmarknet",
                "last_updated": now_iso,
            }
        )

    if not normalized:
        return [], "AGMARKNET returned 0 matching Karnataka rows; cached records retained."
    return normalized, f"Synced {len(normalized)} verified AGMARKNET records."


def parse_market_csv(csv_text: str) -> List[Dict[str, Any]]:
    """
    Parse an uploaded AGMARKNET-style CSV into normalized market_prices rows.
    Expected columns (case-insensitive): commodity, market, district, state,
    min_price, max_price, modal_price, price_date, unit (optional: kg or quintal).
    """
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    now_iso = datetime.now(timezone.utc).isoformat()
    rows: List[Dict[str, Any]] = []

    for raw in reader:
        norm = {k.strip().lower(): (v or "").strip() for k, v in raw.items() if k}
        commodity = norm.get("commodity") or norm.get("crop")
        market = norm.get("market") or norm.get("market_name")
        if not commodity or not market:
            continue

        unit_hint = norm.get("unit", "quintal")
        try:
            min_p = normalize_price_to_per_kg(float(norm.get("min_price") or 0), unit_hint)
            max_p = normalize_price_to_per_kg(float(norm.get("max_price") or 0), unit_hint)
            modal_p = normalize_price_to_per_kg(float(norm.get("modal_price") or 0), unit_hint)
        except ValueError:
            continue

        if modal_p <= 0:
            continue

        prev_p = float(norm.get("prev_modal_price") or 0)
        prev_p = normalize_price_to_per_kg(prev_p, unit_hint) if prev_p > 0 else modal_p

        rows.append(
            {
                "commodity": normalize_commodity(commodity),
                "market_name": market,
                "district": norm.get("district") or market,
                "state": norm.get("state") or "Karnataka",
                "min_price_per_kg": min_p or modal_p,
                "max_price_per_kg": max_p or modal_p,
                "modal_price_per_kg": modal_p,
                "prev_modal_price_per_kg": prev_p,
                "price_date": norm.get("price_date") or norm.get("arrival_date") or now_iso[:10],
                "arrivals_tons": float(norm.get("arrivals_tons") or 0),
                "avg_arrivals_tons": float(norm.get("avg_arrivals_tons") or 0),
                "demand_index": float(norm.get("demand_index") or 0.5),
                "source": "CSV Import (User Supplied)",
                "source_type": "csv_import",
                "last_updated": now_iso,
            }
        )
    return rows
