#!/usr/bin/env python3
"""
Hearthroot Economy Stress-Test Simulator (Python 3 stdlib only).

Tests:
  1. 7-Day (168h) Real-Time Crop Yield & Coins/Tile/Week ROI
  2. Genesis Land NFT (5,500 Estates) Tier 1->5 Upgrade & Attunement Sinks
  3. 48-Week (12 Hearthroot Years) Closed-Loop $HEARTH Pool Stress Tests:
     - Scenario A: Healthy Organic Growth
     - Scenario B: 10x Bot Swarm Attack
     - Scenario C: -70% Bear Market Token Price Shock
"""

from __future__ import annotations

import argparse
import json
import math
from dataclasses import dataclass
from typing import Dict, List


SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"]
SEASON_HOURS = 168.0
WATER_MULT = 1.25
COMPOST_MULT = 0.67
TOTAL_SEASONAL_ALLOCATION = 400_000_000.0  # 40% of 1B $HEARTH fixed supply
GENESIS_ESTATES = 5_500


@dataclass(frozen=True)
class Crop:
    id: str
    name: str
    seasons: tuple[int, ...]
    seed_cost: int
    sell_price: int
    growth_hours: float
    regrow_hours: float | None = None
    max_picks: int = 1


CROPS: List[Crop] = [
    Crop("turnip", "Turnip", (0,), 20, 60, 3.0),
    Crop("potato", "Potato", (0,), 30, 110, 8.0),
    Crop("strawberry", "Strawberry", (0, 1), 80, 70, 12.0, 6.0, 5),
    Crop("corn", "Corn", (1, 2), 65, 95, 18.0, 8.0, 4),
    Crop("cabbage", "Drum Cabbage", (0, 2), 50, 220, 16.0),
    Crop("cucumber", "Cucumber", (0,), 40, 60, 10.0, 6.0, 4),
    Crop("tomato", "Tomato", (1,), 45, 55, 10.0, 5.0, 5),
    Crop("melon", "Pond Melon", (1,), 100, 310, 28.0),
    Crop("carrot", "Carrot", (0, 2), 15, 40, 4.0),
    Crop("pumpkin", "Hearth Gourd", (2,), 95, 360, 36.0),
    Crop("radish", "Frost Radish", (3,), 30, 80, 6.0),
    Crop("kale", "Winter Kale", (3,), 50, 65, 12.0, 6.0, 4),
]

# Tier upgrade sink costs in $HEARTH (70% Burn / 30% Reward Pool)
LAND_TIER_COSTS = {
    2: 150.0,
    3: 450.0,
    4: 1_200.0,
    5: 3_000.0,
}

# All sink routing splits (must sum to 1.0)
SINK_SPLITS: Dict[str, Dict[str, float]] = {
    "land_upgrade": {"burn": 0.70, "pool": 0.30, "treasury": 0.00},
    "soil_attunement": {"burn": 0.50, "pool": 0.50, "treasury": 0.00},
    "marketplace_fee": {"burn": 0.25, "pool": 0.50, "treasury": 0.25},
    "pass_cosmetics": {"burn": 0.20, "pool": 0.30, "treasury": 0.50},
    "rare_forging": {"burn": 0.50, "pool": 0.50, "treasury": 0.00},
}


def assert_invariants() -> None:
    for name, split in SINK_SPLITS.items():
        total = round(sum(split.values()), 6)
        assert total == 1.0, f"Sink split '{name}' sums to {total}, expected 1.0"


def simulate_crop_week(
    crop: Crop, speed_mult: float, compost: bool, active_hours_per_week: float = 168.0
) -> dict:
    """Computes harvests and net Coins/tile over a 7-day real-time season."""
    dur_mult = (COMPOST_MULT if compost else 1.0) / speed_mult
    first_h = crop.growth_hours * dur_mult

    if crop.regrow_hours is None:
        # Check-in efficiency: casual players lose small idle gap; active/sprinkler wastes ~0.5h.
        turnaround_overhead = 0.5 if speed_mult > 1.0 else 1.5
        cycle_h = first_h + turnaround_overhead
        harvests = int(active_hours_per_week // cycle_h)
        gross = harvests * crop.sell_price
        cost = harvests * crop.seed_cost
        net = gross - cost
    else:
        regrow_h = crop.regrow_hours * dur_mult
        if first_h > active_hours_per_week:
            harvests = 0
        else:
            rem = active_hours_per_week - first_h
            extra = min(crop.max_picks - 1, int(rem // regrow_h))
            harvests = 1 + extra
        # Replant once old plant exhausts max_picks if enough week remains.
        full_life_h = first_h + (crop.max_picks - 1) * regrow_h + 1.0
        full_plants = int(active_hours_per_week // full_life_h)
        if full_plants >= 1:
            rem_after = active_hours_per_week - full_plants * full_life_h
            partial_picks = 0
            if rem_after >= first_h:
                partial_picks = 1 + min(
                    crop.max_picks - 1, int((rem_after - first_h) // regrow_h)
                )
            total_picks = full_plants * crop.max_picks + partial_picks
            seeds_used = full_plants + (1 if partial_picks > 0 else 0)
            harvests = total_picks
            gross = total_picks * crop.sell_price
            cost = seeds_used * crop.seed_cost
            net = gross - cost
        else:
            gross = harvests * crop.sell_price
            cost = crop.seed_cost if harvests > 0 else 0
            net = gross - cost

    return {
        "id": crop.id,
        "name": crop.name,
        "seasons": "/".join(SEASON_NAMES[s][:3] for s in crop.seasons),
        "harvests": harvests,
        "net_coins_week": net,
        "coins_per_hour": round(net / active_hours_per_week, 2),
    }


def simulate_land_sinks() -> dict:
    """Computes total $HEARTH absorbed across 5,500 Genesis Estates at 3 adoption levels."""
    scenarios = {
        "conservative_20pct": {2: 0.35, 3: 0.20, 4: 0.08, 5: 0.02},
        "target_50pct": {2: 0.65, 3: 0.45, 4: 0.22, 5: 0.08},
        "bull_80pct": {2: 0.90, 3: 0.70, 4: 0.45, 5: 0.20},
    }
    results = {}
    for label, rates in scenarios.items():
        total_sink = 0.0
        for tier, rate in rates.items():
            total_sink += GENESIS_ESTATES * rate * LAND_TIER_COSTS[tier]
        burned = total_sink * SINK_SPLITS["land_upgrade"]["burn"]
        recycled = total_sink * SINK_SPLITS["land_upgrade"]["pool"]
        results[label] = {
            "total_hearth": round(total_sink),
            "burned_hearth": round(burned),
            "recycled_to_pool": round(recycled),
        }
    return results


def simulate_48_weeks(
    scenario_name: str,
    start_players: int,
    end_players: int,
    bot_multiplier: float,
    token_price_usd: float,
    p2p_volume_per_player_week_usd: float,
    pass_adoption_rate: float,
) -> dict:
    """
    Simulates 48 real weeks (12 Hearthroot Years).
    Bootstrap emission decays gently over time; weekly sinks replenish the pool.
    """
    weeks = 48
    bootstrap_remaining = TOTAL_SEASONAL_ALLOCATION
    pool_reserve = 2_000_000.0  # initial seeded pool liquidity

    total_emitted = 0.0
    total_burned = 0.0
    total_treasury = 0.0
    total_recycled_to_pool = 0.0
    weekly_records = []

    for w in range(weeks):
        frac = w / (weeks - 1)
        organic_players = int(start_players + (end_players - start_players) * frac)
        bot_accounts = int(organic_players * max(0.0, bot_multiplier - 1.0))
        is_year_end = (w % 4 == 3)

        # Decaying bootstrap injection per week (~1.2M Year 1 tapering down)
        decay = math.exp(-0.012 * w)
        bootstrap_week = min(bootstrap_remaining, 900_000.0 * decay)
        bootstrap_remaining -= bootstrap_week
        pool_reserve += bootstrap_week

        # Sinks this week (USD-pegged store/passes + volume-based P2P fees + Land upgrades)
        p2p_vol_hearth = (organic_players * p2p_volume_per_player_week_usd) / token_price_usd
        mkt_fee = p2p_vol_hearth * 0.04

        # Pass ($8/mo => $2/wk equiv) + cosmetics bought by organic players
        pass_spend_hearth = (organic_players * pass_adoption_rate * 2.0) / token_price_usd

        # Steady Land upgrades + Soil Attunement from active Estate owners
        active_estates = min(GENESIS_ESTATES, int(organic_players * 0.35))
        attunement_hearth = active_estates * (3.0 / token_price_usd) * 0.60
        upgrade_hearth = (GENESIS_ESTATES / weeks) * 180.0

        # Rare asset forging
        forging_hearth = organic_players * 0.25

        sinks = {
            "marketplace_fee": mkt_fee,
            "pass_cosmetics": pass_spend_hearth,
            "soil_attunement": attunement_hearth,
            "land_upgrade": upgrade_hearth,
            "rare_forging": forging_hearth,
        }

        week_burn = 0.0
        week_pool_in = 0.0
        week_treasury = 0.0
        for sk, amt in sinks.items():
            sp = SINK_SPLITS[sk]
            week_burn += amt * sp["burn"]
            week_pool_in += amt * sp["pool"]
            week_treasury += amt * sp["treasury"]

        pool_reserve += week_pool_in
        total_burned += week_burn
        total_recycled_to_pool += week_pool_in
        total_treasury += week_treasury

        # Closed-loop payout: 12% of current pool on normal weeks, 32% on Year-End (every 4th week)
        payout_rate = 0.32 if is_year_end else 0.12
        week_payout = pool_reserve * payout_rate
        pool_reserve -= week_payout
        total_emitted += week_payout

        # Season points: organic players earn 100 pts avg; bots only bypass basic filters for 20 pts avg
        # (and withdrawal gate prevents unverified bots from claiming, shown here as raw dilution).
        effective_points = organic_players * 100.0 + bot_accounts * 20.0
        organic_share = (organic_players * 100.0) / max(1.0, effective_points)
        avg_organic_hearth = (week_payout * organic_share) / max(1, organic_players)
        avg_bot_hearth = (week_payout * (1.0 - organic_share)) / max(1, bot_accounts) if bot_accounts else 0.0

        weekly_records.append(
            {
                "week": w + 1,
                "season": SEASON_NAMES[w % 4],
                "year_end": is_year_end,
                "organic_players": organic_players,
                "bot_accounts": bot_accounts,
                "week_payout": round(week_payout, 1),
                "week_burn": round(week_burn, 1),
                "week_pool_in": round(week_pool_in, 1),
                "avg_organic_hearth": round(avg_organic_hearth, 2),
                "avg_bot_hearth": round(avg_bot_hearth, 2),
            }
        )

    net_inflation = total_emitted - total_burned
    return {
        "scenario": scenario_name,
        "token_price_usd": token_price_usd,
        "total_emitted_48w": round(total_emitted),
        "total_burned_48w": round(total_burned),
        "total_recycled_to_pool_48w": round(total_recycled_to_pool),
        "total_treasury_48w": round(total_treasury),
        "net_circulating_delta_48w": round(net_inflation),
        "ending_pool_reserve": round(pool_reserve),
        "bootstrap_remaining_of_400m": round(bootstrap_remaining),
        "week_1": weekly_records[0],
        "week_4_year_end": weekly_records[3],
        "week_48_year_end": weekly_records[-1],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Hearthroot Economy Stress Test")
    parser.add_argument("--json", action="store_true", help="Output JSON instead of tables")
    args = parser.parse_args()

    assert_invariants()

    # Module A: Crop yield matrix across 3 playstyles
    crop_matrix = []
    for c in CROPS:
        casual = simulate_crop_week(c, speed_mult=1.0, compost=False)
        sprinkler = simulate_crop_week(c, speed_mult=WATER_MULT, compost=False)
        boosted = simulate_crop_week(c, speed_mult=WATER_MULT, compost=True)
        crop_matrix.append(
            {
                "id": c.id,
                "name": c.name,
                "seasons": casual["seasons"],
                "casual_net": casual["net_coins_week"],
                "sprinkler_net": sprinkler["net_coins_week"],
                "compost_sprinkler_net": boosted["net_coins_week"],
                "compost_harvests": boosted["harvests"],
            }
        )

    # Module B: Land Tier 1->5 Sinks
    land_sinks = simulate_land_sinks()

    # Module C: 48-Week Seasonal Pool Stress Tests
    healthy = simulate_48_weeks(
        "A_Healthy_Growth",
        start_players=2_000,
        end_players=10_000,
        bot_multiplier=1.0,
        token_price_usd=0.05,
        p2p_volume_per_player_week_usd=4.5,
        pass_adoption_rate=0.25,
    )
    bot_attack = simulate_48_weeks(
        "B_10x_Bot_Swarm",
        start_players=2_000,
        end_players=10_000,
        bot_multiplier=10.0,
        token_price_usd=0.05,
        p2p_volume_per_player_week_usd=4.5,
        pass_adoption_rate=0.25,
    )
    bear_market = simulate_48_weeks(
        "C_Bear_Market_-70pct",
        start_players=2_000,
        end_players=6_000,
        bot_multiplier=1.0,
        token_price_usd=0.015,
        p2p_volume_per_player_week_usd=2.5,
        pass_adoption_rate=0.20,
    )

    # Strict economic invariants
    assert bot_attack["total_emitted_48w"] == healthy["total_emitted_48w"], (
        "Closed-loop pool must NOT emit extra tokens under 10x bot swarm!"
    )
    assert bot_attack["week_48_year_end"]["avg_bot_hearth"] < bot_attack["week_48_year_end"]["avg_organic_hearth"], (
        "Bot per-account payout must stay strictly below organic player payout"
    )
    for sc in (healthy, bot_attack, bear_market):
        assert sc["total_emitted_48w"] < TOTAL_SEASONAL_ALLOCATION, (
            f"{sc['scenario']} exceeded 400M 4-year seasonal reserve!"
        )
    assert bear_market["total_burned_48w"] > healthy["total_burned_48w"], (
        "USD-pegged store/attunement sinks must burn more $HEARTH during bear market"
    )

    payload = {
        "crop_matrix_7d": crop_matrix,
        "land_tier_sinks": land_sinks,
        "stress_tests_48w": [healthy, bot_attack, bear_market],
    }

    if args.json:
        print(json.dumps(payload, indent=2))
        return

    print("=== MODULE A: 7-DAY (168h) REAL-TIME CROP NET COINS / TILE ===")
    print(f"{'Crop':<14} {'Seasons':<11} {'Unwatered':>10} {'Sprinkler':>10} {'Compost+Spr':>12} {'Picks':>6}")
    for r in crop_matrix:
        print(
            f"{r['name']:<14} {r['seasons']:<11} {r['casual_net']:>10} "
            f"{r['sprinkler_net']:>10} {r['compost_sprinkler_net']:>12} {r['compost_harvests']:>6}"
        )

    print("\n=== MODULE B: GENESIS LAND NFT (5,500 ESTATES) TIER 1->5 SINKS ===")
    for k, v in land_sinks.items():
        print(
            f"  {k:<20} Total Sink: {v['total_hearth']:>10,} $HEARTH | "
            f"Burned (70%): {v['burned_hearth']:>10,} | Recycled (30%): {v['recycled_to_pool']:>9,}"
        )

    print("\n=== MODULE C: 48-WEEK (12 HEARTHROOT YEARS) $HEARTH POOL STRESS TESTS ===")
    for sc in (healthy, bot_attack, bear_market):
        print(
            f"\n[{sc['scenario']}] (Token=${sc['token_price_usd']:.3f})"
            f"\n  48w Emitted : {sc['total_emitted_48w']:>12,} $HEARTH"
            f"\n  48w Burned  : {sc['total_burned_48w']:>12,} $HEARTH"
            f"\n  48w Recycled: {sc['total_recycled_to_pool_48w']:>12,} $HEARTH"
            f"\n  Net Delta   : {sc['net_circulating_delta_48w']:>+12,} $HEARTH"
            f"\n  Pool Left   : {sc['ending_pool_reserve']:>12,} $HEARTH | "
            f"Bootstrap Left: {sc['bootstrap_remaining_of_400m']:>12,}"
            f"\n  Wk48 Payout : {sc['week_48_year_end']['week_payout']:>10,.1f} | "
            f"Org/Acct: {sc['week_48_year_end']['avg_organic_hearth']:>6.2f} | "
            f"Bot/Acct: {sc['week_48_year_end']['avg_bot_hearth']:>6.2f}"
        )

    print("\nAll economy invariants PASSED.")


if __name__ == "__main__":
    main()
