# Hearthroot Economy Simulator

Zero-dependency Python 3 stress test for Hearthroot's weekly real-time crops, Land Tier 1–5 sinks, and 4-week seasonal `` `$HEARTH` `` reward pools.

## Run

```bash
python EconomySim/simulate_economy.py
python EconomySim/simulate_economy.py --json
```

## What It Tests

1. **Module A — 7-Day Real-Time Crop Yield & ROI:** Compares all 12 crops over a 168-hour season (+24h Monday grace window) across *Casual* (1.0x unwatered), *Sprinkler* (1.25x watered), and *Compost + Sprinkler* (0.67x duration + 1.25x watered) profiles.
2. **Module B — Land Tier 1–5 & Soil Attunement Sinks:** Models total `` `$HEARTH` `` burned vs. recycled into the Seasonal Reward Pool across the 5,500 Genesis Biome Estates.
3. **Module C — 48-Week (12 Hearthroot Years) Pool Stress Test:**
   * *Scenario 1 (Healthy Growth):* 2,000 → 10,000 organic players with active P2P trading and Land upgrades.
   * *Scenario 2 (10x Bot Swarm Attack):* 20,000 bots flood farming—verifies the closed-loop pool emits **0 extra `` `$HEARTH` ``**, collapsing per-bot payouts while Landowners/Helpers keep healthy P2P earnings.
   * *Scenario 3 (-70% Bear Market):* Verifies USD-pegged Hearth Pass/Cosmetic sinks dynamically absorb more `` `$HEARTH` `` when token price drops.
