-- Seed Biome Definitions & Real-Time 7-Day Crop Definitions

INSERT INTO biome_definitions (
    id, name, is_onchain, is_commercial, genesis_supply,
    base_tillable_tiles, max_tillable_tiles, base_helper_slots, max_helper_slots,
    offseason_capable, affinity_json
) VALUES
    ('wickstead_hollow', 'Wickstead Hollow (Starter)', FALSE, FALSE, NULL, 32, 64, 0, 0, FALSE,
     '{"soil_memory_bonus": 0.0, "echo_mult": 1.0}'::jsonb),
    ('meadowcrest', 'Meadowcrest Estate', TRUE, FALSE, 2500, 48, 128, 1, 4, FALSE,
     '{"soil_memory_bonus": 0.10, "seasons": [0, 2], "echo_mult": 1.1}'::jsonb),
    ('suncoast', 'Suncoast Terrace', TRUE, FALSE, 1000, 40, 112, 1, 4, FALSE,
     '{"regrow_yield_bonus": 0.15, "seasons": [1], "private_pier_rare_fish": 0.10}'::jsonb),
    ('mistwood', 'Mistwood Orchard', TRUE, FALSE, 1000, 40, 112, 1, 4, FALSE,
     '{"tea_hardwood_bonus": 0.20, "moisture_decay_reduction": 0.25}'::jsonb),
    ('ember_ridge', 'Ember Ridge', TRUE, FALSE, 600, 36, 100, 2, 5, TRUE,
     '{"echo_mult": 1.25, "winter_warm_crops": ["corn", "tomato"]}'::jsonb),
    ('frostpeak', 'Frostpeak Greenhouse', TRUE, FALSE, 400, 32, 96, 2, 5, TRUE,
     '{"year_round_glasshouse": true, "winter_value_bonus": 0.25}'::jsonb),
    ('town_stall', 'Brindlewick Market Stall', TRUE, TRUE, 75, 0, 0, 0, 0, FALSE,
     '{"fee_share_bps": 200}'::jsonb),
    ('town_mill', 'Brindlewick Artisan Mill', TRUE, TRUE, 45, 0, 0, 0, 0, FALSE,
     '{"fee_share_bps": 250}'::jsonb),
    ('town_forge', 'Brindlewick Master Forge', TRUE, TRUE, 30, 0, 0, 0, 0, FALSE,
     '{"fee_share_bps": 300}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO crop_definitions (
    id, name, seasons, seed_price_coins, sell_price_coins, growth_hours, regrow_hours, max_picks, base_season_points
) VALUES
    ('turnip',     'Turnip',        ARRAY[0],    20,  60,  3.00,  NULL, 1, 10),
    ('potato',     'Potato',        ARRAY[0],    30,  110, 8.00,  NULL, 1, 22),
    ('strawberry', 'Strawberry',    ARRAY[0, 1], 80,  70,  12.00, 6.00, 5, 35),
    ('corn',       'Corn',          ARRAY[1, 2], 65,  95,  18.00, 8.00, 4, 42),
    ('cabbage',    'Drum Cabbage',  ARRAY[0, 2], 50,  220, 16.00, NULL, 1, 40),
    ('cucumber',   'Cucumber',      ARRAY[0],    40,  60,  10.00, 6.00, 4, 28),
    ('tomato',     'Tomato',        ARRAY[1],    45,  55,  10.00, 5.00, 5, 30),
    ('melon',      'Pond Melon',    ARRAY[1],    100, 310, 28.00, NULL, 1, 75),
    ('carrot',     'Carrot',        ARRAY[0, 2], 15,  40,  4.00,  NULL, 1, 12),
    ('pumpkin',    'Hearth Gourd',  ARRAY[2],    95,  360, 36.00, NULL, 1, 95),
    ('radish',     'Frost Radish',  ARRAY[3],    30,  80,  6.00,  NULL, 1, 18),
    ('kale',       'Winter Kale',   ARRAY[3],    50,  65,  12.00, 6.00, 4, 32)
ON CONFLICT (id) DO NOTHING;
