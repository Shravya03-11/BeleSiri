"""BeleSiri Market Watch — Rule-based price-drop detection & alert generation engine."""

from datetime import datetime, timezone
from typing import Any, Dict, List


DEFAULT_THRESHOLDS = {
    "watch_pct": 5.0,
    "significant_pct": 10.0,
    "critical_pct": 20.0,
    "min_spread_pct": 35.0,
}


def evaluate_market_watch_alerts(
    history_rows: List[Dict[str, Any]],
    buyers: List[Dict[str, Any]],
    thresholds: Dict[str, float] | None = None,
) -> List[Dict[str, Any]]:
    """
    Analyze stored dated market observations to detect price drops and inter-market spreads.
    Strictly requires >= 2 dated records for a (commodity, market_name) pair before generating alerts.
    """
    cfg = {**DEFAULT_THRESHOLDS, **(thresholds or {})}
    now_iso = datetime.now(timezone.utc).isoformat()

    # Group dated history by (commodity, market_name)
    by_pair: Dict[tuple[str, str], List[Dict[str, Any]]] = {}
    by_commodity: Dict[str, List[Dict[str, Any]]] = {}

    for row in history_rows:
        comm = row["commodity"]
        mkt = row["market_name"]
        by_pair.setdefault((comm, mkt), []).append(row)
        by_commodity.setdefault(comm, []).append(row)

    # Latest modal price per market for each commodity (for inter-market spread comparison)
    latest_by_comm_mkt: Dict[str, Dict[str, Dict[str, Any]]] = {}
    for (comm, mkt), rows in by_pair.items():
        sorted_rows = sorted(rows, key=lambda r: (r["price_date"], r["id"]))
        by_pair[(comm, mkt)] = sorted_rows
        latest_by_comm_mkt.setdefault(comm, {})[mkt] = sorted_rows[-1]

    alerts: List[Dict[str, Any]] = []

    for (comm, mkt), rows in by_pair.items():
        # Honesty guard: do not fabricate crash alerts without a real historical baseline
        if len(rows) < 2:
            continue

        prev = rows[-2]
        latest = rows[-1]
        prev_modal = float(prev["modal_price_per_kg"])
        latest_modal = float(latest["modal_price_per_kg"])
        if prev_modal <= 0:
            continue

        pct_vs_prev = ((latest_modal - prev_modal) / prev_modal) * 100.0

        recent_window = rows[-8:-1] if len(rows) > 2 else [prev]
        avg_7d = sum(float(r["modal_price_per_kg"]) for r in recent_window) / len(recent_window)
        pct_vs_7d = ((latest_modal - avg_7d) / avg_7d) * 100.0 if avg_7d > 0 else pct_vs_prev

        # Use worst observed decline vs previous record or 7-day baseline
        drop_pct = round(max(-pct_vs_prev, -pct_vs_7d), 1)
        if drop_pct < cfg["watch_pct"]:
            continue

        if drop_pct >= cfg["critical_pct"]:
            severity = "CRITICAL"
        elif drop_pct >= cfg["significant_pct"]:
            severity = "SIGNIFICANT"
        else:
            severity = "WATCH"

        # Check repeated downward movements
        down_streak = 0
        for idx in range(len(rows) - 1, 0, -1):
            if float(rows[idx]["modal_price_per_kg"]) < float(rows[idx - 1]["modal_price_per_kg"]):
                down_streak += 1
            else:
                break

        # Check alternative markets for this commodity
        peer_markets = latest_by_comm_mkt.get(comm, {})
        best_alt_mkt = None
        best_alt_price = latest_modal
        for other_mkt, other_row in peer_markets.items():
            if other_mkt != mkt and float(other_row["modal_price_per_kg"]) > best_alt_price:
                best_alt_price = float(other_row["modal_price_per_kg"])
                best_alt_mkt = other_row

        # Count matching buyers in DB for this commodity
        matching_buyers = [
            b for b in buyers if b["commodity"].lower() == comm.lower() and float(b["offer_price_per_kg"]) > latest_modal
        ]

        arrival_note = ""
        if float(latest.get("arrivals_tons") or 0) > 0 and float(prev.get("arrivals_tons") or 0) > 0:
            arr_ratio = float(latest["arrivals_tons"]) / float(prev["arrivals_tons"])
            if arr_ratio >= 1.25:
                arrival_note = f" Arrivals surged {arr_ratio:.1f}x vs prior session."

        streak_note = f" {down_streak} consecutive downward sessions." if down_streak >= 2 else ""

        if best_alt_mkt:
            suggested_action = (
                f"Compare {best_alt_mkt['market_name']} (₹{best_alt_price:.2f}/kg) "
                f"and {len(matching_buyers)} alternative buyers before dispatching to {mkt}."
            )
        else:
            suggested_action = (
                f"Check {len(matching_buyers)} alternative regional buyers or processors "
                f"before harvesting/hauling to {mkt}."
            )

        alerts.append(
            {
                "commodity": comm,
                "market_name": mkt,
                "district": latest["district"],
                "previous_price_per_kg": round(prev_modal, 2),
                "latest_price_per_kg": round(latest_modal, 2),
                "avg_7d_price_per_kg": round(avg_7d, 2),
                "pct_change": round(-drop_pct, 1),
                "previous_date": prev["price_date"],
                "latest_date": latest["price_date"],
                "source": latest["source"],
                "source_type": latest["source_type"],
                "severity": severity,
                "downward_streak": down_streak,
                "best_alternative_market": best_alt_mkt["market_name"] if best_alt_mkt else "",
                "best_alternative_price_per_kg": round(best_alt_price, 2) if best_alt_mkt else None,
                "matching_buyer_count": len(matching_buyers),
                "summary_note": (
                    f"{severity} — {comm} price dropped {drop_pct:.1f}% "
                    f"(₹{prev_modal:.2f}/kg on {prev['price_date']} -> ₹{latest_modal:.2f}/kg on {latest['price_date']})."
                    f"{streak_note}{arrival_note}"
                ),
                "suggested_action": suggested_action,
                "is_demo_threshold": True,
                "evaluated_at": now_iso,
            }
        )

    severity_order = {"CRITICAL": 0, "SIGNIFICANT": 1, "WATCH": 2}
    alerts.sort(key=lambda a: (severity_order.get(a["severity"], 9), a["pct_change"]))
    return alerts
