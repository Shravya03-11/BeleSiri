"""SQLite database schema, broad commodity catalogue, historical price storage, and Market Watch persistence."""

import json
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from market_service import normalize_commodity
from market_watch import DEFAULT_THRESHOLDS, evaluate_market_watch_alerts

DEFAULT_DB = Path(__file__).resolve().parent / "belesiri.db"
DB_PATH = Path(os.getenv("BELESIRI_DB_PATH", str(DEFAULT_DB)))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

ORIGIN_HUBS: Dict[str, Dict[str, Any]] = {
    "Chikkaballapur": {"lat": 13.4355, "lng": 77.7315, "district": "Chikkaballapur"},
    "Devanahalli": {"lat": 13.2466, "lng": 77.7116, "district": "Bengaluru Rural"},
    "Doddaballapur": {"lat": 13.2927, "lng": 77.5432, "district": "Bengaluru Rural"},
    "Bengaluru": {"lat": 12.9716, "lng": 77.5946, "district": "Bengaluru"},
    "Yelahanka": {"lat": 13.1007, "lng": 77.5963, "district": "Bengaluru"},
    "Kolar": {"lat": 13.1362, "lng": 78.1291, "district": "Kolar"},
    "Mandya": {"lat": 12.5218, "lng": 76.8951, "district": "Mandya"},
    "Madanapalle": {"lat": 13.5503, "lng": 78.5029, "district": "Annamayya"},
    "Hosur": {"lat": 12.7409, "lng": 77.8253, "district": "Krishnagiri"},
    "Tumakuru": {"lat": 13.3379, "lng": 77.1173, "district": "Tumakuru"},
    "Ramanagara": {"lat": 12.7150, "lng": 77.2813, "district": "Ramanagara"},
    "Mysuru": {"lat": 12.2958, "lng": 76.6394, "district": "Mysuru"},
}

NOW_DT = datetime.now(timezone.utc)
NOW_ISO = NOW_DT.isoformat()
TODAY_DATE = NOW_ISO[:10]

# Broad multi-category agricultural commodity catalogue (expandable via POST /api/commodities)
SEED_COMMODITIES = [
    # Vegetables
    ("Tomato", "ಟೊಮೆಟೊ", "Vegetables", "₹/kg"),
    ("Spinach", "ಪಾಲಕ್ ಸೊಪ್ಪು", "Vegetables", "₹/kg"),
    ("Onion", "ಈರುಳ್ಳಿ", "Vegetables", "₹/kg"),
    ("Potato", "ಆಲೂಗಡ್ಡೆ", "Vegetables", "₹/kg"),
    ("Brinjal", "ಬದನೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Cabbage", "ಎಲೆಕೋಸು", "Vegetables", "₹/kg"),
    ("Cauliflower", "ಹೂಕೋಸು", "Vegetables", "₹/kg"),
    ("Carrot", "ಕ್ಯಾರೆಟ್", "Vegetables", "₹/kg"),
    ("Beans", "ಹುರುಳಿಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Green Chilli", "ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Capsicum", "ದೊಡ್ಡ ಮೆಣಸಿನಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Cucumber", "ಸೌತೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Okra", "ಬೆಂಡೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Drumstick", "ನುಗ್ಗೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Radish", "ಮೂಲಂಗಿ", "Vegetables", "₹/kg"),
    ("Beetroot", "ಬೀಟ್ರೂಟ್", "Vegetables", "₹/kg"),
    ("Bitter Gourd", "ಹಾಗಲಕಾಯಿ", "Vegetables", "₹/kg"),
    # Fruits
    ("Banana", "ಬಾಳೆಹಣ್ಣು", "Fruits", "₹/kg"),
    ("Mango", "ಮಾವಿನಹಣ್ಣು", "Fruits", "₹/kg"),
    ("Grapes", "ದ್ರಾಕ್ಷಿ", "Fruits", "₹/kg"),
    ("Pomegranate", "ದಾಳಿಂಬೆ", "Fruits", "₹/kg"),
    ("Papaya", "ಪಪ್ಪಾಯಿ", "Fruits", "₹/kg"),
    ("Watermelon", "ಕಲ್ಲಂಗಡಿ", "Fruits", "₹/kg"),
    ("Orange", "ಕಿತ್ತಳೆ", "Fruits", "₹/kg"),
    ("Apple", "ಸೇಬು", "Fruits", "₹/kg"),
    ("Guava", "ಸೀಬೆಹಣ್ಣು", "Fruits", "₹/kg"),
    # Flowers
    ("Chrysanthemum", "ಸೇವಂತಿಗೆ", "Flowers", "₹/kg"),
    ("Marigold", "ಚೆಂಡು ಹೂವು", "Flowers", "₹/kg"),
    ("Jasmine", "ಮಲ್ಲಿಗೆ", "Flowers", "₹/kg"),
    ("Rose", "ಗುಲಾಬಿ", "Flowers", "₹/kg"),
    ("Tuberose", "ಸುಗಂಧರಾಜ", "Flowers", "₹/kg"),
    # Grains & Cereals
    ("Rice", "ಭತ್ತ / ಅಕ್ಕಿ", "Grains & Cereals", "₹/kg"),
    ("Wheat", "ಗೋಧಿ", "Grains & Cereals", "₹/kg"),
    ("Maize", "ಮೆಕ್ಕೆಜೋಳ", "Grains & Cereals", "₹/kg"),
    ("Ragi", "ರಾಗಿ", "Grains & Cereals", "₹/kg"),
    ("Jowar", "ಜೋಳ", "Grains & Cereals", "₹/kg"),
    # Pulses & Spices
    ("Toor Dal", "ತೊಗರಿ ಬೇಳೆ", "Pulses & Spices", "₹/kg"),
    ("Green Gram", "ಹೆಸರು ಕಾಳು", "Pulses & Spices", "₹/kg"),
    ("Turmeric", "ಅರಿಶಿನ", "Pulses & Spices", "₹/kg"),
    ("Black Pepper", "ಕಾಳುಮೆಣಸು", "Pulses & Spices", "₹/kg"),
    ("Groundnut", "ಶೇಂಗಾ", "Pulses & Spices", "₹/kg"),
]


def _generate_demo_history() -> List[tuple]:
    """
    Generate realistic dated historical demonstration price observations (explicitly labeled
    'Demonstration Historical Dataset (Simulated)') across prominent Karnataka markets.
    Notice: some catalogue crops (e.g. Beetroot, Tuberose, Jowar, Black Pepper) are intentionally
    left without historical records to demonstrate honest missing-data handling.
    """
    trajectories = [
        # Tomato — Chikkaballapur APMC (sharp price crash over 14 days + arrival surge)
        ("Tomato", "Chikkaballapur APMC", "Chikkaballapur", [20.0, 19.0, 17.5, 16.0, 15.0, 13.5, 12.0, 11.0, 10.0, 9.0, 8.0, 7.2, 6.2, 4.5], [75, 78, 82, 85, 90, 95, 105, 112, 120, 130, 138, 148, 160, 185]),
        # Tomato — Bengaluru APMC (healthier spread)
        ("Tomato", "Bengaluru APMC", "Bengaluru", [22.0, 21.5, 20.0, 19.5, 18.5, 18.0, 17.0, 16.5, 16.0, 15.5, 15.0, 14.5, 14.0, 13.5], [115, 118, 120, 122, 125, 124, 128, 130, 132, 134, 135, 136, 138, 140]),
        # Tomato — Doddaballapur APMC (moderate decline)
        ("Tomato", "Doddaballapur APMC", "Bengaluru Rural", [19.0, 18.0, 17.0, 16.0, 15.5, 14.5, 13.5, 13.0, 12.0, 11.2, 10.5, 9.5, 8.8, 7.8], [62, 64, 65, 68, 70, 74, 76, 80, 82, 85, 88, 92, 96, 102]),
        # Spinach — Bengaluru APMC (prominent rising/healthy leafy crop example)
        ("Spinach", "Bengaluru APMC", "Bengaluru", [14.0, 14.5, 15.0, 15.0, 15.5, 16.0, 16.5, 17.0, 17.5, 18.0, 18.5, 19.0, 19.5, 20.5], [22, 21, 22, 20, 21, 19, 19, 18, 18, 17, 17, 16, 16, 15]),
        ("Spinach", "Chikkaballapur APMC", "Chikkaballapur", [12.0, 12.0, 12.5, 13.0, 13.0, 13.5, 14.0, 14.0, 14.5, 14.5, 15.0, 15.5, 16.0, 16.5], [11, 12, 11, 11, 10, 10, 11, 10, 10, 9, 9, 9, 8, 8]),
        # Chrysanthemum — Chikkaballapur APMC (signature crash to ₹1/kg)
        ("Chrysanthemum", "Chikkaballapur APMC", "Chikkaballapur", [15.0, 14.5, 14.0, 13.5, 12.0, 11.0, 9.5, 8.0, 6.5, 5.0, 3.8, 2.5, 1.8, 1.0], [14, 15, 15, 16, 18, 20, 22, 25, 28, 31, 35, 38, 40, 42.75]),
        ("Chrysanthemum", "KR Market Bengaluru", "Bengaluru", [18.0, 17.5, 17.0, 17.0, 16.5, 16.0, 15.5, 15.5, 15.0, 14.5, 14.0, 13.8, 13.5, 13.0], [28, 29, 30, 30, 31, 31, 32, 33, 34, 34, 35, 36, 37, 38]),
        ("Chrysanthemum", "Devanahalli Market", "Bengaluru Rural", [14.0, 13.5, 13.0, 12.8, 12.2, 11.8, 11.2, 10.8, 10.4, 10.0, 9.5, 9.2, 8.8, 8.5], [12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18]),
        # Onion — Bengaluru & Chikkaballapur
        ("Onion", "Bengaluru APMC", "Bengaluru", [21.0, 20.5, 20.0, 19.5, 19.0, 19.0, 18.5, 18.5, 18.0, 18.0, 17.8, 17.5, 17.5, 17.5], [220, 222, 225, 228, 230, 232, 235, 238, 240, 244, 248, 252, 256, 260]),
        ("Onion", "Chikkaballapur APMC", "Chikkaballapur", [19.0, 18.5, 18.0, 18.0, 17.5, 17.0, 16.8, 16.5, 16.2, 16.0, 15.8, 15.5, 15.2, 15.0], [45, 46, 48, 48, 50, 52, 54, 55, 57, 58, 60, 62, 63, 65]),
        # Potato — Chikkaballapur & Bengaluru
        ("Potato", "Chikkaballapur APMC", "Chikkaballapur", [16.5, 16.5, 16.0, 16.0, 15.5, 15.5, 15.2, 15.0, 14.8, 14.5, 14.5, 14.2, 14.0, 14.0], [65, 66, 68, 70, 72, 73, 75, 77, 78, 80, 82, 84, 86, 88]),
        ("Potato", "Bengaluru APMC", "Bengaluru", [19.5, 19.5, 19.0, 19.0, 18.8, 18.8, 18.5, 18.5, 18.2, 18.2, 18.0, 18.0, 18.0, 18.0], [165, 168, 170, 172, 174, 176, 178, 180, 182, 184, 185, 187, 188, 190]),
        # Marigold & Jasmine & Rose
        ("Marigold", "Bengaluru Rural Hub", "Bengaluru Rural", [16.0, 15.5, 15.0, 14.5, 14.0, 13.5, 13.0, 12.5, 12.0, 11.8, 11.4, 11.0, 10.8, 10.5], [14, 15, 15, 16, 17, 17, 18, 19, 20, 21, 22, 23, 23, 24]),
        ("Jasmine", "Chikkaballapur Flower Market", "Chikkaballapur", [78.0, 76.0, 74.0, 72.0, 68.0, 65.0, 62.0, 58.0, 55.0, 52.0, 49.0, 47.0, 45.0, 44.0], [6.0, 6.2, 6.5, 6.8, 7.2, 7.5, 8.0, 8.5, 9.0, 9.5, 10.0, 10.4, 10.8, 11.0]),
        ("Rose", "KR Market Bengaluru", "Bengaluru", [48.0, 49.0, 50.0, 52.0, 54.0, 55.0, 56.0, 58.0, 60.0, 62.0, 64.0, 65.0, 67.0, 68.0], [10, 10, 10, 9.5, 9.5, 9.0, 9.0, 8.8, 8.5, 8.5, 8.2, 8.0, 7.8, 7.5]),
        # Cabbage, Carrot, Green Chilli
        ("Cabbage", "Doddaballapur APMC", "Bengaluru Rural", [11.0, 10.5, 10.2, 10.0, 9.5, 9.2, 8.8, 8.5, 8.0, 7.8, 7.5, 7.2, 7.0, 6.8], [32, 34, 35, 36, 38, 40, 42, 43, 45, 46, 48, 50, 52, 54]),
        ("Carrot", "Bengaluru APMC", "Bengaluru", [24.0, 24.5, 25.0, 25.5, 26.0, 26.5, 27.0, 27.5, 28.0, 28.5, 29.0, 29.5, 30.0, 31.0], [40, 39, 39, 38, 38, 37, 37, 36, 36, 35, 35, 34, 34, 33]),
        ("Green Chilli", "Kolar APMC", "Kolar", [36.0, 35.0, 34.0, 33.0, 32.0, 30.0, 29.0, 28.0, 27.5, 27.0, 26.5, 26.0, 25.5, 25.0], [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33]),
        # Fruits & Grains
        ("Banana", "Mandya APMC", "Mandya", [22.0, 22.5, 22.5, 23.0, 23.0, 23.5, 24.0, 24.0, 24.5, 25.0, 25.0, 25.5, 26.0, 26.5], [50, 50, 49, 49, 48, 48, 47, 47, 46, 46, 45, 45, 44, 44]),
        ("Mango", "Bengaluru APMC", "Bengaluru", [52.0, 53.0, 54.0, 54.5, 55.0, 56.0, 57.0, 58.0, 58.5, 59.0, 60.0, 61.0, 62.0, 63.0], [42, 41, 41, 40, 40, 39, 39, 38, 38, 37, 37, 36, 36, 35]),
        ("Grapes", "Chikkaballapur APMC", "Chikkaballapur", [68.0, 66.0, 65.0, 64.0, 62.0, 60.0, 58.0, 56.0, 55.0, 53.0, 51.0, 49.0, 47.0, 45.0], [28, 29, 30, 31, 32, 34, 35, 36, 38, 40, 41, 43, 44, 46]),
        ("Ragi", "Bengaluru APMC", "Bengaluru", [32.0, 32.0, 32.2, 32.5, 32.5, 32.8, 33.0, 33.0, 33.2, 33.5, 33.5, 33.8, 34.0, 34.0], [80, 80, 81, 80, 79, 80, 79, 78, 78, 77, 77, 76, 76, 75]),
    ]

    rows: List[tuple] = []
    for comm, market, district, prices, arrivals in trajectories:
        n = len(prices)
        for idx, modal in enumerate(prices):
            day_dt = NOW_DT - timedelta(days=(n - 1 - idx))
            p_date = day_dt.strftime("%Y-%m-%d")
            min_p = round(max(0.5, modal * 0.82), 2)
            max_p = round(modal * 1.18, 2)
            rows.append(
                (
                    comm,
                    market,
                    district,
                    "Karnataka",
                    p_date,
                    min_p,
                    max_p,
                    round(modal, 2),
                    float(arrivals[idx]),
                    "₹/kg",
                    "Demonstration Historical Dataset (Simulated)",
                    "simulated_demo",
                    0,
                    NOW_ISO,
                )
            )
    return rows


SEED_BUYERS = [
    ("Chikkaballapur Local Mandi", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "chrysanthemum", json.dumps(["A", "B", "C"]), 1.0, 1, 5000.0, 1.0, 0.50, 0.02, 0.30, "+91 8156 200101", 1),
    ("Devanahalli Temple & Garland Collective", "Garland Manufacturer", "Devanahalli", "Bengaluru Rural", 13.2466, 77.7116, "chrysanthemum", json.dumps(["A", "B"]), 14.0, 0, 600.0, 4.0, 0.50, 0.02, 0.35, "+91 80 2768 1042", 1),
    ("KR Market Wholesale Florists", "Wholesale Florist", "Bengaluru", "Bengaluru", 12.9634, 77.5758, "chrysanthemum", json.dumps(["A", "B"]), 16.0, 0, 350.0, 6.0, 0.80, 0.03, 0.40, "+91 80 2670 4411", 1),
    ("Yelahanka Event Decorators Hub", "Event Decorator", "Yelahanka", "Bengaluru", 13.1007, 77.5963, "chrysanthemum", json.dumps(["A"]), 15.5, 0, 250.0, 8.0, 0.80, 0.02, 0.40, "+91 80 2846 0912", 1),
    ("Hosur Agarbatti & Natural Dye Unit", "Flower Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "chrysanthemum", json.dumps(["A", "B", "C"]), 9.0, 1, 3000.0, 1.0, 0.30, 0.01, 0.15, "+91 4344 242190", 1),
    ("Tumakuru Flower Retailers Association", "Retail Florist", "Tumakuru", "Tumakuru", 13.3379, 77.1173, "chrysanthemum", json.dumps(["A", "B"]), 12.5, 0, 400.0, 5.0, 0.70, 0.02, 0.40, "+91 816 2278450", 1),
    ("Chikkaballapur Local Mandi (Tomato)", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "tomato", json.dumps(["A", "B", "C"]), 4.0, 1, 8000.0, 1.0, 0.40, 0.02, 0.25, "+91 8156 200105", 1),
    ("Doddaballapur Crate Wholesalers", "Wholesaler", "Doddaballapur", "Bengaluru Rural", 13.2927, 77.5432, "tomato", json.dumps(["A", "B"]), 9.5, 0, 1800.0, 6.0, 0.65, 0.02, 0.35, "+91 80 2762 4110", 1),
    ("Hosur Tomato Pulp & Puree Plant", "Food Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "tomato", json.dumps(["A", "B", "C"]), 10.0, 1, 6000.0, 2.0, 0.35, 0.01, 0.15, "+91 4344 276511", 1),
    ("Bengaluru Supermarket DC", "Retailer", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "tomato", json.dumps(["A", "B"]), 14.5, 0, 1200.0, 12.0, 0.90, 0.03, 0.40, "+91 80 4112 0987", 1),
    ("Bengaluru Leafy Greens Retail Co-op", "Retailer", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "spinach", json.dumps(["A", "B"]), 21.0, 0, 800.0, 4.0, 0.75, 0.02, 0.35, "+91 80 4112 0999", 1),
    ("Bengaluru Yeshwanthpur Onion Traders", "Wholesaler", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "onion", json.dumps(["A", "B", "C"]), 18.0, 0, 5000.0, 2.0, 0.60, 0.02, 0.10, "+91 80 2337 8890", 1),
    ("Devanahalli Bulk Cold-Store Buyers", "Bulk Purchaser", "Devanahalli", "Bengaluru Rural", 13.2466, 77.7116, "potato", json.dumps(["A", "B"]), 16.5, 0, 4000.0, 2.0, 0.50, 0.02, 0.10, "+91 80 2768 4400", 1),
    ("Bengaluru Festival Garland Collective", "Garland Manufacturer", "Bengaluru", "Bengaluru", 12.9634, 77.5758, "marigold", json.dumps(["A", "B"]), 15.0, 0, 1200.0, 4.0, 0.60, 0.02, 0.30, "+91 80 2670 9123", 1),
    ("Bengaluru Malleswaram Jasmine Guild", "Florist", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "jasmine", json.dumps(["A", "B"]), 68.0, 0, 400.0, 3.0, 1.20, 0.02, 0.40, "+91 80 2334 6521", 1),
]


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_def: str) -> None:
    existing = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in existing:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")


def init_db() -> None:
    """Create all BeleSiri tables, seed broad commodity catalogue & dated historical snapshots."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS commodities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                kannada_name TEXT DEFAULT '',
                category TEXT NOT NULL,
                default_unit TEXT NOT NULL DEFAULT '₹/kg',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS market_price_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Karnataka',
                price_date TEXT NOT NULL,
                min_price_per_kg REAL NOT NULL,
                max_price_per_kg REAL NOT NULL,
                modal_price_per_kg REAL NOT NULL,
                arrivals_tons REAL NOT NULL DEFAULT 0.0,
                unit_original TEXT NOT NULL DEFAULT '₹/kg',
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                is_delayed INTEGER NOT NULL DEFAULT 0,
                last_updated TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS market_prices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Karnataka',
                min_price_per_kg REAL NOT NULL,
                max_price_per_kg REAL NOT NULL,
                modal_price_per_kg REAL NOT NULL,
                prev_modal_price_per_kg REAL NOT NULL,
                price_date TEXT NOT NULL,
                arrivals_tons REAL NOT NULL DEFAULT 0.0,
                avg_arrivals_tons REAL NOT NULL DEFAULT 0.0,
                demand_index REAL NOT NULL DEFAULT 0.5,
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                last_updated TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS market_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                previous_price_per_kg REAL NOT NULL,
                latest_price_per_kg REAL NOT NULL,
                avg_7d_price_per_kg REAL NOT NULL,
                pct_change REAL NOT NULL,
                previous_date TEXT NOT NULL,
                latest_date TEXT NOT NULL,
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                downward_streak INTEGER NOT NULL DEFAULT 0,
                best_alternative_market TEXT DEFAULT '',
                best_alternative_price_per_kg REAL,
                matching_buyer_count INTEGER NOT NULL DEFAULT 0,
                summary_note TEXT NOT NULL,
                suggested_action TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                is_demo_threshold INTEGER NOT NULL DEFAULT 1,
                evaluated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS market_watch_preferences (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_key TEXT UNIQUE NOT NULL,
                followed_crops_json TEXT NOT NULL DEFAULT '[]',
                followed_markets_json TEXT NOT NULL DEFAULT '[]',
                watch_pct REAL NOT NULL DEFAULT 5.0,
                significant_pct REAL NOT NULL DEFAULT 10.0,
                critical_pct REAL NOT NULL DEFAULT 20.0,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS farmers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                district TEXT NOT NULL,
                village TEXT DEFAULT '',
                preferred_language TEXT NOT NULL DEFAULT 'kn',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS buyers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                buyer_type TEXT NOT NULL,
                hub_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                commodity TEXT NOT NULL,
                accepted_grades_json TEXT NOT NULL,
                offer_price_per_kg REAL NOT NULL,
                flat_grade_pricing INTEGER NOT NULL DEFAULT 0,
                available_capacity_kg REAL NOT NULL,
                min_residual_hours REAL NOT NULL DEFAULT 2.0,
                handling_cost_per_kg REAL NOT NULL DEFAULT 0.5,
                commission_pct REAL NOT NULL DEFAULT 0.02,
                spoilage_sensitivity REAL NOT NULL DEFAULT 0.30,
                phone_sim TEXT NOT NULL,
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS farmer_listings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_name TEXT NOT NULL,
                farmer_phone TEXT NOT NULL,
                crop_name TEXT NOT NULL,
                normalized_commodity TEXT DEFAULT '',
                quantity_kg REAL NOT NULL,
                grade TEXT NOT NULL,
                asking_rate_per_kg REAL NOT NULL,
                location_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                village_note TEXT DEFAULT '',
                harvest_date TEXT DEFAULT '',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                hours_since_harvest REAL NOT NULL,
                storage_note TEXT DEFAULT '',
                photo_data_url TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'AVAILABLE',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS buyer_requirements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                buyer_name TEXT NOT NULL,
                buyer_category TEXT NOT NULL,
                buyer_phone TEXT NOT NULL,
                location_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                crop_name TEXT NOT NULL,
                required_quantity_kg REAL NOT NULL,
                acceptable_grade TEXT NOT NULL,
                max_price_per_kg REAL NOT NULL,
                delivery_date TEXT NOT NULL,
                notes TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS offers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                buyer_name TEXT NOT NULL,
                buyer_phone TEXT NOT NULL,
                buyer_location TEXT NOT NULL,
                offered_price_per_kg REAL NOT NULL,
                quantity_kg REAL NOT NULL,
                pickup_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'PENDING',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                offer_id INTEGER,
                crop_name TEXT NOT NULL,
                farmer_name TEXT NOT NULL,
                buyer_name TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                agreed_price_per_kg REAL NOT NULL,
                total_amount_inr REAL NOT NULL,
                pickup_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'CONFIRMED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS transport_estimates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                origin_hub TEXT NOT NULL,
                destination_hub TEXT NOT NULL,
                distance_km REAL NOT NULL,
                travel_hours REAL NOT NULL,
                base_fee_inr REAL NOT NULL,
                per_km_rate_inr REAL NOT NULL,
                estimated_cost_inr REAL NOT NULL,
                source_type TEXT NOT NULL DEFAULT 'calculated_estimate'
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                target_role TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                notif_type TEXT NOT NULL DEFAULT 'info',
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS language_preferences (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_key TEXT UNIQUE NOT NULL,
                language_code TEXT NOT NULL,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS rescue_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                origin_hub TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                grade TEXT NOT NULL,
                hours_since_harvest REAL NOT NULL,
                recommended_buyer_id INTEGER,
                net_return_total REAL NOT NULL,
                avoided_loss_total REAL NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        # Seed broad commodity catalogue
        if conn.execute("SELECT COUNT(*) FROM commodities").fetchone()[0] == 0:
            conn.executemany(
                "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, ?, ?, ?)",
                SEED_COMMODITIES,
            )

        # Seed dated historical observations & latest summary rows
        if conn.execute("SELECT COUNT(*) FROM market_price_history").fetchone()[0] == 0:
            hist_rows = _generate_demo_history()
            conn.executemany(
                """
                INSERT INTO market_price_history (
                    commodity, market_name, district, state, price_date,
                    min_price_per_kg, max_price_per_kg, modal_price_per_kg,
                    arrivals_tons, unit_original, source, source_type, is_delayed, last_updated
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                hist_rows,
            )

            # Sync latest market_prices table directly from history
            pairs = conn.execute(
                "SELECT DISTINCT commodity, market_name FROM market_price_history"
            ).fetchall()
            for pair in pairs:
                rows = conn.execute(
                    "SELECT * FROM market_price_history WHERE commodity = ? AND market_name = ? ORDER BY price_date ASC, id ASC",
                    (pair["commodity"], pair["market_name"]),
                ).fetchall()
                latest = rows[-1]
                prev = rows[-2] if len(rows) >= 2 else latest
                avg_arr = sum(float(r["arrivals_tons"]) for r in rows) / len(rows)
                arr_ratio = float(latest["arrivals_tons"]) / avg_arr if avg_arr > 0 else 1.0
                demand_idx = max(0.18, min(0.85, round(0.85 - max(0.0, arr_ratio - 1.0) * 0.45, 2)))
                conn.execute(
                    """
                    INSERT INTO market_prices (
                        commodity, market_name, district, state,
                        min_price_per_kg, max_price_per_kg, modal_price_per_kg, prev_modal_price_per_kg,
                        price_date, arrivals_tons, avg_arrivals_tons, demand_index,
                        source, source_type, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        latest["commodity"], latest["market_name"], latest["district"], latest["state"],
                        latest["min_price_per_kg"], latest["max_price_per_kg"],
                        latest["modal_price_per_kg"], prev["modal_price_per_kg"],
                        latest["price_date"], latest["arrivals_tons"], round(avg_arr, 2), demand_idx,
                        latest["source"], latest["source_type"], latest["last_updated"],
                    ),
                )

        if conn.execute("SELECT COUNT(*) FROM farmers").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO farmers (name, phone, district, village, preferred_language) VALUES (?, ?, ?, ?, ?)",
                [
                    ("Ramesh Gowda", "+91 98451 22310", "Chikkaballapur", "Nandi Cross", "kn"),
                    ("Manjunath Reddy", "+91 97410 66204", "Bengaluru Rural", "Vijayapura Road, Devanahalli", "kn"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM buyers").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO buyers (
                    name, buyer_type, hub_name, district, lat, lng, commodity,
                    accepted_grades_json, offer_price_per_kg, flat_grade_pricing,
                    available_capacity_kg, min_residual_hours,
                    handling_cost_per_kg, commission_pct, spoilage_sensitivity, phone_sim, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_BUYERS,
            )

        if conn.execute("SELECT COUNT(*) FROM farmer_listings").fetchone()[0] == 0:
            seed_listings = [
                ("Ramesh Gowda", "+91 98451 22310", "Chrysanthemum (Sevanthige)", "Chrysanthemum", 500.0, "B", 11.0, "Chikkaballapur", "Chikkaballapur", "Nandi Cross Road", TODAY_DATE, 13.4355, 77.7315, 3.0, "Ventilated bamboo baskets under shade", "", 1, "AVAILABLE"),
                ("Manjunath Reddy", "+91 97410 66204", "Marigold", "Marigold", 350.0, "A", 14.0, "Devanahalli", "Bengaluru Rural", "Vijayapura Road", TODAY_DATE, 13.2466, 77.7116, 2.0, "Fresh morning cut in shade shed", "", 1, "AVAILABLE"),
                ("Lakshmi Narayana", "+91 99002 41875", "Tomato", "Tomato", 1200.0, "B", 6.5, "Doddaballapur", "Bengaluru Rural", "Tubagere Hobli", TODAY_DATE, 13.2927, 77.5432, 4.0, "Plastic crates ready for pickup", "", 1, "AVAILABLE"),
                ("Shantamma", "+91 96114 33890", "Spinach", "Spinach", 250.0, "A", 18.0, "Devanahalli", "Bengaluru Rural", "Avathi", TODAY_DATE, 13.2466, 77.7116, 1.5, "Moist gunny cloth bundles", "", 1, "AVAILABLE"),
                ("Savitha Devi", "+91 94482 19532", "Onion", "Onion", 1800.0, "A", 16.0, "Chikkaballapur", "Chikkaballapur", "Sidlaghatta Cross", TODAY_DATE, 13.4355, 77.7315, 10.0, "Dry gunny sacks in barn", "", 1, "AVAILABLE"),
                ("Anitha Kumari", "+91 97312 88904", "Jasmine", "Jasmine", 120.0, "A", 62.0, "Chikkaballapur", "Chikkaballapur", "Peresandra", TODAY_DATE, 13.4355, 77.7315, 1.5, "Moist banana-leaf lined baskets", "", 1, "AVAILABLE"),
            ]
            conn.executemany(
                """
                INSERT INTO farmer_listings (
                    farmer_name, farmer_phone, crop_name, normalized_commodity, quantity_kg, grade,
                    asking_rate_per_kg, location_name, district, village_note, harvest_date, lat, lng,
                    hours_since_harvest, storage_note, photo_data_url, is_demo, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_listings,
            )

        if conn.execute("SELECT COUNT(*) FROM buyer_requirements").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO buyer_requirements (
                    buyer_name, buyer_category, buyer_phone, location_name, district,
                    crop_name, required_quantity_kg, acceptable_grade,
                    max_price_per_kg, delivery_date, notes, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("Devanahalli Temple & Garland Collective", "Garland Manufacturer", "+91 80 2768 1042", "Devanahalli", "Bengaluru Rural", "Chrysanthemum", 600.0, "B", 14.0, "Today", "Temple garland bulk requirement", 1),
                    ("Doddaballapur Crate Wholesalers", "Wholesaler", "+91 80 2762 4110", "Doddaballapur", "Bengaluru Rural", "Tomato", 1500.0, "B", 9.5, "Tomorrow morning", "Crate pickup available", 1),
                    ("Bengaluru Leafy Greens Retail Co-op", "Retailer", "+91 80 4112 0999", "Bengaluru", "Bengaluru", "Spinach", 300.0, "A", 21.0, "Today", "Fresh morning harvest", 1),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM market_watch_preferences").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO market_watch_preferences (
                    session_key, followed_crops_json, followed_markets_json,
                    watch_pct, significant_pct, critical_pct
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    "default",
                    json.dumps(["Tomato", "Chrysanthemum", "Spinach"]),
                    json.dumps(["Chikkaballapur APMC", "Bengaluru APMC"]),
                    5.0,
                    10.0,
                    20.0,
                ),
            )

        if conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO offers (
                    listing_id, buyer_name, buyer_phone, buyer_location,
                    offered_price_per_kg, quantity_kg, pickup_note, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (1, "Devanahalli Temple & Garland Collective", "+91 80 2768 1042", "Devanahalli", 12.0, 500.0, "Sample offer: Tempo pickup at 4 PM", "PENDING"),
            )

        if conn.execute("SELECT COUNT(*) FROM rescue_logs").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO rescue_logs (
                    commodity, origin_hub, quantity_kg, grade,
                    hours_since_harvest, recommended_buyer_id,
                    net_return_total, avoided_loss_total, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ("chrysanthemum", "Chikkaballapur", 500.0, "B", 4.0, 2, 5025.0, 6275.0, "SEEDED_DEMO"),
            )

    # Run initial Market Watch evaluation if no alerts stored yet
    if len(fetch_market_alerts(include_read=True)) == 0:
        run_and_store_market_watch()


# --- Commodity Catalogue & Historical Market Queries ---


def fetch_commodities(search: Optional[str] = None, category: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses = ["c.is_active = 1"]
    params: List[Any] = []
    if search:
        clauses.append("(LOWER(c.name) LIKE ? OR LOWER(c.kannada_name) LIKE ?)")
        pattern = f"%{search.strip().lower()}%"
        params.extend([pattern, pattern])
    if category and category.lower() != "all":
        clauses.append("LOWER(c.category) = LOWER(?)")
        params.append(category.strip())
    where = "WHERE " + " AND ".join(clauses)

    with get_connection() as conn:
        rows = conn.execute(f"SELECT c.* FROM commodities c {where} ORDER BY c.category, c.name", params).fetchall()
        latest_prices = conn.execute("SELECT * FROM market_prices ORDER BY id").fetchall()

    by_comm: Dict[str, List[Dict[str, Any]]] = {}
    for mp in latest_prices:
        by_comm.setdefault(mp["commodity"].lower(), []).append(dict(mp))

    out: List[Dict[str, Any]] = []
    for r in rows:
        item = dict(r)
        matches = by_comm.get(r["name"].lower(), [])
        if matches:
            rep = matches[0]
            modal = float(rep["modal_price_per_kg"])
            prev = float(rep["prev_modal_price_per_kg"] or modal)
            chg = round(((modal - prev) / prev) * 100.0, 1) if prev > 0 else 0.0
            trend = "DOWN" if chg <= -5 else "UP" if chg >= 5 else "STABLE"
            item.update(
                {
                    "has_market_data": True,
                    "latest_modal_price_per_kg": modal,
                    "latest_market_name": rep["market_name"],
                    "latest_change_pct": chg,
                    "latest_trend": trend,
                    "source_type": rep["source_type"],
                }
            )
        else:
            item.update(
                {
                    "has_market_data": False,
                    "latest_modal_price_per_kg": None,
                    "latest_market_name": None,
                    "latest_change_pct": None,
                    "latest_trend": None,
                    "source_type": None,
                }
            )
        out.append(item)
    return out


def insert_commodity(data: Dict[str, Any]) -> Dict[str, Any]:
    norm_name = normalize_commodity(data["name"])
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, ?, ?, ?)",
            (norm_name, data.get("kannada_name", ""), data["category"], data.get("default_unit", "₹/kg")),
        )
        row = conn.execute("SELECT * FROM commodities WHERE LOWER(name) = LOWER(?)", (norm_name,)).fetchone()
    res = dict(row)
    res.update(
        {
            "has_market_data": False,
            "latest_modal_price_per_kg": None,
            "latest_market_name": None,
            "latest_change_pct": None,
            "latest_trend": None,
            "source_type": None,
        }
    )
    return res


def fetch_price_history(
    commodity: Optional[str] = None,
    market_name: Optional[str] = None,
    days: int = 30,
) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    if market_name and market_name.lower() != "all":
        clauses.append("LOWER(market_name) = LOWER(?)")
        params.append(market_name.strip())
    if days > 0:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
        clauses.append("price_date >= ?")
        params.append(cutoff)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT * FROM market_price_history {where} ORDER BY price_date ASC, id ASC",
            params,
        ).fetchall()
    return [dict(r) for r in rows]


def upsert_market_prices(rows: List[Dict[str, Any]]) -> int:
    if not rows:
        return 0
    with get_connection() as conn:
        for r in rows:
            # Ensure commodity exists in dynamic catalogue
            conn.execute(
                "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, '', 'Imported', '₹/kg')",
                (r["commodity"],),
            )
            # Append/update dated history observation
            hist_exists = conn.execute(
                "SELECT id FROM market_price_history WHERE LOWER(commodity) = LOWER(?) AND LOWER(market_name) = LOWER(?) AND price_date = ?",
                (r["commodity"], r["market_name"], r["price_date"]),
            ).fetchone()
            if hist_exists:
                conn.execute(
                    """
                    UPDATE market_price_history SET
                        min_price_per_kg = ?, max_price_per_kg = ?, modal_price_per_kg = ?,
                        arrivals_tons = ?, unit_original = ?, source = ?, source_type = ?, is_delayed = ?, last_updated = ?
                    WHERE id = ?
                    """,
                    (
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"],
                        r["arrivals_tons"], r.get("unit_original", "₹/kg"), r["source"],
                        r["source_type"], r.get("is_delayed", 0), r["last_updated"], hist_exists["id"],
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO market_price_history (
                        commodity, market_name, district, state, price_date,
                        min_price_per_kg, max_price_per_kg, modal_price_per_kg,
                        arrivals_tons, unit_original, source, source_type, is_delayed, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["commodity"], r["market_name"], r["district"], r["state"], r["price_date"],
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"],
                        r["arrivals_tons"], r.get("unit_original", "₹/kg"), r["source"],
                        r["source_type"], r.get("is_delayed", 0), r["last_updated"],
                    ),
                )

            existing = conn.execute(
                "SELECT id, modal_price_per_kg FROM market_prices WHERE LOWER(commodity) = LOWER(?) AND LOWER(market_name) = LOWER(?)",
                (r["commodity"], r["market_name"]),
            ).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE market_prices SET
                        district = ?, state = ?, min_price_per_kg = ?, max_price_per_kg = ?,
                        prev_modal_price_per_kg = ?, modal_price_per_kg = ?, price_date = ?,
                        arrivals_tons = ?, avg_arrivals_tons = ?, demand_index = ?,
                        source = ?, source_type = ?, last_updated = ?
                    WHERE id = ?
                    """,
                    (
                        r["district"], r["state"], r["min_price_per_kg"], r["max_price_per_kg"],
                        existing["modal_price_per_kg"], r["modal_price_per_kg"], r["price_date"],
                        r["arrivals_tons"], r["avg_arrivals_tons"], r["demand_index"],
                        r["source"], r["source_type"], r["last_updated"], existing["id"],
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO market_prices (
                        commodity, market_name, district, state,
                        min_price_per_kg, max_price_per_kg, modal_price_per_kg, prev_modal_price_per_kg,
                        price_date, arrivals_tons, avg_arrivals_tons, demand_index,
                        source, source_type, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["commodity"], r["market_name"], r["district"], r["state"],
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"], r["prev_modal_price_per_kg"],
                        r["price_date"], r["arrivals_tons"], r["avg_arrivals_tons"], r["demand_index"],
                        r["source"], r["source_type"], r["last_updated"],
                    ),
                )
    return len(rows)


def fetch_market_prices(commodity: Optional[str] = None, district: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    if district:
        clauses.append("LOWER(district) = LOWER(?)")
        params.append(district.strip())
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(f"SELECT * FROM market_prices {where} ORDER BY id", params).fetchall()
    return [dict(r) for r in rows]


# --- Market Watch Alerts & Preferences ---


def get_market_watch_preferences(session_key: str = "default") -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM market_watch_preferences WHERE session_key = ?",
            (session_key,),
        ).fetchone()
    if not row:
        return {
            "followed_crops": ["Tomato", "Chrysanthemum", "Spinach"],
            "followed_markets": ["Chikkaballapur APMC", "Bengaluru APMC"],
            **DEFAULT_THRESHOLDS,
            "updated_at": NOW_ISO,
        }
    return {
        "followed_crops": json.loads(row["followed_crops_json"]),
        "followed_markets": json.loads(row["followed_markets_json"]),
        "watch_pct": row["watch_pct"],
        "significant_pct": row["significant_pct"],
        "critical_pct": row["critical_pct"],
        "updated_at": str(row["updated_at"]),
    }


def save_market_watch_preferences(data: Dict[str, Any], session_key: str = "default") -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO market_watch_preferences (
                session_key, followed_crops_json, followed_markets_json,
                watch_pct, significant_pct, critical_pct, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(session_key) DO UPDATE SET
                followed_crops_json = excluded.followed_crops_json,
                followed_markets_json = excluded.followed_markets_json,
                watch_pct = excluded.watch_pct,
                significant_pct = excluded.significant_pct,
                critical_pct = excluded.critical_pct,
                updated_at = excluded.updated_at
            """,
            (
                session_key,
                json.dumps(data.get("followed_crops", [])),
                json.dumps(data.get("followed_markets", [])),
                data.get("watch_pct", 5.0),
                data.get("significant_pct", 10.0),
                data.get("critical_pct", 20.0),
                now_iso,
            ),
        )
    return get_market_watch_preferences(session_key)


def run_and_store_market_watch() -> List[Dict[str, Any]]:
    prefs = get_market_watch_preferences("default")
    thresholds = {
        "watch_pct": float(prefs["watch_pct"]),
        "significant_pct": float(prefs["significant_pct"]),
        "critical_pct": float(prefs["critical_pct"]),
    }
    history_rows = fetch_price_history(days=90)
    buyers = fetch_buyers()
    alerts = evaluate_market_watch_alerts(history_rows, buyers, thresholds)

    with get_connection() as conn:
        # Preserve read flags for unchanged (commodity, market_name, latest_date)
        existing_read = {
            (r["commodity"], r["market_name"], r["latest_date"]): r["is_read"]
            for r in conn.execute("SELECT commodity, market_name, latest_date, is_read FROM market_alerts").fetchall()
        }
        conn.execute("DELETE FROM market_alerts")
        for a in alerts:
            is_read = existing_read.get((a["commodity"], a["market_name"], a["latest_date"]), 0)
            conn.execute(
                """
                INSERT INTO market_alerts (
                    commodity, market_name, district, previous_price_per_kg, latest_price_per_kg,
                    avg_7d_price_per_kg, pct_change, previous_date, latest_date, source, source_type,
                    severity, downward_streak, best_alternative_market, best_alternative_price_per_kg,
                    matching_buyer_count, summary_note, suggested_action, is_read, is_demo_threshold, evaluated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    a["commodity"], a["market_name"], a["district"], a["previous_price_per_kg"],
                    a["latest_price_per_kg"], a["avg_7d_price_per_kg"], a["pct_change"],
                    a["previous_date"], a["latest_date"], a["source"], a["source_type"],
                    a["severity"], a["downward_streak"], a["best_alternative_market"],
                    a["best_alternative_price_per_kg"], a["matching_buyer_count"],
                    a["summary_note"], a["suggested_action"], is_read,
                    1 if a["is_demo_threshold"] else 0, a["evaluated_at"],
                ),
            )
    return fetch_market_alerts(include_read=True)


def fetch_market_alerts(include_read: bool = True, commodity: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if not include_read:
        clauses.append("is_read = 0")
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT * FROM market_alerts {where}
            ORDER BY CASE severity WHEN 'CRITICAL' THEN 0 WHEN 'SIGNIFICANT' THEN 1 ELSE 2 END, pct_change ASC
            """,
            params,
        ).fetchall()
    return [dict(r) for r in rows]


def mark_market_alert_read(alert_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("UPDATE market_alerts SET is_read = 1 WHERE id = ?", (alert_id,))
    return cur.rowcount > 0


# --- Existing CRUD helpers preserved ---


def fetch_farmers() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM farmers ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def insert_farmer(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO farmers (name, phone, district, village, preferred_language) VALUES (?, ?, ?, ?, ?)",
            (data["name"], data["phone"], data["district"], data.get("village", ""), data.get("preferred_language", "kn")),
        )
        row = conn.execute("SELECT * FROM farmers WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_buyers(commodity: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if commodity:
            rows = conn.execute(
                "SELECT * FROM buyers WHERE LOWER(commodity) = LOWER(?) ORDER BY id",
                (commodity.strip(),),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM buyers ORDER BY id DESC").fetchall()
    buyers: List[Dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        item["accepted_grades"] = json.loads(item["accepted_grades_json"])
        buyers.append(item)
    return buyers


def insert_buyer(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["hub_name"], ORIGIN_HUBS["Bengaluru"])
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO buyers (
                name, buyer_type, hub_name, district, lat, lng, commodity,
                accepted_grades_json, offer_price_per_kg, flat_grade_pricing,
                available_capacity_kg, min_residual_hours,
                handling_cost_per_kg, commission_pct, spoilage_sensitivity, phone_sim, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 2.0, ?, ?, 0.30, ?, 0)
            """,
            (
                data["name"],
                data["buyer_type"],
                data["hub_name"],
                data["district"] or coords["district"],
                coords["lat"],
                coords["lng"],
                normalize_commodity(data["commodity"]).lower(),
                json.dumps(data["accepted_grades"]),
                data["offer_price_per_kg"],
                data["available_capacity_kg"],
                data["handling_cost_per_kg"],
                data["commission_pct"],
                data["phone"],
            ),
        )
        row = conn.execute("SELECT * FROM buyers WHERE id = ?", (cur.lastrowid,)).fetchone()
    item = dict(row)
    item["accepted_grades"] = json.loads(item["accepted_grades_json"])
    return item


def fetch_farmer_listings(include_sold: bool = True) -> List[Dict[str, Any]]:
    query = "SELECT * FROM farmer_listings"
    if not include_sold:
        query += " WHERE status = 'AVAILABLE'"
    query += " ORDER BY id DESC"
    with get_connection() as conn:
        rows = conn.execute(query).fetchall()
    return [dict(r) for r in rows]


def insert_farmer_listing(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["location_name"], ORIGIN_HUBS["Chikkaballapur"])
    norm_crop = normalize_commodity(data["crop_name"])
    district = data.get("district") or coords["district"]
    harvest_date = data.get("harvest_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO farmer_listings (
                farmer_name, farmer_phone, crop_name, normalized_commodity, quantity_kg, grade,
                asking_rate_per_kg, location_name, district, village_note, harvest_date, lat, lng,
                hours_since_harvest, storage_note, photo_data_url, is_demo, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'AVAILABLE')
            """,
            (
                data["farmer_name"],
                data["farmer_phone"],
                data["crop_name"],
                norm_crop,
                data["quantity_kg"],
                data["grade"],
                data["asking_rate_per_kg"],
                data["location_name"],
                district,
                data.get("village_note", ""),
                harvest_date,
                coords["lat"],
                coords["lng"],
                data.get("hours_since_harvest", 2.0),
                data.get("storage_note", ""),
                data.get("photo_data_url", ""),
            ),
        )
        conn.execute(
            "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
            (
                "buyer",
                f"New {norm_crop} Listing in {data['location_name']}",
                f"{data['farmer_name']} listed {data['quantity_kg']} kg (Grade {data['grade']}) at ₹{data['asking_rate_per_kg']}/kg.",
                "listing",
            ),
        )
        row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def set_listing_status(listing_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE farmer_listings SET status = ? WHERE id = ?", (status, listing_id))
        row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (listing_id,)).fetchone()
    return dict(row) if row else None


def remove_farmer_listing(listing_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM farmer_listings WHERE id = ?", (listing_id,))
    return cur.rowcount > 0


def fetch_buyer_requirements() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM buyer_requirements ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def insert_buyer_requirement(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["location_name"], ORIGIN_HUBS["Bengaluru"])
    district = data.get("district") or coords["district"]
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO buyer_requirements (
                buyer_name, buyer_category, buyer_phone, location_name, district,
                crop_name, required_quantity_kg, acceptable_grade,
                max_price_per_kg, delivery_date, notes, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                data["buyer_name"],
                data["buyer_category"],
                data["buyer_phone"],
                data["location_name"],
                district,
                data["crop_name"],
                data["required_quantity_kg"],
                data["acceptable_grade"],
                data["max_price_per_kg"],
                data.get("delivery_date", "Today"),
                data.get("notes", ""),
            ),
        )
        row = conn.execute("SELECT * FROM buyer_requirements WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_offers() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            ORDER BY o.id DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


def insert_offer(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO offers (
                listing_id, buyer_name, buyer_phone, buyer_location,
                offered_price_per_kg, quantity_kg, pickup_note, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')
            """,
            (
                data["listing_id"],
                data["buyer_name"],
                data["buyer_phone"],
                data["buyer_location"],
                data["offered_price_per_kg"],
                data["quantity_kg"],
                data.get("pickup_note", ""),
            ),
        )
        lot = conn.execute("SELECT crop_name, farmer_name FROM farmer_listings WHERE id = ?", (data["listing_id"],)).fetchone()
        crop_label = lot["crop_name"] if lot else "Produce"
        conn.execute(
            "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
            (
                "farmer",
                f"New Buyer Offer for {crop_label}",
                f"{data['buyer_name']} offered ₹{data['offered_price_per_kg']}/kg for {data['quantity_kg']} kg.",
                "offer",
            ),
        )
        row = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            WHERE o.id = ?
            """,
            (cur.lastrowid,),
        ).fetchone()
    return dict(row)


def set_offer_status(offer_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE offers SET status = ? WHERE id = ?", (status, offer_id))
        row = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            WHERE o.id = ?
            """,
            (offer_id,),
        ).fetchone()
        if row and status == "ACCEPTED":
            existing_order = conn.execute("SELECT id FROM orders WHERE offer_id = ?", (offer_id,)).fetchone()
            if not existing_order:
                total = round(float(row["quantity_kg"]) * float(row["offered_price_per_kg"]), 2)
                conn.execute(
                    """
                    INSERT INTO orders (
                        listing_id, offer_id, crop_name, farmer_name, buyer_name,
                        quantity_kg, agreed_price_per_kg, total_amount_inr, pickup_note, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
                    """,
                    (
                        row["listing_id"], offer_id, row["crop_name"], row["farmer_name"], row["buyer_name"],
                        row["quantity_kg"], row["offered_price_per_kg"], total, row["pickup_note"] or "",
                    ),
                )
            conn.execute(
                "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
                ("buyer", f"Offer Accepted: {row['crop_name']}", f"{row['farmer_name']} accepted your ₹{row['offered_price_per_kg']}/kg offer.", "order"),
            )
    return dict(row) if row else None


def fetch_orders() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def set_order_status(order_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return dict(row) if row else None


def fetch_notifications(target_role: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if target_role:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE target_role = ? ORDER BY id DESC LIMIT 20",
                (target_role,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM notifications ORDER BY id DESC LIMIT 20").fetchall()
    return [dict(r) for r in rows]


def mark_notification_read(notif_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("UPDATE notifications SET is_read = 1 WHERE id = ?", (notif_id,))
    return cur.rowcount > 0


def get_language_preference(session_key: str = "default") -> str:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT language_code FROM language_preferences WHERE session_key = ?",
            (session_key,),
        ).fetchone()
    return row["language_code"] if row else "kn"


def set_language_preference(session_key: str, language_code: str) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO language_preferences (session_key, language_code, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(session_key) DO UPDATE SET language_code = excluded.language_code, updated_at = CURRENT_TIMESTAMP
            """,
            (session_key, language_code),
        )


def fetch_impact_summary() -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_rescues,
                COALESCE(SUM(quantity_kg), 0.0) AS total_kg_rescued,
                COALESCE(SUM(net_return_total), 0.0) AS total_net_recovery_inr,
                COALESCE(SUM(avoided_loss_total), 0.0) AS total_avoided_loss_inr
            FROM rescue_logs
            """
        ).fetchone()
    return dict(row)
