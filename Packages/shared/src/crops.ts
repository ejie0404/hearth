export interface CropDefinition {
  id: string;
  name: string;
  seedPrice: number;
  sellPrice: number;
  growthHours: number;
  regrowHours?: number;
  maxPicks?: number;
  seasons: number[];
  baseSeasonPoints: number;
}

export const CROPS: Record<string, CropDefinition> = {
  turnip: { id: "turnip", name: "Turnip", seedPrice: 20, sellPrice: 60, growthHours: 3, seasons: [0], baseSeasonPoints: 10 },
  potato: { id: "potato", name: "Potato", seedPrice: 30, sellPrice: 110, growthHours: 8, seasons: [0], baseSeasonPoints: 22 },
  strawberry: { id: "strawberry", name: "Strawberry", seedPrice: 80, sellPrice: 70, growthHours: 12, regrowHours: 6, maxPicks: 5, seasons: [0, 1], baseSeasonPoints: 35 },
  corn: { id: "corn", name: "Corn", seedPrice: 65, sellPrice: 95, growthHours: 18, regrowHours: 8, maxPicks: 4, seasons: [1, 2], baseSeasonPoints: 42 },
  cabbage: { id: "cabbage", name: "Cabbage", seedPrice: 50, sellPrice: 220, growthHours: 16, seasons: [0, 2], baseSeasonPoints: 40 },
  cucumber: { id: "cucumber", name: "Cucumber", seedPrice: 40, sellPrice: 60, growthHours: 10, regrowHours: 6, maxPicks: 4, seasons: [0], baseSeasonPoints: 28 },
  tomato: { id: "tomato", name: "Tomato", seedPrice: 45, sellPrice: 55, growthHours: 10, regrowHours: 5, maxPicks: 5, seasons: [1], baseSeasonPoints: 30 },
  melon: { id: "melon", name: "Melon", seedPrice: 100, sellPrice: 310, growthHours: 28, seasons: [1], baseSeasonPoints: 75 },
  carrot: { id: "carrot", name: "Carrot", seedPrice: 15, sellPrice: 40, growthHours: 4, seasons: [0, 2], baseSeasonPoints: 12 },
  pumpkin: { id: "pumpkin", name: "Pumpkin", seedPrice: 95, sellPrice: 360, growthHours: 36, seasons: [2], baseSeasonPoints: 95 },
  radish: { id: "radish", name: "Frost Radish", seedPrice: 30, sellPrice: 80, growthHours: 6, seasons: [3], baseSeasonPoints: 18 },
  kale: { id: "kale", name: "Winter Kale", seedPrice: 50, sellPrice: 65, growthHours: 12, regrowHours: 6, maxPicks: 4, seasons: [3], baseSeasonPoints: 32 },
};

export const SEED_ORDER = Object.keys(CROPS);
