import { CROPS, ITEMS, SEASON_NAMES, STACK_MAX, type BagSlot } from "@hearthroot/shared";

export type BagCategory = "all" | "seeds" | "crops_food" | "ores_gems" | "crafted_forage";

const CATEGORY_ORDER: Record<Exclude<BagCategory, "all">, number> = {
  seeds: 0,
  crops_food: 1,
  ores_gems: 2,
  crafted_forage: 3,
};

const CATEGORY_LABELS: Record<Exclude<BagCategory, "all">, string> = {
  seeds: "Seeds",
  crops_food: "Crops & Food",
  ores_gems: "Ores & Gems",
  crafted_forage: "Crafted & Forage",
};

export function categorizeBagItem(itemId: string): Exclude<BagCategory, "all"> {
  if (itemId.startsWith("seed:")) return "seeds";
  if (
    itemId.startsWith("ore-") ||
    itemId.startsWith("bar-") ||
    itemId === "diamond"
  ) {
    return "ores_gems";
  }
  const item = ITEMS[itemId];
  if (
    Boolean(item?.use?.stamina) ||
    Boolean(CROPS[itemId]) ||
    itemId === "egg" ||
    itemId === "fresh-milk" ||
    itemId === "gold-milk" ||
    itemId.startsWith("fish-")
  ) {
    return "crops_food";
  }
  return "crafted_forage";
}

export function bagItemDisplayName(itemId: string): string {
  if (itemId.startsWith("seed:")) {
    const cropId = itemId.slice(5);
    return `${CROPS[cropId]?.name || cropId} Seeds`;
  }
  return ITEMS[itemId]?.label || itemId;
}

export function describeBagItem(itemId: string): {
  name: string;
  categoryLabel: string;
  summary: string;
  usageHint: string;
} {
  const cat = categorizeBagItem(itemId);
  const categoryLabel = CATEGORY_LABELS[cat];

  if (itemId.startsWith("seed:")) {
    const cropId = itemId.slice(5);
    const crop = CROPS[cropId];
    const name = `${crop?.name || cropId} Seeds`;
    if (!crop) {
      return {
        name,
        categoryLabel,
        summary: "Seasonal farm seed packet.",
        usageHint: "Equip and press E or Space on tilled soil to plant.",
      };
    }
    const seasons = crop.seasons.map((s) => SEASON_NAMES[s] || `S${s}`).join(", ");
    const regrow = crop.regrowHours ? ` · Regrows every ${crop.regrowHours}h` : "";
    return {
      name,
      categoryLabel,
      summary: `Grows in ${seasons} · Matures in ${crop.growthHours}h · Sells for ${crop.sellPrice} G${regrow}.`,
      usageHint: "Select Seed tool [7], till soil with Hoe [1], then press E to plant.",
    };
  }

  const item = ITEMS[itemId];
  const name = item?.label || itemId;

  if (item?.use?.stamina) {
    return {
      name,
      categoryLabel,
      summary: `Restores +${item.use.stamina} Stamina when eaten. Valued at ${item.price} G.`,
      usageHint: "Eat directly for Stamina, hold with E, trade on the Market, or gift to villagers.",
    };
  }
  if (item?.place === "sprinkler") {
    const reach = itemId === "sprinkler-gold" ? "5×5 area" : itemId === "sprinkler-silver" ? "8 surrounding tiles" : "4 adjacent tiles";
    return {
      name,
      categoryLabel,
      summary: `Automated irrigation unit that waters the ${reach} in 6h windows.`,
      usageHint: "Hold it and press E on open farm soil to place; retrieve anytime with Hammer [5].",
    };
  }
  if (item?.place === "compost") {
    return {
      name,
      categoryLabel,
      summary: "Organic soil conditioner that accelerates crop growth by 33%.",
      usageHint: "Hold it and press E on tilled farm soil before or while growing.",
    };
  }
  if (itemId.startsWith("jewel-")) {
    return {
      name,
      categoryLabel,
      summary:
        itemId === "jewel-diamond"
          ? "Fine heirloom ring loved by every villager (+2♥ bonus & marriage proposal)."
          : "Crafted silver keepsake ring loved by villagers (also unlocks proposal at 8♥).",
      usageHint: "Hold and gift to a villager with E, or propose when dating at 8+ hearts.",
    };
  }
  if (itemId.startsWith("ore-")) {
    return {
      name,
      categoryLabel,
      summary: `Raw mineral ore mined from Old Mine strata (${item?.price || 20} G base value).`,
      usageHint: "Smelt 3 ore + 1 Wood into a metal Bar at Bram's Smithy Forge, or sell directly to Bram.",
    };
  }
  if (itemId.startsWith("bar-") || itemId === "diamond") {
    return {
      name,
      categoryLabel,
      summary: `Refined precious crafting material (${item?.price || 80} G value).`,
      usageHint: "Used to upgrade tools at Bram's Smithy, expand your Farmhouse, craft at Workbench, or sell to Bram.",
    };
  }
  if (itemId.startsWith("fish-")) {
    return {
      name,
      categoryLabel,
      summary: `Fresh catch worth ${item?.price || 50} G (+20 G bonus with Captain Finn at the Harbor).`,
      usageHint: "Sell to Captain Finn at the South Beach/Harbor for a +20 G dock bonus, or trade on the P2P Market!",
    };
  }
  if (itemId === "egg" || itemId === "fresh-milk" || itemId === "gold-milk" || itemId === "truffle") {
    return {
      name,
      categoryLabel,
      summary: `Fresh ranch produce valued at ${item?.price || 50} G.`,
      usageHint: "Sell to Henrietta at the Poultry & Barn shop, trade on the P2P Market, or gift to villagers with E.",
    };
  }
  if (CROPS[itemId]) {
    return {
      name,
      categoryLabel,
      summary: `Fresh farm harvest valued at ${item?.price || CROPS[itemId].sellPrice} G.`,
      usageHint: "Sell to Mei at her Seed Stall in Brindlewick, trade on the P2P Market, or gift to neighbors.",
    };
  }
  return {
    name,
    categoryLabel,
    summary: item?.price ? `Town / wild resource valued at ${item.price} G.` : "Useful homestead item.",
    usageHint: "Hold to carry, sell to town shopkeepers, trade on the P2P Market, or gift to villagers with E.",
  };
}

export function sortAndMergeBagSlots(slots: BagSlot[]): BagSlot[] {
  const totals = new Map<string, number>();
  for (const s of slots) {
    if (!s.id || s.qty <= 0) continue;
    totals.set(s.id, (totals.get(s.id) || 0) + s.qty);
  }

  const ids = [...totals.keys()].sort((a, b) => {
    const ca = CATEGORY_ORDER[categorizeBagItem(a)];
    const cb = CATEGORY_ORDER[categorizeBagItem(b)];
    if (ca !== cb) return ca - cb;
    return bagItemDisplayName(a).localeCompare(bagItemDisplayName(b));
  });

  const sorted: BagSlot[] = [];
  for (const id of ids) {
    let rem = totals.get(id) || 0;
    while (rem > 0) {
      const chunk = Math.min(rem, STACK_MAX);
      sorted.push({ id, qty: chunk });
      rem -= chunk;
    }
  }
  return sorted;
}
