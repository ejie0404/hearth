/* Hearthcroft 2D — 18 Accessible Building Interiors, Library Books & 16-bit Interior Renderer.
   Loaded right before game.js; defines globals INTERIOR_ZONES, LIBRARY_BOOKS,
   drawInteriorBackground, and drawInteriorFurniture, plus CommonJS export for Node checks. */

const INTERIOR_SPECS = [
  {
    id: "int_farmhouse",
    name: "Wickstead Farmhouse",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "farm", rtx: 7, rty: 8,
    floorStyle: "wood-warm", wallStyle: "plaster",
    residents: "Your Home",
    furniture: [
      { tx: 6, ty: 7, w: 3, h: 2, kind: "rug-floral", solid: false },
      { tx: 2, ty: 3, w: 2, h: 2, kind: "bed-single", solid: true, sleep: true, label: "Your Bed" },
      { tx: 4, ty: 2, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Farm Almanac", inspect: "Your dog-eared farming almanac sits neatly beside the bed." },
      { tx: 7, ty: 2, w: 2, h: 1, kind: "fireplace", solid: true, label: "Hearth Fireplace", inspect: "A crackling hearth keeps the farmhouse cozy through every season." },
      { tx: 10, ty: 2, w: 1, h: 1, kind: "stew-pot", solid: true, label: "Simmering Hearth Pot", inspect: "A hearty vegetable pot bubbles gently beside the farmhouse range." },
      { tx: 11, ty: 2, w: 3, h: 1, kind: "kitchen", solid: true, label: "Farmhouse Kitchen", inspect: "Copper pots gleam above the cast-iron range." },
      { tx: 14, ty: 2, w: 1, h: 1, kind: "flower-vase", solid: true, label: "Wildflower Vase", inspect: "Fresh valley blooms brighten the kitchen corner." },
      { tx: 2, ty: 7, w: 1, h: 1, kind: "tv", solid: true, label: "Weather & News TV", inspect: "Soft static hums over the valley weather broadcast." },
      { tx: 10, ty: 7, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
      { tx: 11, ty: 7, w: 2, h: 1, kind: "table", solid: true, label: "Dining Table", inspect: "A sturdy oak table set with a warm mug of tea." },
      { tx: 13, ty: 7, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
      { tx: 2, ty: 10, w: 2, h: 1, kind: "desk", solid: true, label: "Farm Ledger Desk", inspect: "Your neat tallies of seeds planted and crates shipped." },
      { tx: 4, ty: 10, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
    ],
  },
  {
    id: "int_barn",
    name: "Livestock Barn",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "farm", rtx: 27, rty: 6,
    floorStyle: "barn-hay", wallStyle: "timber",
    residents: "Daisy & Maple's Barn",
    furniture: [
      { tx: 2, ty: 3, w: 3, h: 1, kind: "feed-trough", solid: true, label: "Cow Feed Trough", inspect: "Sweet golden fodder stacked high for Daisy and Maple." },
      { tx: 6, ty: 2, w: 2, h: 1, kind: "workbench-in", solid: true, label: "Grooming Bench", inspect: "Brushes, milk pails, and clean linen towels hang ready." },
      { tx: 11, ty: 3, w: 3, h: 1, kind: "feed-trough", solid: true, label: "Barn Feed Trough", inspect: "Freshly cut clover and hay fill the oak trough." },
      { tx: 14, ty: 2, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Fresh Water Cask", inspect: "Cool well water kept fresh for thirsty cattle." },
      { tx: 2, ty: 7, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Hay Bales", inspect: "Dry, fragrant hay bales piled cleanly along the stall." },
      { tx: 12, ty: 7, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Bedding Straw", inspect: "Soft golden straw ready for evening bedding." },
    ],
  },
  {
    id: "int_coop",
    name: "Chicken Coop",
    w: 14, h: 12, mx: 7, ix: 7, iy: 10,
    to: "farm", rtx: 34, rty: 6,
    floorStyle: "barn-hay", wallStyle: "wood",
    residents: "Farm Hens' Coop",
    furniture: [
      { tx: 2, ty: 2, w: 2, h: 1, kind: "nest-box", solid: true, label: "Cozy Nesting Boxes", inspect: "Warm cedar cubbies lined with soft straw for laying hens." },
      { tx: 5, ty: 2, w: 2, h: 1, kind: "nest-box", solid: true, label: "Roost Nesting Boxes", inspect: "A few stray feathers drift inside the straw-lined nests." },
      { tx: 9, ty: 2, w: 2, h: 1, kind: "nest-box", solid: true, label: "Incubator Nook", inspect: "A snug corner kept warm by a shielded lantern." },
      { tx: 2, ty: 6, w: 3, h: 1, kind: "feed-trough", solid: true, label: "Poultry Feed Trough", inspect: "Cracked corn and grain scattered evenly in the trough." },
      { tx: 10, ty: 6, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Golden Straw Bale", inspect: "Clean dry straw bundled neatly by the wall." },
      { tx: 10, ty: 9, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Extra Bedding", inspect: "Spare straw for frosty mornings." },
    ],
  },
  {
    id: "int_pigpen",
    name: "Pigsty Barn",
    subtitle: "Truffle Pen & Warm Straw Sty",
    w: 14, h: 12, mx: 6, ix: 7, iy: 10,
    to: "farm", rtx: 6, rty: 23,
    floorStyle: "pigsty-straw", wallStyle: "barn",
    residents: "Truffles & Farm Pigs",
    furniture: [
      { tx: 9, ty: 4, w: 3, h: 2, kind: "mud-bath", solid: false, label: "Warm Mud Wallow", inspect: "Soft damp clay mud where Truffles loves to cool off after rooting for truffles." },
      { tx: 2, ty: 2, w: 3, h: 1, kind: "feed-trough", solid: true, label: "Pigsty Feed Trough", inspect: "Steamed sweet potatoes, acorns, and warm grain mash for hungry pigs." },
      { tx: 6, ty: 2, w: 2, h: 1, kind: "pig-plaque", solid: true, label: "Truffle Hunter Board", inspect: "Prize Truffles Dug: Rooted from damp oak soil each well-fed morning!" },
      { tx: 9, ty: 2, w: 2, h: 1, kind: "quench-trough", solid: true, label: "Pigsty Water Trough", inspect: "Cool clear spring water kept topped up for the pigs." },
      { tx: 1, ty: 4, w: 1, h: 3, kind: "stall-rail-v", solid: true, label: "Timber Pen Divider", inspect: "Stout oak rails rubbed smooth by stout snouts." },
      { tx: 2, ty: 8, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Straw Bedding Bales", inspect: "Fresh golden straw bundled neatly for cozy sleeping mounds." },
      { tx: 10, ty: 8, w: 2, h: 1, kind: "truffle-crate", solid: true, label: "Rooted Truffle & Turnip Basket", inspect: "Fragrant black truffles, crisp turnips, and woodland acorns gathered in the pen." },
      { tx: 1, ty: 9, w: 1, h: 1, kind: "feed-sacks", solid: true, label: "Acorn & Grain Sacks", inspect: "Burlap feed sacks tied neatly beside the sty gate." },
    ],
  },
  {
    id: "int_stable",
    name: "Horse Ranch Stable",
    subtitle: "Timber Horse Stalls & Golden Hay Barn",
    noWindows: true,
    w: 16, h: 13, mx: 7, ix: 8, iy: 11,
    defaultSpawn: { x: 8 * 16, y: 11 * 16 },
    exits: [
      { x0: 7, y0: 12, x1: 8, y1: 12, to: "farm", spawnX: 35 * 16 + 8, spawnY: 24 * 16 + 8, dir: "down" },
    ],
    floorStyle: "stable-aisle", wallStyle: "barn",
    floorDark: "#8c6239", floorLight: "#a37446",
    residents: "Chestnut & Ranch Horses",
    furniture: [
      // West Horse Stall (tx=1..5, ty=2..7; Chestnut roams x:34..74, y:64..96)
      { tx: 1, ty: 2, w: 2, h: 1, kind: "feed-trough", solid: true, label: "West Stall Hay Manger", inspect: "Sweet timothy hay piled fresh for Chestnut and your ranch horses." },
      { tx: 3, ty: 2, w: 1, h: 1, kind: "quench-trough", solid: true, label: "West Water Trough", inspect: "Cool spring water kept fresh for thirsty horses." },
      { tx: 4, ty: 2, w: 1, h: 1, kind: "hay-stack", solid: true, label: "West Stall Hay Bale", inspect: "Golden meadow hay stacked right beside the manger." },
      { tx: 2, ty: 4, w: 2, h: 2, kind: "hay-pile", solid: false },
      { tx: 5, ty: 2, w: 1, h: 2, kind: "stall-rail-v", solid: true, label: "West Stall Divider", inspect: "Sturdy oak stall partition rails." },
      { tx: 1, ty: 7, w: 2, h: 1, kind: "stall-wall-h", solid: true, label: "West Horse Stall Wall", inspect: "Heavy oak kickboards and wrought-iron stall bars." },
      { tx: 3, ty: 7, w: 2, h: 1, kind: "horse-stall-door", solid: true, label: "West Horse Stall Door", inspect: "Cross-braced oak Dutch horse stall door with iron hinges and brass latch." },
      { tx: 5, ty: 7, w: 1, h: 1, kind: "stall-rail-v", solid: true, label: "West Stall Gate Post", inspect: "Heavy corner post anchoring the horse stall gate." },

      // Center Rear Wall (tx=6..9, ty=2)
      { tx: 6, ty: 2, w: 1, h: 1, kind: "horseshoe-plaque", solid: true, label: "Lucky Horseshoe", inspect: "A burnished iron horseshoe nailed up for good trail luck." },
      { tx: 7, ty: 2, w: 2, h: 1, kind: "hay-stack", solid: true, label: "Reserve Golden Hay Stack", inspect: "Tall stacked bales of sun-cured timothy hay ready for feeding." },
      { tx: 9, ty: 2, w: 1, h: 1, kind: "horseshoe-plaque", solid: true, label: "Ranch Horseshoe", inspect: "A polished ranch horseshoe hanging beside the hay stack." },

      // East Horse Stall (tx=10..14, ty=2..7; second horse roams x:182..224, y:64..96)
      { tx: 11, ty: 2, w: 1, h: 1, kind: "hay-stack", solid: true, label: "East Stall Hay Bale", inspect: "Fresh golden clover hay stacked inside the east stall." },
      { tx: 12, ty: 2, w: 1, h: 1, kind: "quench-trough", solid: true, label: "East Water Trough", inspect: "Clean trough water topped up each morning." },
      { tx: 13, ty: 2, w: 2, h: 1, kind: "feed-trough", solid: true, label: "East Stall Hay Manger", inspect: "Golden clover hay waiting in the east stall manger." },
      { tx: 12, ty: 4, w: 2, h: 2, kind: "hay-pile", solid: false },
      { tx: 10, ty: 2, w: 1, h: 2, kind: "stall-rail-v", solid: true, label: "East Stall Divider", inspect: "Sturdy oak stall partition rails." },
      { tx: 10, ty: 7, w: 1, h: 1, kind: "stall-rail-v", solid: true, label: "East Stall Gate Post", inspect: "Heavy corner post anchoring the east horse stall gate." },
      { tx: 11, ty: 7, w: 2, h: 1, kind: "horse-stall-door", solid: true, label: "East Horse Stall Door", inspect: "Cross-braced oak Dutch horse stall door with iron hinges and brass latch." },
      { tx: 13, ty: 7, w: 2, h: 1, kind: "stall-wall-h", solid: true, label: "East Horse Stall Wall", inspect: "Heavy oak kickboards and wrought-iron stall bars." },

      // Front Barn Hay Bays (ty=9..10)
      { tx: 1, ty: 9, w: 2, h: 1, kind: "hay-stack", solid: true, label: "Golden Hay Bales", inspect: "Stacked golden hay bales tied tightly with barn twine." },
      { tx: 3, ty: 9, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Loose Hay Bin", inspect: "Sweet meadow hay ready to pitch into the horse stalls." },
      { tx: 1, ty: 10, w: 2, h: 1, kind: "hay-pile", solid: false },
      { tx: 11, ty: 9, w: 2, h: 1, kind: "crate-hay", solid: true, label: "Loose Hay Bin", inspect: "Fragrant golden straw for bedding down the stalls." },
      { tx: 13, ty: 9, w: 2, h: 1, kind: "hay-stack", solid: true, label: "Golden Hay Bales", inspect: "Tall stacked bales of golden pasture hay." },
      { tx: 13, ty: 10, w: 2, h: 1, kind: "hay-pile", solid: false },
    ],
  },
  {
    id: "int_elders",
    name: "Elders' Rose Cottage",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "town_east", rtx: 6, rty: 22,
    floorStyle: "wood-warm", wallStyle: "plaster",
    residents: "Grandpa Arthur, Grandma Evelyn & Rosie",
    furniture: [
      { tx: 6, ty: 6, w: 4, h: 3, kind: "rug-floral", solid: false },
      { tx: 2, ty: 3, w: 3, h: 2, kind: "bed-double", solid: true, label: "Arthur & Evelyn's Bed" },
      { tx: 7, ty: 2, w: 2, h: 1, kind: "fireplace", solid: true, label: "Rosewood Hearth", inspect: "Pressed roses and old family portraits line the mantel." },
      { tx: 13, ty: 3, w: 2, h: 2, kind: "bed-kid", solid: true, label: "Rosie's Bed" },
      { tx: 6, ty: 4, w: 1, h: 1, kind: "chair-rock", facing: "right", solid: true, label: "Evelyn's Rocking Chair" },
      { tx: 9, ty: 4, w: 1, h: 1, kind: "chair-rock", facing: "left", solid: true, label: "Arthur's Rocking Chair" },
      { tx: 6, ty: 7, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
      { tx: 7, ty: 7, w: 2, h: 1, kind: "table", solid: true, label: "Family Tea Table" },
      { tx: 9, ty: 7, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
      { tx: 2, ty: 9, w: 3, h: 1, kind: "kitchen", solid: true, label: "Grandma's Stove" },
      { tx: 13, ty: 9, w: 1, h: 1, kind: "flower-vase", solid: true, label: "Fresh Roses" },
    ],
  },
  {
    id: "int_willow",
    name: "Willow Cottage",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "town_east", rtx: 18, rty: 22,
    floorStyle: "wood-warm", wallStyle: "wood",
    residents: "Willa & Marisol",
    furniture: [
      { tx: 6, ty: 6, w: 4, h: 3, kind: "rug-floral", solid: false },
      { tx: 2, ty: 2, w: 2, h: 1, kind: "apothecary", solid: true, label: "Dried Herbs Cabinet", inspect: "Bundles of lavender, chamomile, and mint dry in neat rows." },
      { tx: 4, ty: 2, w: 2, h: 1, kind: "hanging-herbs", solid: true, label: "Suspended Herb Bundles", inspect: "Fragrant sprigs of sage and lavender hung from a cedar beam." },
      { tx: 6, ty: 2, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Pressed Flowers & Journals", inspect: "Willa's botanical sketchbooks beside Marisol's sea logs." },
      { tx: 11, ty: 2, w: 3, h: 1, kind: "kitchen", solid: true, label: "Spice & Tea Counter", inspect: "Aromatic foreign spices brought in from across the sea." },
      { tx: 2, ty: 6, w: 2, h: 2, kind: "bed-single", solid: true, label: "Willa's Bed" },
      { tx: 13, ty: 6, w: 2, h: 2, kind: "bed-single", solid: true, label: "Marisol's Guest Bed" },
      { tx: 6, ty: 7, w: 1, h: 1, kind: "flower-vase", solid: true },
      { tx: 7, ty: 7, w: 2, h: 1, kind: "table", solid: true, label: "Herbalist Table" },
      { tx: 9, ty: 7, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
    ],
  },
  {
    id: "int_stargazer",
    name: "Stargazer Cottage",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "forest", rtx: 31, rty: 9,
    floorStyle: "wood-dark", wallStyle: "stone",
    residents: "Sable & Nana Agnes",
    furniture: [
      { tx: 6, ty: 7, w: 4, h: 3, kind: "rug-red", solid: false },
      { tx: 2, ty: 2, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Valley Almanac Archive", inspect: "Nana Agnes's handwritten rain and frost forecasts." },
      { tx: 9, ty: 2, w: 2, h: 1, kind: "fireplace", solid: true, label: "Warm Stone Hearth" },
      { tx: 12, ty: 2, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Star Charts & Sky Lore", inspect: "Maps of constellations sketched in silver ink." },
      { tx: 7, ty: 3, w: 1, h: 1, kind: "telescope", solid: true, label: "Brass Telescope", inspect: "A polished brass refractor aimed toward the Pinewood canopy." },
      { tx: 5, ty: 6, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
      { tx: 6, ty: 6, w: 2, h: 1, kind: "table", solid: true, label: "Star Map Table", inspect: "A parchment chart of this season's night sky lies open." },
      { tx: 2, ty: 9, w: 2, h: 2, kind: "bed-single", solid: true, label: "Sable's Bed" },
      { tx: 13, ty: 9, w: 2, h: 2, kind: "bed-single", solid: true, label: "Nana Agnes's Bed" },
    ],
  },
  {
    id: "int_boathouse",
    name: "Harbor Boathouse",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "harbor", rtx: 8, rty: 11,
    floorStyle: "wood-dark", wallStyle: "wood",
    residents: "Captain Finn & Sammy",
    furniture: [
      { tx: 2, ty: 3, w: 2, h: 2, kind: "bed-single", solid: true, label: "Captain Finn's Bunk" },
      { tx: 7, ty: 3, w: 1, h: 1, kind: "ship-wheel", solid: true, label: "Brigantine Helm Wheel", inspect: "Carved mahogany from Finn's old merchant cutter." },
      { tx: 9, ty: 2, w: 2, h: 1, kind: "display-case", solid: true, label: "Nautical Compass & Shells", inspect: "Pearlescent shells and a tarnished brass sextant." },
      { tx: 13, ty: 3, w: 2, h: 2, kind: "bed-kid", solid: true, label: "Sammy's Bunk" },
      { tx: 2, ty: 7, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Salted Bait Barrel" },
      { tx: 5, ty: 7, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
      { tx: 6, ty: 7, w: 2, h: 1, kind: "table", solid: true, label: "Sea Chart Table", inspect: "Marked with Breezy Harbor's best trout and bream shoals." },
      { tx: 8, ty: 7, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
      { tx: 12, ty: 9, w: 2, h: 1, kind: "kitchen", solid: true, label: "Galley Stove" },
    ],
  },
  {
    id: "int_garrick",
    name: "Cliffside Miner Cottage",
    w: 16, h: 13, mx: 8, ix: 8, iy: 11,
    to: "harbor", rtx: 31, rty: 11,
    floorStyle: "stone-flag", wallStyle: "stone",
    residents: "Old Garrick",
    furniture: [
      { tx: 2, ty: 2, w: 2, h: 1, kind: "display-case", solid: true, label: "Mineral & Gem Collection", inspect: "Gleaming raw silver, gold nuggets, and a blue diamond shard." },
      { tx: 7, ty: 2, w: 2, h: 1, kind: "fireplace", solid: true, label: "Stone Hearth" },
      { tx: 11, ty: 2, w: 3, h: 1, kind: "workbench-in", solid: true, label: "Ore Assay Bench", inspect: "Old pickaxes, brass scales, and dusty lantern oil." },
      { tx: 6, ty: 5, w: 1, h: 1, kind: "chair-rock", facing: "right", solid: true, label: "Garrick's Rocker" },
      { tx: 2, ty: 7, w: 2, h: 2, kind: "bed-single", solid: true, label: "Garrick's Bed" },
      { tx: 10, ty: 7, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
      { tx: 11, ty: 7, w: 2, h: 1, kind: "table", solid: true, label: "Timber Table" },
      { tx: 13, ty: 10, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Mine Shaft Logs", inspect: "Charts marking vein depths down past Floor 20." },
    ],
  },
];

// Declarative backyard doors for every house/building that has a walkable backyard behind it.
// (Winery uses a dedicated right-side door in interiors/winery.js leading straight into its vineyard.)
const BACKYARD_DOOR_SPECS = {
  int_farmhouse: { bx: 6, to: "farm", sx: 7, sy: 4 },
  int_grocery: { bx: 9, to: "town", sx: 6, sy: 4 },
  int_inn: { bx: 10, to: "town", sx: 29, sy: 4 },
  int_bakery: { bx: 9, to: "town", sx: 29, sy: 17 },
  int_clinic: { bx: 9, to: "town_north", sx: 7, sy: 4 },
  int_library: { bx: 8, to: "town_north", sx: 30, sy: 4 },
  int_smithy: { bx: 9, to: "town_north", sx: 7, sy: 16 },
  int_carpenter: { bx: 9, to: "town_north", sx: 30, sy: 16 },
  int_poultry: { bx: 9, to: "town_east", sx: 6, sy: 4 },
  int_elders: { bx: 9, to: "town_east", sx: 6, sy: 18 },
  int_willow: { bx: 9, to: "town_east", sx: 18, sy: 18 },
  int_craftsmen: { bx: 9, to: "town_east", sx: 30, sy: 18 },
  int_stargazer: { bx: 7, to: "forest", sx: 31, sy: 5 },
  int_boathouse: { bx: 7, to: "harbor", sx: 8, sy: 7 },
  int_garrick: { bx: 6, to: "harbor", sx: 31, sy: 7 },
};

function buildInteriorZone(spec) {
  const { id, name, subtitle, w, h, mx, ix, iy, to, rtx, rty, floorStyle, wallStyle, floorDark, floorLight, residents, furniture, isBasement, noWindows, extraExits } = spec;
  const vx = Array.from({ length: h + 1 }, () => Array(w + 1).fill(2));
  const exits = Array.isArray(spec.exits)
    ? spec.exits.map((e) => ({ ...e }))
    : [
        {
          x0: mx,
          y0: h - 1,
          x1: mx,
          y1: h - 1,
          to,
          spawnX: rtx * 16 + 8,
          spawnY: rty * 16 + 8,
          dir: "down",
        },
        ...(extraExits || []).map((e) => ({ ...e })),
      ];
  const backDoor = BACKYARD_DOOR_SPECS[id];
  if (backDoor && !exits.some((e) => e.y0 === 1 && !String(e.to || "").startsWith("int_"))) {
    exits.push({
      x0: backDoor.bx,
      y0: 1,
      x1: backDoor.bx,
      y1: 1,
      to: backDoor.to,
      spawnX: backDoor.sx * 16 + 8,
      spawnY: backDoor.sy * 16 + 8,
      dir: "up",
      isBackDoor: true,
      label: "Backyard",
    });
  }
  const bottomExit = exits.find((e) => e.y0 === h - 1);
  const hasBottomDoor = (mx !== null && mx !== undefined) || Boolean(bottomExit);
  const doorX0 = bottomExit ? bottomExit.x0 : mx;
  const doorX1 = bottomExit ? (bottomExit.x1 ?? bottomExit.x0) : mx;
  const isExitTile = (tx, ty) =>
    exits.some((e) => tx >= e.x0 && tx <= (e.x1 ?? e.x0) && ty >= e.y0 && ty <= (e.y1 ?? e.y0));
  const stone = Array.from({ length: h }, (_, ty) =>
    Array.from({ length: w }, (_, tx) => {
      if (isExitTile(tx, ty)) return false;
      return tx === 0 || tx === w - 1 || ty <= 1 || (ty === h - 1 && (!hasBottomDoor || tx < doorX0 || tx > doorX1));
    })
  );
  return {
    id,
    name,
    subtitle: subtitle || residents || "",
    isInterior: true,
    isBasement: Boolean(isBasement),
    noWindows: Boolean(noWindows),
    hasBottomDoor,
    width: w,
    height: h,
    floorStyle,
    wallStyle,
    floorDark,
    floorLight,
    residents,
    vx,
    stone,
    bridges: [],
    fieldBounds: null,
    objects: [],
    npcs: [],
    animals: [],
    exits,
    defaultSpawn: spec.defaultSpawn ? { ...spec.defaultSpawn } : { x: ix * 16 + 8, y: iy * 16 + 8 },
    furniture: furniture.map((item) => ({ ...item })),
  };
}

let MODULE_SPECS = typeof ESTABLISHMENT_SPECS !== "undefined" ? [...ESTABLISHMENT_SPECS] : [];
if (typeof require !== "undefined" && typeof module !== "undefined") {
  const names = ["grocery", "library", "smithy", "clinic", "poultry", "inn", "bakery", "winery", "townhall", "carpenter"];
  MODULE_SPECS = names.flatMap((n) => require(`./interiors/${n}.js`));
}

const INTERIOR_ZONES = {};
for (const spec of [...INTERIOR_SPECS, ...MODULE_SPECS]) {
  INTERIOR_ZONES[spec.id] = buildInteriorZone(spec);
}

const LIBRARY_BOOKS = [
  {
    title: "Almanac of Crops & Seasons",
    pages: [
      "Wickstead Hollow rotates cleanly through four seasons: Spring, Summer, Autumn, and Winter. Each season brings distinct sun, rain, and frost.",
      "Spring favors quick Turnips (3h), hearty Potatoes (8h), Cucumbers (10h, regrows), Carrots (4h), Cabbage (16h), and sweet Strawberries (12h, regrows into Summer).",
      "Summer warms the soil for Tomatoes (10h, regrows), Corn (18h, regrows into Autumn), and prized Melons (28h). Autumn crowns the harvest with Pumpkins (36h), Cabbage, Carrots, and late Corn.",
      "Winter chills the valley—only Frost Radish (6h) and Winter Kale (12h, regrows) sprout outdoors. Watering boosts growth +25% for 6 hours, while Compost cuts grow time dramatically!",
      "Harvest Moon (Every Friday): Silvery moonlight blankets Wickstead Hollow every Friday, boosting crop growth by +25% and granting +15% rare fish luck across river, pond, and harbor waters!",
    ],
  },
  {
    title: "Care of Cows & Happy Hens",
    pages: [
      "Visit your Livestock Barn, Chicken Coop, Pigsty Barn, and Horse Ranch Stable each morning! Animals thrive on daily affection, clean bedding, and full fodder troughs.",
      "Press E beside Daisy, Maple, and your hens, pigs, or horses every day to pet, groom, and collect produce. Happy cows yield Fresh Milk—and deeply loved cows can even produce prized Gold Milk!",
      "Keep every trough stocked with Fodder cut from tall grass using your Sickle (3), alongside Hoe (1), Watering Can (2), Axe (4), Hammer (5), Fishing Rod (6), and Seeds (7). Sell fresh Eggs and Milk at Meadowbrook Poultry, or cook and gift them!",
      "Horse Riding (H key): Once you own a Ranch Horse from Meadowbrook Livestock & Poultry, press H outdoors to mount and ride faster across farm paths, town streets, Pinewood Forest, and Breezy Harbor! Press H again to dismount before stepping indoors.",
      "Sunday Ranch Hours: Meadowbrook Livestock & Poultry is staffed seven days a week—Henrietta tends the counter Mon–Sat, and Theo keeps Sunday shifts (08:00–17:00) so Fodder and livestock are always within reach.",
    ],
  },
  {
    title: "Deep Delving in the Old Mine",
    pages: [
      "The Old Mine entrance lies carved into the north cliff wall of Pinewood Forest. Pack your Hammer (5) and plenty of stamina snacks or Herbal Tonics before descending.",
      "Smash cave rocks to uncover Bronze & Silver Ore (Floor 1+), Gold Ore (Floor 5+), Platinum Ore (Floor 10+), and glittering Diamonds deep below (Floor 15+).",
      "Craft a Miner's Lantern at your farm Workbench to push back the cavern gloom, and bring ore + Wood to Bram's Smithy to smelt bars, sell ores, or upgrade your tools from Basic all the way to Diamond!",
    ],
  },
  {
    title: "The Art of Gift-Giving",
    pages: [
      "Hold any harvest, fish, flower, cooked dish, or crafted ring in your hands and press E near a villager to offer a gift. Chatting daily builds quiet warmth; thoughtful gifts build lasting bonds.",
      "Every neighbor has favorites—Mei adores Strawberries and Spring Cosmos, Bram loves hearty Corn and rare Mine Ores, Captain Finn prizes Sea Bream and Herb-Baked Fish, and Sable treasures Moondrop Flowers and Diamonds.",
      "Upgrading to House Tier 2+ unlocks your Farmhouse Kitchen: brew 1/day Cottage Tea (+20 Stamina) and cook Farm Omelette, Mushroom Stew, and Herb-Baked Fish! Homemade meals make beloved gifts for almost everyone in Brindlewick.",
      "Remember birthdays! A loved or liked gift given on a villager's birthday counts for triple points. Reaching 4 hearts earns a heartfelt keepsake—and crafted Silver or Diamond Rings delight everyone!",
      "Harvest Festival (Every Saturday): All of Brindlewick celebrates together! Villager gifts and daily chats grant +25% friendship points, and every harvest or catch awards +5 bonus Season Points.",
    ],
  },
  {
    title: "Brindlewick Town Directory (All Homes & Shops)",
    pages: [
      "Wickstead Farm: Your Farmhouse (sleep in bed to rest & save; Tier 2+ unlocks the Farmhouse Kitchen for cooking & 1/day Cottage Tea, and Tier 3+ grants the Well-Rested bonus raising max stamina to 125!), Livestock Barn, Chicken Coop, Pigsty Barn, and Horse Ranch Stable. Press H outdoors once you own a horse to ride faster!",
      "Brindlewick Square (north & west): Two-story Brindlewick Grocery (Mei Mon–Sat; Grandpa Silas staffs the Sunday counter 08:00–18:00!), Town Hall (Johnny & Eleanor upstairs), Library (6 readable books; Clara & Lily upstairs), Bram's Blacksmith (with underground smelting basement B1!), and Brindlewick Clinic (Iris & Julian upstairs).",
      "South & East Town: Two-story Meadowbrook Livestock & Poultry (Henrietta Mon–Sat; Theo staffs the Sunday shift 08:00–17:00!), Rosewood Inn (Hana/Kenji & guest rooms upstairs), Sweet Hearth Bakery (Marta/Toby upstairs), Suncrest Winery (Corwin/Delphine upstairs), Oden's Woodshop, Timber & Iron Lodge (Bram & Oden's shared home), Elders' Rose Cottage, and Willow Cottage.",
      "Breezy Harbor (south across the river): Harbor Boathouse (Captain Finn & Sammy) and Cliffside Miner Cottage (Old Garrick). Pinewood Forest (north): Sable & Nana Agnes's Stargazer Cottage, the Hot Spring, and the Old Mine.",
      "World Map (N) & Town Calendar (C): Press N anytime to open the World Map with the live Villager Locator to spot every neighbor's zone, and press C for the Town Calendar showing weekly rain forecasts, Harvest Moon & Harvest Festival events, and 7-day seasonal birthdays!",
    ],
  },
  {
    title: "Legends of Wickstead Hollow",
    pages: [
      "Old-timers say the first farmer of Wickstead Hollow guided lost travelers through winter fog using a bronze lantern hung beside the springhouse—a custom still honored at the farm workbench.",
      "Up in Pinewood Forest, steam from the Hot Spring rises even in midwinter snow. Stepping down the cedar deck into its steaming mineral waters steadily restores your Stamina as you soak.",
      "At Breezy Harbor, Captain Finn swears a Golden Carp the size of a rudder swims beneath the outer piers—and Sable's grandmother wrote that whoever tends the soil well makes the stars shine steadier overhead.",
    ],
  },
];

// --- 16-bit Interior Rendering Helpers ---

const OUTLINE = "#1c1420";

function hashTile(tx, ty) {
  let n = (tx * 374761393 + ty * 668265263) ^ 0x5bd1e995;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function drawWoodFloor(ctx, x, y, size, tx, ty, baseA, baseB, seam, knotColor) {
  ctx.fillStyle = (ty & 1) === 0 ? baseA : baseB;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = seam;
  for (let py = 8; py <= size; py += 8) {
    ctx.fillRect(x, y + py - 1, size, 1);
  }
  const offset = (ty % 2) * 16 + ((tx * 7) % 10);
  for (let row = 0; row < 4; row++) {
    const jx = (offset + row * 12) % size;
    ctx.fillRect(x + jx, y + row * 8, 1, 8);
  }
  const r = hashTile(tx, ty);
  if (r > 0.72) {
    ctx.fillStyle = knotColor;
    ctx.fillRect(x + Math.floor(r * 18) + 4, y + 3 + (tx % 3) * 8, 4, 2);
  }
}

function drawStoneFloor(ctx, x, y, size, tx, ty, shades, mortar, hi) {
  const half = size / 2;
  for (let sy = 0; sy < 2; sy++) {
    for (let sx = 0; sx < 2; sx++) {
      const r = hashTile(tx * 2 + sx, ty * 2 + sy);
      const col = shades[Math.floor(r * shades.length) % shades.length];
      const fx = x + sx * half;
      const fy = y + sy * half;
      ctx.fillStyle = col;
      ctx.fillRect(fx, fy, half, half);
      ctx.fillStyle = hi;
      ctx.fillRect(fx + 1, fy + 1, half - 3, 1);
      ctx.fillRect(fx + 1, fy + 1, 1, half - 3);
      ctx.fillStyle = mortar;
      ctx.fillRect(fx, fy + half - 1, half, 1);
      ctx.fillRect(fx + half - 1, fy, 1, half);
    }
  }
}

function drawInteriorFloorTile(ctx, style, tx, ty, TILE, z) {
  const x = tx * TILE;
  const y = ty * TILE;
  if (style === "wood-warm") {
    drawWoodFloor(ctx, x, y, TILE, tx, ty, "#c88f56", "#be844c", "#8f5b31", "#9b6639");
  } else if (style === "wood") {
    const light = (z && z.floorLight) || "#a37446";
    const dark = (z && z.floorDark) || "#8c6239";
    drawWoodFloor(ctx, x, y, TILE, tx, ty, light, dark, "#5c3b1e", "#6e4826");
  } else if (style === "wood-dark") {
    drawWoodFloor(ctx, x, y, TILE, tx, ty, "#7d5336", "#724a2e", "#4b2e1b", "#593822");
  } else if (style === "library-oak") {
    drawWoodFloor(ctx, x, y, TILE, tx, ty, "#915d36", "#84522e", "#56321a", "#a87145");
    if ((tx + ty) % 4 === 0) {
      ctx.fillStyle = "rgba(255, 224, 170, 0.08)";
      ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
    }
  } else if (style === "barn-hay") {
    drawWoodFloor(ctx, x, y, TILE, tx, ty, "#8f673e", "#835c36", "#583a20", "#694728");
    const r = hashTile(tx + 11, ty + 17);
    if (r > 0.42) {
      const sx = x + 4 + Math.floor(r * 16);
      const sy = y + 6 + Math.floor(((r * 97) % 1) * 18);
      ctx.fillStyle = "#dcb857";
      ctx.fillRect(sx, sy, 8, 2);
      ctx.fillRect(sx + 2, sy + 2, 6, 2);
      ctx.fillStyle = "#b58b32";
      ctx.fillRect(sx + 1, sy + 3, 5, 1);
    }
  } else if (style === "stable-aisle") {
    const r = hashTile(tx + 31, ty + 7);
    if (tx >= 6 && tx <= 9) {
      // Seamless packed-earth / sawdust center ranch walkway (no checkerboard or tile lines!)
      ctx.fillStyle = "#855e3a";
      ctx.fillRect(x, y, TILE, TILE);
      // Soft organic dirt mottling & hoof/wagon tracks (varying naturally across tiles without grid borders)
      const ox = Math.floor(r * 14);
      const oy = Math.floor(((r * 37) % 1) * 14);
      ctx.fillStyle = "#775231";
      ctx.fillRect(x + ox + 1, y + oy + 2, 7, 4);
      ctx.fillRect(x + ((ox + 13) % 20) + 2, y + ((oy + 17) % 20) + 2, 6, 3);
      ctx.fillStyle = "#946b44";
      ctx.fillRect(x + ((ox + 7) % 19) + 2, y + ((oy + 9) % 19) + 2, 6, 3);
      ctx.fillStyle = "#694729";
      ctx.fillRect(x + Math.floor(r * 18) + 3, y + 6, 3, 2);
      ctx.fillRect(x + 8 + ((tx * 7) % 14), y + 20, 4, 2);
      // Scattered golden hay wisps spilled along the stall edges
      if (tx === 6 || tx === 9 || r > 0.45) {
        const sx = x + 3 + Math.floor(((r * 67) % 1) * 16);
        const sy = y + 4 + Math.floor(((r * 29) % 1) * 20);
        ctx.fillStyle = "#dfb852";
        ctx.fillRect(sx, sy, 8, 2);
        ctx.fillStyle = "#f2d67c";
        ctx.fillRect(sx + 2, sy + 1, 5, 1);
      }
    } else if (ty <= 7) {
      // Warm barn planks richly bedded with golden hay/straw inside West & East stalls
      drawWoodFloor(ctx, x, y, TILE, tx, ty, "#9a713c", "#8c6533", "#5c3e1b", "#6e4b22");
      const sx = x + 2 + Math.floor(r * 10);
      const sy = y + 4 + Math.floor(((r * 53) % 1) * 14);
      ctx.fillStyle = "#b8892c";
      ctx.fillRect(sx - 1, sy + 1, 12, 4);
      ctx.fillRect(x + 3, y + 19, 11, 4);
      ctx.fillStyle = "#e6be4c";
      ctx.fillRect(sx, sy, 11, 3);
      ctx.fillRect(x + 4, y + 20, 10, 2);
      ctx.fillRect(x + 17, y + 11, 9, 2);
      ctx.fillStyle = "#f5dc84";
      ctx.fillRect(sx + 2, sy + 1, 7, 1);
      ctx.fillRect(x + 6, y + 20, 6, 1);
    } else {
      // Rough-sawn rustic timber planks in front hay-storage bays with stray hay wisps
      drawWoodFloor(ctx, x, y, TILE, tx, ty, "#78502e", "#6b4627", "#472c18", "#57371f");
      if (r > 0.35) {
        const sx = x + 4 + Math.floor(r * 14);
        const sy = y + 6 + Math.floor(((r * 73) % 1) * 16);
        ctx.fillStyle = "#dfb852";
        ctx.fillRect(sx, sy, 8, 2);
        ctx.fillStyle = "#f2d67c";
        ctx.fillRect(sx + 2, sy + 1, 4, 1);
      }
    }
  } else if (style === "pigsty-straw") {
    // Packed earthy barn planks generously sprinkled with fresh golden straw
    drawWoodFloor(ctx, x, y, TILE, tx, ty, "#7d5939", "#704f31", "#4c321c", "#5e3f25");
    const r = hashTile(tx + 19, ty + 43);
    if (r > 0.28) {
      const sx = x + 4 + Math.floor(r * 14);
      const sy = y + 5 + Math.floor(((r * 73) % 1) * 16);
      ctx.fillStyle = "#dfb958";
      ctx.fillRect(sx, sy, 9, 2);
      ctx.fillRect(sx + 2, sy + 2, 7, 2);
      ctx.fillStyle = "#b88d34";
      ctx.fillRect(sx + 1, sy + 3, 5, 1);
    }
  } else if (style === "clinic-tile") {
    const half = TILE / 2;
    for (let sy = 0; sy < 2; sy++) {
      for (let sx = 0; sx < 2; sx++) {
        const even = ((tx * 2 + sx) + (ty * 2 + sy)) % 2 === 0;
        ctx.fillStyle = even ? "#ede9dc" : "#c7ded3";
        ctx.fillRect(x + sx * half, y + sy * half, half, half);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(x + sx * half + 1, y + sy * half + 1, half - 2, 2);
        ctx.fillStyle = "#aeb6ae";
        ctx.fillRect(x + sx * half, y + sy * half + half - 1, half, 1);
        ctx.fillRect(x + sx * half + half - 1, y + sy * half, 1, half);
      }
    }
  } else if (style === "tile-market") {
    const half = TILE / 2;
    for (let sy = 0; sy < 2; sy++) {
      for (let sx = 0; sx < 2; sx++) {
        const even = ((tx * 2 + sx) + (ty * 2 + sy)) % 2 === 0;
        ctx.fillStyle = even ? "#f0e7d1" : "#c8d9bf";
        ctx.fillRect(x + sx * half, y + sy * half, half, half);
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(x + sx * half + 1, y + sy * half + 1, half - 2, 2);
        ctx.fillStyle = "#9da897";
        ctx.fillRect(x + sx * half, y + sy * half + half - 1, half, 1);
        ctx.fillRect(x + sx * half + half - 1, y + sy * half, 1, half);
      }
    }
  } else if (style === "tile-bakery") {
    const half = TILE / 2;
    for (let sy = 0; sy < 2; sy++) {
      for (let sx = 0; sx < 2; sx++) {
        const even = ((tx * 2 + sx) + (ty * 2 + sy)) % 2 === 0;
        ctx.fillStyle = even ? "#f4e6cf" : "#e3ba8d";
        ctx.fillRect(x + sx * half, y + sy * half, half, half);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.fillRect(x + sx * half + 1, y + sy * half + 1, half - 2, 2);
        ctx.fillStyle = "#b08960";
        ctx.fillRect(x + sx * half, y + sy * half + half - 1, half, 1);
        ctx.fillRect(x + sx * half + half - 1, y + sy * half, 1, half);
      }
    }
  } else if (style === "basement-stone") {
    drawStoneFloor(ctx, x, y, TILE, tx, ty, ["#47434f", "#3e3a46", "#504b59"], "#25222b", "#605a6b");
    if (hashTile(tx + 3, ty + 23) > 0.85) {
      ctx.fillStyle = "#6e6878";
      ctx.fillRect(x + 8, y + 10, 5, 3);
    }
  } else if (style === "wine-cellar") {
    drawStoneFloor(ctx, x, y, TILE, tx, ty, ["#645f6d", "#5a5563", "#6d6876"], "#3c3844", "#7b7584");
  } else {
    // "stone-flag" default
    drawStoneFloor(ctx, x, y, TILE, tx, ty, ["#918b85", "#837d78", "#9c9690"], "#57514c", "#aba49d");
  }
}

function drawInteriorWindow(ctx, wx, wy, TILE, now, isNight) {
  const w = TILE + 8;
  const h = TILE + 6;
  const x = Math.round(wx - 4);
  const y = Math.round(wy + 10);

  // Outer frame
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 2, y - 2, w + 4, h + 6);
  ctx.fillStyle = "#6c4327";
  ctx.fillRect(x, y, w, h);

  const gx = x + 3;
  const gy = y + 3;
  const gw = w - 6;
  const gh = h - 6;

  if (isNight) {
    ctx.fillStyle = "#1a2344";
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = "#26335e";
    ctx.fillRect(gx, gy + gh - 8, gw, 8);
    const pulse = 0.55 + 0.45 * Math.sin((now || 0) * 0.004 + wx * 0.1);
    ctx.fillStyle = `rgba(255, 232, 133, ${pulse.toFixed(2)})`;
    ctx.fillRect(gx + 5, gy + 5, 2, 2);
    ctx.fillRect(gx + gw - 8, gy + 9, 2, 2);
    ctx.fillRect(gx + 13, gy + 15, 2, 2);
  } else {
    ctx.fillStyle = "#8fd0f5";
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = "#bde7fc";
    ctx.fillRect(gx, gy + gh - 9, gw, 9);
    // Soft drifting cloud
    const drift = Math.floor(((now || 0) * 0.004 + wx) % 12);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(gx + 3 + (drift % 8), gy + 6, 10, 4);
    ctx.fillRect(gx + 5 + (drift % 8), gy + 4, 6, 2);
  }

  // Mullion crossbars & sill
  ctx.fillStyle = "#6c4327";
  ctx.fillRect(gx + Math.floor(gw / 2) - 1, gy, 2, gh);
  ctx.fillRect(gx, gy + Math.floor(gh / 2) - 1, gw, 2);
  ctx.fillStyle = "#a97144";
  ctx.fillRect(x - 2, y + h, w + 4, 4);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 2, y + h + 3, w + 4, 1);

  // Subtle sunlit floor cast during day
  if (!isNight) {
    ctx.fillStyle = "rgba(255, 245, 195, 0.14)";
    ctx.fillRect(gx - 2, gy + gh + 18, gw + 4, 22);
  }
}

function drawDoormat(ctx, mx, my, TILE, now) {
  const x = mx * TILE + 2;
  const y = my * TILE + 6;
  const w = TILE - 4;
  const h = TILE - 10;

  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "#b55a3a";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#d9924c";
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = "#8a3e25";
  ctx.fillRect(x + 6, y + 6, w - 12, h - 12);

  // Woven fringes
  ctx.fillStyle = "#e8cf9b";
  for (let fy = y + 2; fy < y + h - 1; fy += 4) {
    ctx.fillRect(x - 2, fy, 2, 2);
    ctx.fillRect(x + w, fy, 2, 2);
  }

  // Subtle exit arrow chevron
  const bob = Math.round(Math.sin((now || 0) * 0.005) * 1.5);
  const cx = mx * TILE + TILE / 2;
  const cy = my * TILE + 15 + bob;
  ctx.fillStyle = "#fff1c4";
  ctx.fillRect(cx - 4, cy, 8, 2);
  ctx.fillRect(cx - 2, cy + 2, 4, 2);
  ctx.fillRect(cx - 1, cy + 4, 2, 1);
}

function drawInteriorBackground(ctx, z, now, isNight, TILE) {
  const w = z.width;
  const h = z.height;
  const totalW = w * TILE;
  const totalH = h * TILE;
  const wallH = 2 * TILE;
  const exit = z.exits && z.exits[0];
  const hasDoor = z.hasBottomDoor !== false && exit && exit.y0 === h - 1;
  const mx0 = hasDoor ? exit.x0 : -1;
  const mx1 = hasDoor ? (exit.x1 ?? exit.x0) : -1;

  // Backdrop
  ctx.fillStyle = "#140f18";
  ctx.fillRect(0, 0, totalW, totalH);

  // 1. Interior Floor (1..w-2, 2..h-2) + optional Exit Mat tile(s)
  for (let ty = 2; ty <= h - 2; ty++) {
    for (let tx = 1; tx <= w - 2; tx++) {
      drawInteriorFloorTile(ctx, z.floorStyle || "wood-warm", tx, ty, TILE, z);
    }
  }
  if (hasDoor) {
    for (let dtx = mx0; dtx <= mx1; dtx++) {
      drawInteriorFloorTile(ctx, z.floorStyle || "wood-warm", dtx, h - 1, TILE, z);
    }
  }

  // 2. Top Interior Wall (ty = 0..1)
  const ws = z.wallStyle || "plaster";
  const innerX = TILE;
  const innerW = (w - 2) * TILE;

  if (ws === "stone" || ws === "basement") {
    const sA = ws === "basement" ? "#4e4957" : "#7b7780";
    const sB = ws === "basement" ? "#413d4a" : "#6c6872";
    const mortar = ws === "basement" ? "#26232d" : "#4b4852";
    for (let by = 0; by < wallH - 8; by += 14) {
      for (let bx = innerX; bx < innerX + innerW; bx += 24) {
        const shift = ((by / 14) % 2) * 12;
        const r = hashTile(bx, by);
        ctx.fillStyle = r > 0.5 ? sA : sB;
        ctx.fillRect(Math.max(innerX, bx - shift), by, Math.min(24, innerX + innerW - bx), 13);
        ctx.fillStyle = mortar;
        ctx.fillRect(innerX, by + 13, innerW, 1);
        ctx.fillRect(Math.max(innerX, bx - shift), by, 1, 14);
      }
    }
    ctx.fillStyle = ws === "basement" ? "#2e2a36" : "#5c3b24";
    ctx.fillRect(innerX, 0, innerW, 6);
    ctx.fillStyle = ws === "basement" ? "#332e3b" : "#4a301e";
    ctx.fillRect(innerX, wallH - 10, innerW, 10);
  } else if (ws === "timber" || ws === "barn") {
    for (let by = 0; by < wallH - 10; by += 10) {
      ctx.fillStyle = (by / 10) % 2 === 0 ? "#8d5a34" : "#7d4d2b";
      ctx.fillRect(innerX, by, innerW, 9);
      ctx.fillStyle = "#4e2d18";
      ctx.fillRect(innerX, by + 9, innerW, 1);
    }
    if (ws === "barn") {
      ctx.fillStyle = "#5c361d";
      for (let px = innerX; px < innerX + innerW; px += TILE * 2) {
        ctx.fillRect(px, 0, 4, wallH - 10);
      }
    }
    ctx.fillStyle = "#62391f";
    ctx.fillRect(innerX, wallH - 10, innerW, 10);
  } else if (ws === "clinic") {
    ctx.fillStyle = "#eaf2ec";
    ctx.fillRect(innerX, 0, innerW, wallH - 22);
    ctx.fillStyle = "#76a798";
    ctx.fillRect(innerX, wallH - 22, innerW, 22);
    ctx.fillStyle = "#f4f7f2";
    ctx.fillRect(innerX, wallH - 24, innerW, 3);
    ctx.fillStyle = "#567e72";
    for (let px = innerX + 8; px < innerX + innerW - 8; px += 24) {
      ctx.fillRect(px, wallH - 19, 16, 13);
    }
  } else if (ws === "wood") {
    ctx.fillStyle = "#9c673d";
    ctx.fillRect(innerX, 0, innerW, wallH - 10);
    ctx.fillStyle = "#7b4d2b";
    for (let px = innerX; px < innerX + innerW; px += 16) {
      ctx.fillRect(px, 0, 2, wallH - 10);
    }
    ctx.fillStyle = "#5c371d";
    ctx.fillRect(innerX, wallH - 10, innerW, 10);
  } else {
    // "plaster" default
    ctx.fillStyle = "#efe3cc";
    ctx.fillRect(innerX, 0, innerW, wallH - 22);
    ctx.fillStyle = "#e3d4b8";
    ctx.fillRect(innerX, 0, innerW, 5);
    // Wainscoting
    ctx.fillStyle = "#b37848";
    ctx.fillRect(innerX, wallH - 24, innerW, 3);
    ctx.fillStyle = "#935d36";
    ctx.fillRect(innerX, wallH - 21, innerW, 21);
    ctx.fillStyle = "#724425";
    for (let px = innerX + 6; px < innerX + innerW - 8; px += 20) {
      ctx.fillRect(px, wallH - 18, 12, 12);
    }
  }

  // Baseboard & wall shadow onto floor
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(innerX, wallH - 2, innerW, 2);
  ctx.fillStyle = "rgba(20, 14, 24, 0.2)";
  ctx.fillRect(innerX, wallH, innerW, 6);
  ctx.fillRect(innerX, wallH, 5, (h - 3) * TILE);

  // Paneled windows OR basement iron torches (no sky windows underground!)
  const rawWinXs = w >= 18
    ? [Math.floor(w * 0.22) * TILE, Math.floor(w * 0.5) * TILE - TILE / 2, Math.floor(w * 0.78) * TILE - TILE]
    : [Math.floor(w * 0.28) * TILE, Math.floor(w * 0.72) * TILE - TILE];
  const northExits = (z.exits || []).filter((ex) => ex && ex.y0 === 1);
  const winXs = rawWinXs.filter(
    (wx) =>
      !northExits.some((ex) => {
        const ex0 = ex.x0 * TILE;
        const ex1 = ((ex.x1 ?? ex.x0) + 1) * TILE;
        return wx <= ex1 && wx + TILE >= ex0;
      })
  );
  if (z.isBasement || ws === "basement") {
    for (const txX of winXs) {
      const x = Math.round(txX + 10);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x, 22, 8, 22);
      ctx.fillStyle = "#4e5361";
      ctx.fillRect(x + 2, 24, 4, 18);
      drawFireGlow(ctx, x + 4, 21, 7, now, txX);
    }
  } else if (z.noWindows) {
    // Heavy rustic barn timber uprights along the north wall (zero glass windows)
    for (let bx = innerX + TILE * 2; bx < innerX + innerW - 8; bx += TILE * 3) {
      ctx.fillStyle = "#331d0d";
      ctx.fillRect(bx - 1, 0, 10, wallH - 2);
      ctx.fillStyle = "#543218";
      ctx.fillRect(bx, 0, 8, wallH - 3);
      ctx.fillStyle = "#754826";
      ctx.fillRect(bx + 1, 0, 2, wallH - 4);
    }
    // Iron wall brackets & warm hanging brass barn lanterns
    for (const txX of winXs) {
      const lx = Math.round(txX + TILE * 0.5 - 6);
      // Wall bracket
      ctx.fillStyle = "#2b1810";
      ctx.fillRect(lx + 4, 14, 4, 4);
      ctx.fillRect(lx + 3, 18, 6, 3);
      // Brass lantern cap & iron cage
      ctx.fillStyle = "#2b1810";
      ctx.fillRect(lx, 21, 12, 16);
      ctx.fillStyle = "#8a5c2e";
      ctx.fillRect(lx + 2, 22, 8, 2);
      ctx.fillRect(lx + 2, 34, 8, 2);
      // Glowing amber lantern glass
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(lx + 2, 24, 8, 10);
      ctx.fillStyle = "#fff6c2";
      ctx.fillRect(lx + 4, 26, 4, 6);
      ctx.fillStyle = "#2b1810";
      ctx.fillRect(lx + 5, 24, 2, 10);
    }
  } else {
    for (const wx of winXs) {
      drawInteriorWindow(ctx, wx, 0, TILE, now, isNight);
    }
  }

  // 3. Perimeter cut-away wall caps (left, right, top rim, bottom except doormat)
  const capColor = ws === "basement" ? "#302c38" : ws === "stone" ? "#4a4650" : ws === "clinic" ? "#4e6d64" : "#5e3b24";
  const capTop = ws === "basement" ? "#484254" : ws === "stone" ? "#686370" : ws === "clinic" ? "#71998d" : "#805234";

  // Left & Right wall columns
  for (const wx of [0, (w - 1) * TILE]) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(wx, 0, TILE, totalH);
    ctx.fillStyle = capColor;
    ctx.fillRect(wx + 2, 2, TILE - 4, totalH - 4);
    ctx.fillStyle = capTop;
    ctx.fillRect(wx + 6, 4, TILE - 12, totalH - 8);
  }

  // Bottom wall segments (left and right of doormat, OR solid across bottom if no door)
  const botY = (h - 1) * TILE;
  if (!hasDoor) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(TILE, botY, innerW, TILE);
    ctx.fillStyle = capColor;
    ctx.fillRect(TILE, botY + 2, innerW, TILE - 4);
    ctx.fillStyle = capTop;
    ctx.fillRect(TILE, botY + 6, innerW, TILE - 12);
  } else {
    if (mx0 > 1) {
      const bw = (mx0 - 1) * TILE;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(TILE, botY, bw, TILE);
      ctx.fillStyle = capColor;
      ctx.fillRect(TILE, botY + 2, bw - 2, TILE - 4);
      ctx.fillStyle = capTop;
      ctx.fillRect(TILE, botY + 6, bw - 4, TILE - 12);
    }
    if (mx1 < w - 2) {
      const bx = (mx1 + 1) * TILE;
      const bw = (w - 1 - (mx1 + 1)) * TILE;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(bx, botY, bw, TILE);
      ctx.fillStyle = capColor;
      ctx.fillRect(bx + 2, botY + 2, bw - 2, TILE - 4);
      ctx.fillStyle = capTop;
      ctx.fillRect(bx + 4, botY + 6, bw - 4, TILE - 12);
    }
  }

  // Top edge trim
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(0, 0, totalW, 2);

  // 4. Exit Doormat (bottom front door)
  if (hasDoor) {
    for (let dtx = mx0; dtx <= mx1; dtx++) {
      drawDoormat(ctx, dtx, exit.y0, TILE, now);
    }
  }

  // 5. Backyard Back Doors (north wall y0 === 1) & Side Doors (right wall x0 === w - 1)
  for (const ex of z.exits || []) {
    if (!ex || String(ex.to || "").startsWith("int_")) continue;
    // North-wall Backyard Door
    if (ex.y0 === 1) {
      const dx0 = ex.x0;
      const dx1 = ex.x1 ?? ex.x0;
      const pulse = 0.55 + 0.3 * Math.sin((now || 0) * 0.005);
      for (let dtx = dx0; dtx <= dx1; dtx++) {
        const px = dtx * TILE;
        // Dark timber doorframe embedded into north interior wall
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(px + 1, 14, TILE - 2, wallH - 14);
        ctx.fillStyle = "#5c361d";
        ctx.fillRect(px + 3, 16, TILE - 6, wallH - 16);
        // Warm oak panel door leaf
        ctx.fillStyle = "#9c6333";
        ctx.fillRect(px + 5, 19, TILE - 10, wallH - 21);
        ctx.fillStyle = "#b87a42";
        ctx.fillRect(px + 7, 21, TILE - 14, 14);
        ctx.fillRect(px + 7, 39, TILE - 14, 18);
        // Upper daylight glass pane
        ctx.fillStyle = isNight ? "#2c3d63" : "#9bd7f2";
        ctx.fillRect(px + 8, 22, TILE - 16, 11);
        ctx.fillStyle = isNight ? "#485d8a" : "#d8f2ff";
        ctx.fillRect(px + 9, 23, 5, 4);
        // Brass doorknob
        ctx.fillStyle = "#f3c95b";
        ctx.fillRect(px + TILE - 10, 42, 3, 3);
        // Threshold mat on floor tile directly south of back door (ty = 2)
        ctx.fillStyle = "#472914";
        ctx.fillRect(px + 3, wallH + 2, TILE - 6, 14);
        ctx.fillStyle = "#9e6234";
        ctx.fillRect(px + 5, wallH + 4, TILE - 10, 10);
        ctx.fillStyle = `rgba(255, 235, 165, ${pulse.toFixed(2)})`;
        ctx.fillRect(px + TILE / 2 - 1, wallH + 5, 2, 2);
        ctx.fillRect(px + TILE / 2 - 3, wallH + 7, 6, 2);
        ctx.fillRect(px + TILE / 2 - 5, wallH + 9, 10, 2);
      }
    }
    // Right-wall Vineyard / Side Door
    if (ex.x0 === w - 1) {
      const dy0 = ex.y0;
      const dy1 = ex.y1 ?? ex.y0;
      const doorX = (w - 1) * TILE;
      const doorY = dy0 * TILE;
      const doorH = (dy1 - dy0 + 1) * TILE;
      const pulse = 0.55 + 0.3 * Math.sin((now || 0) * 0.005);
      // Cut open the right perimeter wall and fill with floor + sunlit vineyard glow
      for (let dty = dy0; dty <= dy1; dty++) {
        drawInteriorFloorTile(ctx, z.floorStyle || "wood-warm", w - 1, dty, TILE, z);
      }
      ctx.fillStyle = isNight ? "rgba(110, 145, 210, 0.16)" : "rgba(255, 234, 165, 0.24)";
      ctx.fillRect(doorX - TILE, doorY + 2, TILE * 2, doorH - 4);
      // Top & bottom oak doorway jambs
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(doorX, doorY - 2, TILE, 5);
      ctx.fillRect(doorX, doorY + doorH - 3, TILE, 5);
      ctx.fillStyle = "#9c6333";
      ctx.fillRect(doorX + 2, doorY - 1, TILE - 4, 3);
      ctx.fillRect(doorX + 2, doorY + doorH - 2, TILE - 4, 3);
      // Outer wooden threshold sill
      ctx.fillStyle = "#6e4220";
      ctx.fillRect(doorX + TILE - 7, doorY + 2, 7, doorH - 4);
      ctx.fillStyle = "#c78b4b";
      ctx.fillRect(doorX + TILE - 5, doorY + 4, 3, doorH - 8);
      // Pulsing rightward exit chevron
      const cy = doorY + Math.floor(doorH / 2);
      ctx.fillStyle = `rgba(255, 235, 165, ${pulse.toFixed(2)})`;
      ctx.fillRect(doorX + 6, cy - 5, 2, 10);
      ctx.fillRect(doorX + 8, cy - 3, 2, 6);
      ctx.fillRect(doorX + 10, cy - 1, 2, 2);
    }
  }
}

function drawFurnitureShadow(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
  ctx.fillRect(x + 2, y + h - 4, w - 4, 7);
}

function drawOutlinedBox(ctx, x, y, w, h, fill, hi, shade) {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  if (hi) {
    ctx.fillStyle = hi;
    ctx.fillRect(x + 2, y + 2, w - 4, 3);
  }
  if (shade) {
    ctx.fillStyle = shade;
    ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
  }
}

function drawFireGlow(ctx, cx, cy, r, now, seed = 0) {
  const t = (now || 0) * 0.008 + seed;
  const f1 = Math.sin(t) * 2;
  const f2 = Math.cos(t * 1.4) * 1.5;

  // Warm floor light spill
  ctx.fillStyle = `rgba(255, 168, 66, ${(0.18 + 0.05 * Math.sin(t)).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, r * 1.9, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flame layers
  ctx.fillStyle = "#d94e1f";
  ctx.fillRect(cx - r, cy - 6 + Math.round(f1), r * 2, 10 - Math.round(f1));
  ctx.fillStyle = "#ff9924";
  ctx.fillRect(cx - r + 3, cy - 8 - Math.round(f2), r * 2 - 6, 10 + Math.round(f2));
  ctx.fillStyle = "#ffe570";
  ctx.fillRect(cx - Math.max(2, r - 6), cy - 4 + Math.round(f2), Math.max(4, (r - 6) * 2), 6);
}

function drawInteriorFurniture(ctx, f, now, isNight, TILE) {
  const x = f.tx * TILE;
  const y = f.ty * TILE;
  const w = f.w * TILE;
  const h = f.h * TILE;
  const k = f.kind;

  if (k === "stairs-up") {
    // 3D perspective ascending oak staircase to 2F
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 2, y + 1, w - 4, h - 2);

    // Warm cream-lit upper landing archway (y+2..y+12) with oak lintel
    ctx.fillStyle = "#5e3419";
    ctx.fillRect(x + 6, y + 2, w - 12, 11);
    ctx.fillStyle = "#8f562f";
    ctx.fillRect(x + 8, y + 3, w - 16, 2);
    // Spilling 2F daylight inside archway
    ctx.fillStyle = "#fff4cf";
    ctx.fillRect(x + 11, y + 5, w - 22, 5);
    ctx.fillStyle = "#ffe59e";
    ctx.fillRect(x + 10, y + 10, w - 20, 3);
    // Archway side jambs
    ctx.fillStyle = "#5e3419";
    ctx.fillRect(x + 8, y + 5, 3, 8);
    ctx.fillRect(x + w - 11, y + 5, 3, 8);

    // 6 perspective descending-toward-viewer wooden steps (treads + nosing + risers)
    const stepHeights = [7, 7, 8, 8, 9, 9];
    const scaleY = (h - 15) / 48;
    let curY = y + 13;
    for (let i = 0; i < stepHeights.length; i++) {
      const sh = i === stepHeights.length - 1
        ? (y + h - 3) - curY
        : Math.max(5, Math.round(stepHeights[i] * scaleY));
      const inset = Math.round((stepHeights.length - 1 - i) * 0.65);
      const sx = x + 8 + inset;
      const sw = w - 16 - inset * 2;

      // Dark sloped stringer margins flanking narrower upper steps
      if (inset > 0) {
        ctx.fillStyle = "#3f2211";
        ctx.fillRect(x + 8, curY, inset, sh);
        ctx.fillRect(x + w - 8 - inset, curY, inset, sh);
      }

      const riserH = sh >= 8 ? 3 : 2;
      const treadH = Math.max(3, sh - riserH - 1);
      // Bright top tread (warmest near upper landing)
      ctx.fillStyle = i === 0 ? "#e3ab6d" : "#d99c60";
      ctx.fillRect(sx, curY, sw, treadH);
      // Front nosing highlight
      ctx.fillStyle = "#f2c48c";
      ctx.fillRect(sx, curY + treadH - 1, sw, 1);
      // Darker shaded vertical riser
      ctx.fillStyle = "#7a4522";
      ctx.fillRect(sx, curY + treadH, sw, riserH);
      // Crisp 1px step separator
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(sx, curY + sh - 1, sw, 1);
      curY += sh;
    }

    // Carved oak balustrades / handrails flanking left (x+2..x+8) & right (x+w-8..x+w-2)
    for (const rx of [x + 2, x + w - 8]) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(rx, y + 2, 6, h - 4);
      ctx.fillStyle = "#4f2b14";
      ctx.fillRect(rx + 1, y + 3, 4, h - 6);
      ctx.fillStyle = "#8f562f";
      ctx.fillRect(rx + 2, y + 4, 3, h - 8);
      ctx.fillStyle = "#b87642";
      ctx.fillRect(rx + 2, y + 4, 2, h - 8);
      // Baluster notches along rail
      ctx.fillStyle = "#4f2b14";
      for (let by = y + 14; by < y + h - 12; by += 8) {
        ctx.fillRect(rx + 1, by, 4, 2);
      }
      // Solid turned newel post caps at top & bottom corners
      for (const py of [y + 2, y + h - 10]) {
        ctx.fillStyle = "#4f2b14";
        ctx.fillRect(rx - 1, py, 8, 8);
        ctx.fillStyle = "#8f562f";
        ctx.fillRect(rx, py + 1, 6, 6);
        ctx.fillStyle = "#b87642";
        ctx.fillRect(rx + 1, py + 1, 4, 3);
        ctx.fillStyle = "#f2c48c";
        ctx.fillRect(rx + 2, py + 2, 2, 1);
      }
    }

    // Sunlit floating brass upward arrow (▲) near entrance tread
    const bob = Math.round(Math.sin((now || 0) * 0.0045) * 1);
    const cx = x + Math.floor(w / 2);
    const ay = y + h - 13 + bob;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(cx - 5, ay + 4, 10, 2);
    ctx.fillRect(cx - 3, ay + 2, 6, 2);
    ctx.fillRect(cx - 1, ay, 2, 2);
    ctx.fillStyle = "#ffe999";
    ctx.fillRect(cx - 1, ay - 1, 2, 2);
    ctx.fillRect(cx - 3, ay + 1, 6, 2);
    ctx.fillRect(cx - 5, ay + 3, 10, 2);
    return;
  }

  if (k === "stairs-down") {
    // 3D perspective descending stairwell into B1 / 1F
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 2, y + 1, w - 4, h - 2);

    // Heavy stone/timber floor cutout curb framing the stairwell opening
    ctx.fillStyle = "#473c38";
    ctx.fillRect(x + 3, y + 2, w - 6, h - 4);
    ctx.fillStyle = "#786960";
    ctx.fillRect(x + 4, y + 3, w - 8, 3);
    ctx.fillRect(x + 4, y + 3, 3, h - 6);
    ctx.fillRect(x + w - 7, y + 3, 3, h - 6);

    // Inner stairwell cavity
    const innerTop = y + 7;
    const innerBot = y + h - 4;
    const innerH = innerBot - innerTop;
    ctx.fillStyle = "#1a131a";
    ctx.fillRect(x + 7, innerTop, w - 14, innerH);

    // 6 descending steps starting bright at top floor edge -> deep cellar shadow at bottom
    const stepColors = ["#c2986e", "#9e7854", "#755740", "#523c32", "#332524", "#1a131a"];
    const stepHi = ["#dbb68c", "#b8906a", "#8c6b50", "#664d40", "#423230", "#261c26"];
    const sh = Math.floor(innerH / 6);
    for (let i = 0; i < 6; i++) {
      const sy = innerTop + i * sh;
      const curH = i === 5 ? innerBot - sy : sh;
      const wallW = 2 + Math.floor(i * 0.6);

      // Cutaway left & right stairwell inner walls shading deeper as they descend
      const wallCol = i < 2 ? "#524652" : i < 4 ? "#382f3b" : "#221b26";
      ctx.fillStyle = wallCol;
      ctx.fillRect(x + 7, sy, wallW, curH);
      ctx.fillRect(x + w - 7 - wallW, sy, wallW, curH);

      const sx = x + 7 + wallW;
      const sw = w - 14 - wallW * 2;
      ctx.fillStyle = stepColors[i];
      ctx.fillRect(sx, sy, sw, curH - 1);
      ctx.fillStyle = stepHi[i];
      ctx.fillRect(sx, sy, sw, 1);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(sx, sy + curH - 1, sw, 1);
    }

    // Matching iron/oak side handrails descending along inner walls + top lip newel posts
    for (const rx of [x + 5, x + w - 9]) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(rx, y + 4, 4, h - 8);
      ctx.fillStyle = "#5c3b24";
      ctx.fillRect(rx + 1, y + 5, 2, h - 10);
      ctx.fillStyle = "#8c6244";
      ctx.fillRect(rx + 1, y + 5, 1, Math.floor((h - 10) / 2));
      // Top-lip newel post cap
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(rx - 1, y + 2, 6, 7);
      ctx.fillStyle = "#473c38";
      ctx.fillRect(rx, y + 3, 4, 5);
      ctx.fillStyle = "#96857a";
      ctx.fillRect(rx + 1, y + 3, 2, 2);
    }

    // Warm animated downward chevron (▼) near the landing edge
    const bob = Math.round(Math.sin((now || 0) * 0.0045) * 1);
    const cx = x + Math.floor(w / 2);
    const ay = y + h - 14 + bob;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(cx - 5, ay + 1, 10, 2);
    ctx.fillRect(cx - 3, ay + 3, 6, 2);
    ctx.fillRect(cx - 1, ay + 5, 2, 2);
    ctx.fillStyle = "#ffe999";
    ctx.fillRect(cx - 5, ay, 10, 2);
    ctx.fillRect(cx - 3, ay + 2, 6, 2);
    ctx.fillRect(cx - 1, ay + 4, 2, 2);
    return;
  }

  // Non-solid rugs first (no drop shadow)
  if (k === "rug-floral") {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = "#dfd2b4";
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = "#6c9674";
    ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
    ctx.fillStyle = "#e8dbc0";
    ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
    // Corner floral motifs
    ctx.fillStyle = "#e06d88";
    ctx.fillRect(x + 14, y + 14, 5, 5);
    ctx.fillRect(x + w - 19, y + 14, 5, 5);
    ctx.fillRect(x + 14, y + h - 19, 5, 5);
    ctx.fillRect(x + w - 19, y + h - 19, 5, 5);
    ctx.fillStyle = "#6aa8d8";
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + Math.floor(h / 2) - 4, 8, 8);
    ctx.fillStyle = "#f2cf66";
    ctx.fillRect(x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) - 2, 4, 4);
    return;
  }
  if (k === "rug-red") {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = "#9e2d39";
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(x + 7, y + 7, w - 14, h - 14);
    ctx.fillStyle = "#b83946";
    ctx.fillRect(x + 9, y + 9, w - 18, h - 18);
    // Gold fringe
    ctx.fillStyle = "#e8c468";
    for (let fx = x + 6; fx < x + w - 6; fx += 5) {
      ctx.fillRect(fx, y, 2, 2);
      ctx.fillRect(fx, y + h - 2, 2, 2);
    }
    return;
  }

  drawFurnitureShadow(ctx, x, y, w, h);

  if (k === "bed-single" || k === "bed-double" || k === "bed-kid" || k === "clinic-bed") {
    const isDouble = k === "bed-double";
    const isClinic = k === "clinic-bed";
    const isKid = k === "bed-kid";
    const frameCol = isClinic ? "#d7dfe3" : isDouble ? "#6d3b27" : "#9c6238";
    const frameHi = isClinic ? "#f4f8fa" : isDouble ? "#92543a" : "#be804e";
    const quiltCol = isClinic ? "#5fa89b" : isDouble ? "#a63d4c" : isKid ? "#e0a943" : "#4e80b8";
    const quiltShade = isClinic ? "#448278" : isDouble ? "#7d2835" : isKid ? "#b88228" : "#385e8c";

    // Headboard & bed frame
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, frameCol, frameHi, "#3a2216");
    // Crisp sheet & pillow(s)
    ctx.fillStyle = "#f4f2eb";
    ctx.fillRect(x + 6, y + 10, w - 12, h - 16);
    if (isDouble) {
      drawOutlinedBox(ctx, x + 10, y + 11, Math.floor((w - 24) / 2), 14, "#ffffff", "#ffffff", "#dcd9ce");
      drawOutlinedBox(ctx, x + Math.floor(w / 2) + 2, y + 11, Math.floor((w - 24) / 2), 14, "#ffffff", "#ffffff", "#dcd9ce");
    } else {
      drawOutlinedBox(ctx, x + 10, y + 11, w - 20, 13, "#ffffff", "#ffffff", "#dcd9ce");
    }
    // Blanket
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 5, y + 26, w - 10, h - 32);
    ctx.fillStyle = quiltCol;
    ctx.fillRect(x + 7, y + 28, w - 14, h - 36);
    ctx.fillStyle = "#f4f2eb";
    ctx.fillRect(x + 7, y + 28, w - 14, 4);
    ctx.fillStyle = quiltShade;
    ctx.fillRect(x + 7, y + h - 12, w - 14, 4);
    return;
  }

  if (k === "table" || k === "desk") {
    // Legs
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 4, y + h - 10, 6, 9);
    ctx.fillRect(x + w - 10, y + h - 10, 6, 9);
    // Tabletop
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 11, "#b87a45", "#d99b62", "#875329");
    if (k === "desk") {
      // Leather blotter & brass lamp
      ctx.fillStyle = "#365f4d";
      ctx.fillRect(x + 12, y + 9, w - 30, h - 22);
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(x + w - 15, y + 6, 8, 8);
      if (isNight) {
        ctx.fillStyle = "rgba(255, 224, 128, 0.32)";
        ctx.beginPath();
        ctx.ellipse(x + w - 11, y + 12, 16, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Runner & ceramic cup
      ctx.fillStyle = "#e6d8bd";
      ctx.fillRect(x + Math.floor(w / 2) - 8, y + 7, 16, h - 17);
      ctx.fillStyle = "#5c8cb5";
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 9, 6, 6);
    }
    return;
  }

  if (k === "chair" || k === "chair-rock") {
    const face = f.facing || "down";
    const isRock = k === "chair-rock";
    const seatCol = isRock ? "#b84b58" : "#c78b52";
    const seatHi = isRock ? "#d97380" : "#dfa46c";
    const seatShade = isRock ? "#7d2934" : "#7a4a24";
    const cx = x + 5;
    const cy = y + 3;
    const cw = TILE - 10;
    const ch = TILE - 6;

    if (isRock) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx - 3, cy + ch - 4, cw + 6, 4);
      ctx.fillStyle = "#5c361d";
      ctx.fillRect(cx - 2, cy + ch - 3, cw + 4, 2);
    }

    if (face === "right") {
      // Visible legs on bottom
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx + 3, cy + 19, 4, 6);
      ctx.fillRect(cx + cw - 6, cy + 19, 4, 6);
      // Seat cushion extending RIGHT toward table
      drawOutlinedBox(ctx, cx + 4, cy + 10, cw - 4, 11, seatCol, seatHi, seatShade);
      // Vertical timber backrest on LEFT edge
      drawOutlinedBox(ctx, cx, cy, 8, ch - 4, "#9c6238", "#be804e", "#6b3f20");
      ctx.fillStyle = "#7a4a24";
      ctx.fillRect(cx + 2, cy + 4, 4, 3);
    } else if (face === "left") {
      // Visible legs on bottom
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx + 2, cy + 19, 4, 6);
      ctx.fillRect(cx + cw - 7, cy + 19, 4, 6);
      // Seat cushion extending LEFT toward table
      drawOutlinedBox(ctx, cx, cy + 10, cw - 4, 11, seatCol, seatHi, seatShade);
      // Vertical timber backrest on RIGHT edge
      drawOutlinedBox(ctx, cx + cw - 8, cy, 8, ch - 4, "#9c6238", "#be804e", "#6b3f20");
      ctx.fillStyle = "#7a4a24";
      ctx.fillRect(cx + cw - 6, cy + 4, 4, 3);
    } else if (face === "up") {
      // Top-edge front legs
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx + 2, cy + 2, 4, 5);
      ctx.fillRect(cx + cw - 6, cy + 2, 4, 5);
      // Cushioned seat facing UP toward table
      drawOutlinedBox(ctx, cx, cy + 3, cw, 11, seatCol, seatHi, seatShade);
      // Solid horizontal backrest across BOTTOM edge with subtle highlight on top rail
      drawOutlinedBox(ctx, cx + 1, cy + 11, cw - 2, 13, "#9c6238", "#e0a56c", "#5c361d");
      ctx.fillStyle = "#be804e";
      ctx.fillRect(cx + 3, cy + 13, cw - 6, 3);
      ctx.fillStyle = "#7a4a24";
      ctx.fillRect(cx + 5, cy + 17, cw - 10, 4);
    } else {
      // "down": backrest on top, seat below
      drawOutlinedBox(ctx, cx + 2, cy, cw - 4, 12, "#9c6238", "#be804e", "#6b3f20");
      drawOutlinedBox(ctx, cx, cy + 10, cw, 11, seatCol, seatHi, seatShade);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx + 2, cy + 20, 4, 6);
      ctx.fillRect(cx + cw - 6, cy + 20, 4, 6);
    }
    return;
  }

  if (k === "armchair") {
    const face = f.facing || "down";
    const ax = x + 3;
    const ay = y + 3;
    const aw = w - 6;
    const ah = h - 6;
    if (face === "right") {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(ax + 3, ay + ah - 3, 4, 4);
      ctx.fillRect(ax + aw - 7, ay + ah - 3, 4, 4);
      drawOutlinedBox(ctx, ax + 6, ay + 5, aw - 6, ah - 8, "#a83e4d", "#d46a78", "#6e222e");
      drawOutlinedBox(ctx, ax + 4, ay, aw - 5, 7, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax + 4, ay + ah - 8, aw - 5, 7, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax, ay, 9, ah - 1, "#8c3340", "#c75867", "#5c1d27");
    } else if (face === "left") {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(ax + 3, ay + ah - 3, 4, 4);
      ctx.fillRect(ax + aw - 7, ay + ah - 3, 4, 4);
      drawOutlinedBox(ctx, ax, ay + 5, aw - 6, ah - 8, "#a83e4d", "#d46a78", "#6e222e");
      drawOutlinedBox(ctx, ax + 1, ay, aw - 5, 7, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax + 1, ay + ah - 8, aw - 5, 7, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax + aw - 9, ay, 9, ah - 1, "#8c3340", "#c75867", "#5c1d27");
    } else if (face === "up") {
      drawOutlinedBox(ctx, ax + 4, ay + 1, aw - 8, ah - 9, "#a83e4d", "#d46a78", "#6e222e");
      drawOutlinedBox(ctx, ax, ay + 2, 7, ah - 6, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax + aw - 7, ay + 2, 7, ah - 6, "#8c3340", "#b84b5a", "#5c1d27");
      drawOutlinedBox(ctx, ax, ay + ah - 11, aw, 11, "#8c3340", "#d46a78", "#4d1720");
    } else {
      drawOutlinedBox(ctx, ax, ay, aw, ah, "#8c3340", "#b84b5a", "#5c1d27");
      ctx.fillStyle = "#a83e4d";
      ctx.fillRect(ax + 5, ay + 7, aw - 10, ah - 10);
      ctx.fillStyle = "#d46a78";
      ctx.fillRect(ax + 6, ay + 8, aw - 12, 4);
    }
    return;
  }

  if (k === "counter" || k === "ledger") {
    const isLedger = k === "ledger";
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 6, "#8c5630", "#c98b54", "#593319");
    // Front paneling
    ctx.fillStyle = "#6e4022";
    for (let px = x + 8; px < x + w - 10; px += 18) {
      ctx.fillRect(px, y + 14, 12, h - 20);
    }
    if (isLedger) {
      // Open crimson/gold Town Charter ledger + quill
      const lx = x + Math.floor(w / 2) - 12;
      drawOutlinedBox(ctx, lx, y + 2, 24, 14, "#efe7d3", "#ffffff", "#c4b698");
      ctx.fillStyle = "#6e4022";
      ctx.fillRect(lx + 11, y + 3, 2, 12);
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(lx + 26, y + 4, 4, 8);
    } else {
      // Brass bell & open register
      ctx.fillStyle = "#e2b84a";
      ctx.fillRect(x + 12, y + 6, 7, 5);
      ctx.fillStyle = "#efe7d3";
      ctx.fillRect(x + w - 26, y + 5, 14, 8);
    }
    return;
  }

  if (k === "bookshelf") {
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#6b3f23", "#8c5734", "#472814");
    const bookColors = ["#c44b4b", "#4b7ec4", "#559e58", "#d9a94e", "#9459ad", "#d47c44"];
    for (let row = 0; row < 2; row++) {
      const sy = y + 6 + row * 11;
      ctx.fillStyle = "#3a2011";
      ctx.fillRect(x + 5, sy, w - 10, 8);
      for (let bx = x + 6; bx < x + w - 9; bx += 5) {
        ctx.fillStyle = bookColors[((bx + row * 3) >> 2) % bookColors.length];
        ctx.fillRect(bx, sy + 1, 4, 7);
      }
    }
    return;
  }

  if (k === "shelf-goods" || k === "apothecary") {
    const isApoth = k === "apothecary";
    drawOutlinedBox(
      ctx, x + 2, y + 1, w - 4, h - 3,
      isApoth ? "#5f8578" : "#9c6438",
      isApoth ? "#82ab9c" : "#bf8250",
      isApoth ? "#3c594f" : "#663e20"
    );
    const cols = isApoth
      ? ["#6ed4a5", "#f2b84b", "#64a8e8", "#e8769c"]
      : ["#e06458", "#f0c24b", "#76b858", "#d89c62"];
    for (let row = 0; row < 2; row++) {
      const sy = y + 6 + row * 11;
      ctx.fillStyle = "#32241c";
      ctx.fillRect(x + 5, sy, w - 10, 8);
      for (let bx = x + 7; bx < x + w - 11; bx += 8) {
        ctx.fillStyle = cols[((bx >> 3) + row) % cols.length];
        ctx.fillRect(bx, sy + 1, 5, 7);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx + 1, sy + 1, 3, 2);
      }
    }
    return;
  }

  if (k === "fireplace" || k === "forge" || k === "oven") {
    const isForge = k === "forge";
    const isOven = k === "oven";
    const stoneA = isOven ? "#a6553b" : isForge ? "#55525c" : "#7c777c";
    const stoneHi = isOven ? "#c97455" : isForge ? "#787480" : "#9c979c";
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, stoneA, stoneHi, "#423e44");
    // Chimney / hood trim
    ctx.fillStyle = isOven ? "#c97455" : "#5e3b24";
    ctx.fillRect(x + 4, y + 4, w - 8, 5);
    // Firebox opening
    const fx = x + Math.floor(w / 2) - 14;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(fx, y + 11, 28, h - 14);
    ctx.fillStyle = "#241718";
    ctx.fillRect(fx + 2, y + 13, 24, h - 18);
    drawFireGlow(ctx, x + Math.floor(w / 2), y + h - 8, 10, now, x);
    return;
  }

  if (k === "anvil") {
    // Oak stump base
    drawOutlinedBox(ctx, x + 6, y + 14, 20, 14, "#7a4a28", "#9e663b", "#4d2c15");
    // Iron anvil body & horn
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 4, y + 6, 24, 12);
    ctx.fillStyle = "#626a78";
    ctx.fillRect(x + 6, y + 8, 20, 8);
    ctx.fillStyle = "#98a4b5";
    ctx.fillRect(x + 6, y + 8, 20, 3);
    ctx.fillRect(x + 3, y + 9, 4, 4);
    return;
  }

  if (k === "kitchen") {
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#a66c3e", "#c98b58", "#6e4222");
    // Cast-iron stove top on left
    ctx.fillStyle = "#32353d";
    ctx.fillRect(x + 5, y + 5, 22, h - 12);
    ctx.fillStyle = "#525763";
    ctx.fillRect(x + 8, y + 8, 7, 7);
    ctx.fillRect(x + 17, y + 8, 7, 7);
    // Copper pot
    ctx.fillStyle = "#d47e42";
    ctx.fillRect(x + 9, y + 6, 6, 6);
    // Sink basin on right if wide enough
    if (w >= 64) {
      ctx.fillStyle = "#c8d7de";
      ctx.fillRect(x + w - 26, y + 7, 18, 12);
      ctx.fillStyle = "#76b0cc";
      ctx.fillRect(x + w - 23, y + 9, 12, 8);
    }
    return;
  }

  if (k === "wine-barrel") {
    const bw = Math.min(w - 4, 28);
    const bx = x + Math.floor((w - bw) / 2);
    const by = y + 2;
    const bh = h - 4;
    // Coopered barrel silhouette (wider center belly)
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(bx + 3, by, bw - 6, bh);
    ctx.fillRect(bx + 1, by + 4, bw - 2, bh - 8);
    ctx.fillRect(bx, by + 8, bw, bh - 16);
    // Oak body
    ctx.fillStyle = "#8f562e";
    ctx.fillRect(bx + 4, by + 2, bw - 8, bh - 4);
    ctx.fillRect(bx + 2, by + 5, bw - 4, bh - 10);
    ctx.fillRect(bx + 1, by + 9, bw - 2, bh - 18);
    // Top rim highlight & oval lid
    ctx.fillStyle = "#b57445";
    ctx.fillRect(bx + 5, by + 2, bw - 10, 4);
    // Vertical oak stave grain lines
    ctx.fillStyle = "#5c3318";
    for (let sx = bx + 6; sx < bx + bw - 5; sx += 5) {
      ctx.fillRect(sx, by + 4, 1, bh - 8);
    }
    ctx.fillStyle = "#b87846";
    ctx.fillRect(bx + 8, by + 6, 2, bh - 12);
    // Riveted dark iron hoops
    for (const hy of [by + 6, by + bh - 10]) {
      ctx.fillStyle = "#353a47";
      ctx.fillRect(bx + 1, hy, bw - 2, 4);
      ctx.fillStyle = "#7a8296";
      ctx.fillRect(bx + 2, hy, bw - 4, 1);
      ctx.fillStyle = "#b8c0d4";
      ctx.fillRect(bx + 4, hy + 1, 2, 2);
      ctx.fillRect(bx + bw - 6, hy + 1, 2, 2);
    }
    // Glowing brass tap spigot
    const sx = bx + Math.floor(bw / 2);
    const sy = by + Math.floor(bh / 2);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(sx - 3, sy - 2, 6, 7);
    ctx.fillStyle = "#f0c056";
    ctx.fillRect(sx - 2, sy - 1, 4, 5);
    ctx.fillStyle = "#fff1a8";
    ctx.fillRect(sx - 1, sy - 1, 2, 2);
    return;
  }

  if (k === "workbench-in") {
    drawOutlinedBox(ctx, x + 2, y + 5, w - 4, h - 8, "#b07642", "#d4985e", "#784c25");
    // Saw & wood shavings
    ctx.fillStyle = "#a6b3c2";
    ctx.fillRect(x + 10, y + 9, 16, 4);
    ctx.fillStyle = "#6e4020";
    ctx.fillRect(x + 24, y + 8, 6, 6);
    ctx.fillStyle = "#edd39b";
    ctx.fillRect(x + w - 24, y + 10, 12, 4);
    return;
  }

  if (k === "telescope") {
    // Tripod
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 13, y + 12, 6, 16);
    ctx.fillStyle = "#6e4223";
    ctx.fillRect(x + 14, y + 13, 4, 14);
    ctx.fillRect(x + 9, y + 20, 3, 8);
    ctx.fillRect(x + 20, y + 20, 3, 8);
    // Brass tube
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 5, y + 5, 22, 9);
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(x + 7, y + 7, 18, 5);
    ctx.fillStyle = "#ffe28a";
    ctx.fillRect(x + 8, y + 7, 14, 2);
    return;
  }

  if (k === "ship-wheel") {
    drawOutlinedBox(ctx, x + 10, y + 14, 12, 14, "#6e4022", "#8f5630", "#452612");
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(x + 16, y + 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9c5e34";
    ctx.beginPath();
    ctx.arc(x + 16, y + 12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#452612";
    ctx.beginPath();
    ctx.arc(x + 16, y + 12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2b84a";
    ctx.fillRect(x + 14, y + 10, 4, 4);
    return;
  }

  if (k === "crate-hay") {
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 6, "#9c6838", "#bf8852", "#6b4320");
    ctx.fillStyle = "#e3be59";
    ctx.fillRect(x + 5, y + 6, w - 10, h - 16);
    ctx.fillStyle = "#c49635";
    ctx.fillRect(x + 7, y + 10, w - 14, 2);
    return;
  }

  if (k === "nest-box") {
    drawOutlinedBox(ctx, x + 2, y + 3, w - 4, h - 6, "#9c6438", "#bf8250", "#633c1e");
    for (let nx = x + 6; nx < x + w - 12; nx += 20) {
      ctx.fillStyle = "#e3bd56";
      ctx.fillRect(nx, y + 9, 14, 14);
      ctx.fillStyle = "#fff9ec";
      ctx.fillRect(nx + 4, y + 12, 5, 6);
    }
    return;
  }

  if (k === "feed-trough") {
    drawOutlinedBox(ctx, x + 2, y + 6, w - 4, h - 9, "#7d4f2b", "#a66d3f", "#4f2f17");
    ctx.fillStyle = "#e0ba54";
    ctx.fillRect(x + 5, y + 9, w - 10, h - 17);
    ctx.fillStyle = "#bf9434";
    ctx.fillRect(x + 7, y + 12, w - 14, 2);
    return;
  }

  if (k === "tv") {
    drawOutlinedBox(ctx, x + 3, y + 6, w - 6, h - 8, "#6e4226", "#915936", "#452714");
    ctx.fillStyle = "#293945";
    ctx.fillRect(x + 6, y + 9, w - 12, h - 15);
    ctx.fillStyle = "#76c4d6";
    ctx.fillRect(x + 8, y + 11, w - 16, h - 19);
    // Rabbit-ear antennae
    ctx.fillStyle = "#b5bec9";
    ctx.fillRect(x + 10, y + 2, 2, 5);
    ctx.fillRect(x + w - 12, y + 2, 2, 5);
    return;
  }

  if (k === "display-case") {
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#6e4226", "#9c643c", "#472814");
    ctx.fillStyle = "#2f4e5c";
    ctx.fillRect(x + 6, y + 6, w - 12, h - 13);
    // Ore, gold, diamond glints
    ctx.fillStyle = "#c8d0dc";
    ctx.fillRect(x + 10, y + 10, 7, 7);
    ctx.fillStyle = "#f2c44e";
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + 10, 8, 7);
    ctx.fillStyle = "#8ff0ff";
    ctx.fillRect(x + w - 18, y + 10, 7, 7);
    return;
  }

  if (k === "mirror") {
    // Carved oak standing/wall mirror with beveled glass reflection & shimmering highlight
    const mx = x + 4;
    const mw = w - 8;
    const my = y + 1;
    const mh = h - 3;
    // Pedestal feet & oak stand base
    drawOutlinedBox(ctx, mx - 1, y + h - 7, mw + 2, 6, "#784826", "#a86c3e", "#4d2c15");
    // Carved arched oak frame
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(mx + 2, my, mw - 4, 2);
    ctx.fillRect(mx, my + 2, mw, mh - 6);
    ctx.fillStyle = "#8a522b";
    ctx.fillRect(mx + 2, my + 2, mw - 4, mh - 8);
    ctx.fillStyle = "#ba7a47";
    ctx.fillRect(mx + 3, my + 2, mw - 6, 3);
    ctx.fillRect(mx + 2, my + 3, 2, mh - 10);
    // Beveled inner brass/gold trim
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(mx + 4, my + 5, mw - 8, mh - 14);
    // Reflective glass pane
    const gx = mx + 5;
    const gy = my + 6;
    const gw = mw - 10;
    const gh = mh - 16;
    ctx.fillStyle = isNight ? "#5879a8" : "#8ecbe6";
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = isNight ? "#7ea3d4" : "#bde7fa";
    ctx.fillRect(gx, gy, gw, Math.max(4, Math.floor(gh * 0.45)));
    // Diagonal beveled reflection shimmer
    const glint = Math.sin((now || 0) * 0.004 + x) > 0.2 ? "#ffffff" : "#e2f6ff";
    ctx.fillStyle = glint;
    ctx.fillRect(gx + 2, gy + 2, 3, 4);
    ctx.fillRect(gx + 4, gy + 5, 3, 4);
    ctx.fillRect(gx + gw - 5, gy + gh - 5, 3, 2);
    return;
  }

  if (k === "flower-vase") {
    drawOutlinedBox(ctx, x + 8, y + 12, 16, 16, "#a67042", "#c78e5c", "#6e4524");
    // Glazed vase + blooms
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 11, y + 7, 10, 10);
    ctx.fillStyle = "#5c92b8";
    ctx.fillRect(x + 13, y + 9, 6, 6);
    ctx.fillStyle = "#5ba658";
    ctx.fillRect(x + 13, y + 4, 6, 5);
    ctx.fillStyle = "#f28598";
    ctx.fillRect(x + 10, y + 3, 5, 5);
    ctx.fillStyle = "#70b8f0";
    ctx.fillRect(x + 17, y + 3, 5, 5);
    return;
  }

  // --- Redesigned Specialty Establishment Furniture ---
  if (k === "counter-cashier" || k === "librarian-desk" || k === "tavern-bar" || k === "tasting-bar" || k === "town-podium") {
    const bodyCol = k === "tavern-bar" || k === "tasting-bar" ? "#7a4424" : k === "librarian-desk" ? "#84502b" : "#9c6236";
    const hiCol = k === "tavern-bar" || k === "tasting-bar" ? "#b36c42" : "#cf935c";
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 6, bodyCol, hiCol, "#4f2c15");
    ctx.fillStyle = "#5c3318";
    for (let px = x + 8; px < x + w - 10; px += 18) ctx.fillRect(px, y + 14, 12, h - 20);
    if (k === "counter-cashier") {
      // Brass & walnut cash register + coin tray + scale
      drawOutlinedBox(ctx, x + w - 28, y + 1, 18, 13, "#d9a94e", "#ffe082", "#8f6520");
      ctx.fillStyle = "#efe7d3";
      ctx.fillRect(x + w - 24, y + 4, 10, 4);
      ctx.fillStyle = "#559e58";
      ctx.fillRect(x + 10, y + 6, 12, 6);
    } else if (k === "librarian-desk") {
      drawOutlinedBox(ctx, x + 10, y + 2, 16, 11, "#efe7d3", "#ffffff", "#b8aa8c");
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(x + w - 20, y + 2, 10, 9);
      ctx.fillStyle = "#4b7ec4";
      ctx.fillRect(x + Math.floor(w / 2) - 5, y + 4, 10, 7);
    } else if (k === "tavern-bar") {
      ctx.fillStyle = "#e8cf9b";
      ctx.fillRect(x + 10, y + 5, 7, 7);
      ctx.fillRect(x + 22, y + 5, 7, 7);
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(x + w - 24, y + 3, 10, 9);
    } else if (k === "tasting-bar") {
      ctx.fillStyle = "#7b2640";
      ctx.fillRect(x + 12, y + 3, 6, 9);
      ctx.fillRect(x + 24, y + 3, 6, 9);
      ctx.fillStyle = "#cde6f5";
      ctx.fillRect(x + w - 22, y + 5, 8, 6);
    } else {
      // town-podium
      const lx = x + Math.floor(w / 2) - 12;
      drawOutlinedBox(ctx, lx, y + 2, 24, 14, "#efe7d3", "#ffffff", "#c4b698");
      ctx.fillStyle = "#b83946";
      ctx.fillRect(lx + 11, y + 3, 2, 12);
    }
    return;
  }

  if (k === "grocery-shelf") {
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#8f5b34", "#bf8250", "#593319");
    const boxCols = ["#e85a4a", "#f2c44e", "#63b358", "#e88b3a", "#66a8e8", "#f4f2eb"];
    for (let row = 0; row < 2; row++) {
      const sy = y + 6 + row * 11;
      ctx.fillStyle = "#3b2214";
      ctx.fillRect(x + 5, sy, w - 10, 8);
      for (let bx = x + 6; bx < x + w - 11; bx += 7) {
        ctx.fillStyle = boxCols[((bx >> 2) + row) % boxCols.length];
        ctx.fillRect(bx, sy + 1, 5, 7);
        ctx.fillStyle = "#fff";
        ctx.fillRect(bx + 1, sy + 2, 3, 2);
      }
    }
    return;
  }

  if (k === "produce-bin" || k === "egg-crates") {
    const isEggs = k === "egg-crates";
    drawOutlinedBox(ctx, x + 2, y + 3, w - 4, h - 5, "#9c6638", "#c48854", "#663e1e");
    const cols = isEggs ? ["#fffaf0", "#edd3a1"] : ["#e84a3c", "#6ec248", "#f2b84b"];
    for (let px = x + 6; px < x + w - 10; px += 8) {
      ctx.fillStyle = cols[(px >> 3) % cols.length];
      ctx.fillRect(px, y + 7, 6, 7);
      ctx.fillRect(px + 1, y + 15, 6, 7);
    }
    return;
  }

  if (k === "shopping-basket") {
    drawOutlinedBox(ctx, x + 6, y + 7, 20, 18, "#6e8f48", "#96bf67", "#435c2a");
    ctx.fillStyle = "#d9dfe8";
    ctx.fillRect(x + 9, y + 5, 14, 3);
    return;
  }

  if (k === "library-shelf") {
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#5e361c", "#84502b", "#381e0e");
    const bCols = ["#c44b4b", "#3d6cb8", "#4d9152", "#d9a94e", "#874aa3", "#d47c44"];
    for (let row = 0; row < 2; row++) {
      const sy = y + 6 + row * 11;
      ctx.fillStyle = "#2b160a";
      ctx.fillRect(x + 5, sy, w - 10, 8);
      for (let bx = x + 6; bx < x + w - 9; bx += 4) {
        ctx.fillStyle = bCols[((bx >> 2) + row * 2) % bCols.length];
        ctx.fillRect(bx, sy + 1, 3, 7);
      }
    }
    return;
  }

  if (k === "study-table" || k === "kneading-table") {
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 10, k === "kneading-table" ? "#e0cfb4" : "#8f5830", k === "kneading-table" ? "#faf2e4" : "#b87a45", "#5e361c");
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 4, y + h - 9, 6, 8);
    ctx.fillRect(x + w - 10, y + h - 9, 6, 8);
    if (k === "study-table") {
      ctx.fillStyle = "#efe7d3";
      ctx.fillRect(x + 12, y + 8, 12, 9);
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(x + w - 20, y + 7, 7, 7);
    } else {
      ctx.fillStyle = "#fffcf2";
      ctx.fillRect(x + 10, y + 9, 14, 7);
      ctx.fillStyle = "#d4985e";
      ctx.fillRect(x + w - 24, y + 10, 12, 5);
    }
    return;
  }

  if (k === "globe-stand") {
    drawOutlinedBox(ctx, x + 8, y + 14, 16, 13, "#7a4a28", "#9e663b", "#4d2c15");
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(x + 16, y + 10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#488fc2";
    ctx.beginPath();
    ctx.arc(x + 16, y + 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6db356";
    ctx.fillRect(x + 12, y + 7, 5, 5);
    ctx.fillRect(x + 17, y + 10, 4, 4);
    return;
  }

  if (k === "pastry-case" || k === "medicine-shelf") {
    const isMed = k === "medicine-shelf";
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, isMed ? "#70998d" : "#a86c3e", isMed ? "#94bfb2" : "#cf8f5b", isMed ? "#47695e" : "#6b3e1f");
    ctx.fillStyle = isMed ? "#d9f0ec" : "#cbe5f0";
    ctx.fillRect(x + 5, y + 6, w - 10, h - 13);
    const cols = isMed ? ["#e84a3c", "#5baae8", "#5eb868"] : ["#e3425b", "#f0b446", "#c47d3b"];
    for (let px = x + 9; px < x + w - 13; px += 10) {
      ctx.fillStyle = cols[(px >> 3) % cols.length];
      ctx.fillRect(px, y + 10, 7, 6);
    }
    return;
  }

  if (k === "flour-sacks" || k === "feed-sacks") {
    const bagCol = k === "flour-sacks" ? "#efe7d3" : "#cca972";
    drawOutlinedBox(ctx, x + 3, y + 6, Math.floor(w / 2) - 4, h - 9, bagCol, "#ffffff", "#9c8259");
    drawOutlinedBox(ctx, x + Math.floor(w / 2) + 1, y + 4, Math.floor(w / 2) - 4, h - 7, bagCol, "#ffffff", "#9c8259");
    return;
  }

  if (k === "waiting-bench") {
    drawOutlinedBox(ctx, x + 2, y + 5, w - 4, h - 8, "#7d5130", "#a67042", "#4f311b");
    ctx.fillStyle = "#5fa89b";
    ctx.fillRect(x + 6, y + 12, w - 12, h - 18);
    return;
  }

  if (k === "brooder-lamp") {
    drawOutlinedBox(ctx, x + 2, y + 3, w - 4, h - 5, "#9c6238", "#bf804e", "#633c1e");
    ctx.fillStyle = "#e3bd56";
    ctx.fillRect(x + 6, y + 8, w - 12, h - 14);
    ctx.fillStyle = "rgba(255, 200, 90, 0.35)";
    ctx.fillRect(x + 10, y + 6, w - 20, h - 10);
    ctx.fillStyle = "#ffe570";
    ctx.fillRect(x + 14, y + 14, 5, 5);
    ctx.fillRect(x + w - 22, y + 15, 5, 5);
    return;
  }

  if (k === "grape-press" || k === "wine-rack") {
    if (k === "wine-rack") {
      drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#6b3e22", "#8c5734", "#422412");
      for (let rx = x + 6; rx < x + w - 8; rx += 7) {
        ctx.fillStyle = "#7b2640";
        ctx.fillRect(rx, y + 7, 5, 6);
        ctx.fillRect(rx, y + 16, 5, 6);
        ctx.fillStyle = "#d9a94e";
        ctx.fillRect(rx + 1, y + 9, 3, 2);
      }
    } else {
      // Upgraded Oak Grape Press: solid timber frame, brass screw spindle, deep purple must vat
      const cx = x + Math.floor(w / 2);
      // Must vat base
      drawOutlinedBox(ctx, x + 4, y + 10, w - 8, h - 12, "#8c542e", "#b57445", "#542e16");
      // Deep purple grape-crushed must vat interior
      ctx.fillStyle = "#4a1b5c";
      ctx.fillRect(x + 9, y + 12, w - 18, h - 18);
      ctx.fillStyle = "#7a3b96";
      ctx.fillRect(x + 11, y + 13, w - 22, h - 22);
      ctx.fillStyle = "#a455c4";
      ctx.fillRect(x + 13, y + 14, 8, 3);
      // Slatted oak cage staves across vat
      ctx.fillStyle = "#5c3318";
      for (let sx = x + 12; sx < x + w - 12; sx += 7) {
        ctx.fillRect(sx, y + 12, 2, h - 18);
      }
      // Solid oak timber frame posts + top crossbeam
      drawOutlinedBox(ctx, x + 3, y + 3, 7, h - 6, "#6e4020", "#9c6238", "#422412");
      drawOutlinedBox(ctx, x + w - 10, y + 3, 7, h - 6, "#6e4020", "#9c6238", "#422412");
      drawOutlinedBox(ctx, x + 2, y + 3, w - 4, 7, "#7a4826", "#b07244", "#4d2a14");
      // Brass screw spindle & top T-handle
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(cx - 3, y, 6, 15);
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(cx - 2, y + 1, 4, 13);
      ctx.fillStyle = "#ffe588";
      ctx.fillRect(cx - 8, y + 1, 16, 3);
      ctx.fillStyle = "#8f6520";
      ctx.fillRect(cx - 2, y + 6, 4, 1);
      ctx.fillRect(cx - 2, y + 10, 4, 1);
      // Purple juice catch spout
      ctx.fillStyle = "#8e3ab0";
      ctx.fillRect(cx - 2, y + h - 5, 4, 4);
    }
    return;
  }

  if (k === "tool-rack" || k === "lumber-rack" || k === "sawbench") {
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#7a4a28", "#a66c3e", "#4d2c15");
    if (k === "tool-rack") {
      ctx.fillStyle = "#b5bac9";
      for (let rx = x + 7; rx < x + w - 8; rx += 8) {
        ctx.fillRect(rx, y + 6, 4, 14);
        ctx.fillStyle = "#c98b54";
        ctx.fillRect(rx + 1, y + 12, 2, 10);
        ctx.fillStyle = "#b5bac9";
      }
    } else if (k === "lumber-rack") {
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = row % 2 === 0 ? "#cf935c" : "#b07340";
        ctx.fillRect(x + 5, y + 6 + row * 7, w - 10, 5);
      }
    } else {
      ctx.fillStyle = "#c8d0dc";
      ctx.fillRect(x + Math.floor(w / 2) - 10, y + 7, 20, 4);
      ctx.fillStyle = "#deb887";
      ctx.fillRect(x + 10, y + 14, w - 20, 7);
    }
    return;
  }

  if (k === "quench-barrel") {
    drawOutlinedBox(ctx, x + 4, y + 4, 24, 24, "#50566b", "#70798c", "#2d3240");
    ctx.fillStyle = "#488fc2";
    ctx.fillRect(x + 8, y + 8, 16, 12);
    ctx.fillStyle = "#a3e0ff";
    ctx.fillRect(x + 10, y + 9, 6, 3);
    return;
  }

  if (k === "blast-furnace") {
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#494d5c", "#70758a", "#262833");
    ctx.fillStyle = "#2d303b";
    ctx.fillRect(x + 6, y + 4, w - 12, 6);
    const fx = x + Math.floor(w / 2) - 18;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(fx, y + 10, 36, h - 13);
    ctx.fillStyle = "#241718";
    ctx.fillRect(fx + 2, y + 12, 32, h - 17);
    drawFireGlow(ctx, x + Math.floor(w / 2), y + h - 8, 13, now, x);
    return;
  }

  if (k === "ingot-pile" || k === "coal-bin" || k === "ore-cart") {
    if (k === "ingot-pile") {
      drawOutlinedBox(ctx, x + 3, y + 6, w - 6, h - 8, "#6b4324", "#8c5734", "#422714");
      ctx.fillStyle = "#f2c44e";
      ctx.fillRect(x + 8, y + 9, 14, 7);
      ctx.fillStyle = "#c8d0dc";
      ctx.fillRect(x + 26, y + 9, 14, 7);
      ctx.fillStyle = "#c07a3a";
      ctx.fillRect(x + 17, y + 15, 14, 6);
    } else if (k === "coal-bin") {
      drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 6, "#5c391f", "#7a4f28", "#382110");
      ctx.fillStyle = "#222026";
      ctx.fillRect(x + 6, y + 8, w - 12, h - 14);
      ctx.fillStyle = "#3f3b47";
      ctx.fillRect(x + 10, y + 9, 8, 5);
    } else {
      drawOutlinedBox(ctx, x + 4, y + 4, w - 8, h - 8, "#525763", "#767d8f", "#2d3038");
      ctx.fillStyle = "#8ff0ff";
      ctx.fillRect(x + 10, y + 8, 8, 7);
      ctx.fillStyle = "#f2c44e";
      ctx.fillRect(x + 24, y + 7, 9, 8);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x + 8, y + h - 6, 8, 5);
      ctx.fillRect(x + w - 16, y + h - 6, 8, 5);
    }
    return;
  }

  if (k === "horseshoe-plaque") {
    drawOutlinedBox(ctx, x + 5, y + 4, w - 10, h - 8, "#7a4a28", "#a66c3e", "#4d2c15");
    // Iron horseshoe U-shape
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 10, y + 8, 12, 13);
    ctx.fillStyle = "#8a95a5";
    ctx.fillRect(x + 11, y + 9, 10, 11);
    ctx.fillStyle = "#7a4a28";
    ctx.fillRect(x + 14, y + 9, 4, 8);
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(x + 12, y + 10, 2, 2);
    ctx.fillRect(x + 18, y + 10, 2, 2);
    return;
  }

  if (k === "noticeboard") {
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#7a4a28", "#a66c3e", "#4d2c15");
    ctx.fillStyle = "#c98b54";
    ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
    ctx.fillStyle = "#f4edd8";
    ctx.fillRect(x + 8, y + 7, 14, 14);
    ctx.fillRect(x + 26, y + 8, 16, 12);
    ctx.fillStyle = "#e05a47";
    ctx.fillRect(x + 14, y + 7, 3, 3);
    ctx.fillRect(x + 33, y + 8, 3, 3);
    return;
  }

  // --- 16 Establishment-Specific Specialty Props ---
  if (k === "seed-rack") {
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#8a5630", "#b87b48", "#543018");
    const pktCols = ["#e85448", "#f2c64b", "#5db85a", "#a066cc", "#e88a3a", "#5aa8e6"];
    for (let row = 0; row < 2; row++) {
      const sy = y + 5 + row * 12;
      ctx.fillStyle = "#3a2112";
      ctx.fillRect(x + 5, sy, w - 10, 9);
      for (let px = x + 7; px < x + w - 10; px += 8) {
        const c = pktCols[((px >> 3) + row * 2) % pktCols.length];
        ctx.fillStyle = "#f7f3e6";
        ctx.fillRect(px, sy + 1, 6, 8);
        ctx.fillStyle = c;
        ctx.fillRect(px + 1, sy + 3, 4, 5);
        ctx.fillStyle = "#488f45";
        ctx.fillRect(px + 2, sy + 2, 2, 1);
      }
    }
    return;
  }

  if (k === "hanging-herbs") {
    // Wooden stand & crossbeam with suspended dried lavender, chamomile & sage
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, 6, "#7a4a28", "#a66c3e", "#4d2c15");
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 3, y + 7, 4, h - 10);
    ctx.fillRect(x + w - 7, y + 7, 4, h - 10);
    const herbCols = [
      ["#8c5eb8", "#b388e0"], // lavender
      ["#d9b448", "#fff099"], // chamomile
      ["#5c9466", "#8bc496"], // sage
    ];
    let idx = 0;
    for (let hx = x + 9; hx < x + w - 11; hx += 8) {
      const [body, tip] = herbCols[idx % herbCols.length];
      ctx.fillStyle = "#c9a870";
      ctx.fillRect(hx + 2, y + 7, 2, 3);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(hx, y + 10, 6, 13);
      ctx.fillStyle = body;
      ctx.fillRect(hx + 1, y + 11, 4, 10);
      ctx.fillStyle = tip;
      ctx.fillRect(hx + 1, y + 17, 4, 4);
      idx++;
    }
    return;
  }

  if (k === "privacy-screen") {
    // Pleated teal & ivory medical fold-screen (supports 1x2 or wider)
    const panels = Math.max(2, Math.floor((w - 4) / 9));
    const pw = Math.floor((w - 6) / panels);
    for (let i = 0; i < panels; i++) {
      const px = x + 3 + i * pw;
      const py = y + 3 + (i % 2) * 2;
      const ph = h - 7;
      const isTeal = i % 2 === 0;
      drawOutlinedBox(ctx, px, py, pw, ph, "#9c6438", "#be804e", "#633c1e");
      ctx.fillStyle = isTeal ? "#5da395" : "#f2eee2";
      ctx.fillRect(px + 2, py + 4, Math.max(2, pw - 4), ph - 10);
      ctx.fillStyle = isTeal ? "#82c4b6" : "#ffffff";
      ctx.fillRect(px + 2, py + 4, Math.max(2, pw - 4), 3);
      // Wooden legs
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(px + 1, py + ph - 3, 2, 4);
      ctx.fillRect(px + pw - 3, py + ph - 3, 2, 4);
    }
    return;
  }

  if (k === "weapon-rack") {
    // Iron & timber wall rack displaying copper, silver & gold forged blades/tools
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#4e3426", "#734d38", "#2d1d14");
    ctx.fillStyle = "#353a47";
    ctx.fillRect(x + 4, y + 5, w - 8, 3);
    ctx.fillRect(x + 4, y + h - 8, w - 8, 3);
    const metals = [
      ["#d47a42", "#f2a66d"], // copper
      ["#b8c4d4", "#eef4fc"], // silver
      ["#e0a838", "#ffe388"], // gold
    ];
    let idx = 0;
    for (let wx = x + 8; wx < x + w - 10; wx += 11) {
      const [col, hi] = metals[idx % metals.length];
      // Blade / tool head
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(wx, y + 5, 7, 15);
      ctx.fillStyle = col;
      ctx.fillRect(wx + 1, y + 6, 5, 13);
      ctx.fillStyle = hi;
      ctx.fillRect(wx + 2, y + 6, 2, 12);
      // Crossguard & hilt
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(wx - 1, y + 18, 9, 2);
      ctx.fillStyle = "#7a4a24";
      ctx.fillRect(wx + 2, y + 20, 3, 5);
      idx++;
    }
    return;
  }

  if (k === "quench-trough") {
    // Stone water quenching vat with shimmering water, steam sheen & iron tongs
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 6, "#6b707d", "#9298a6", "#424652");
    ctx.fillStyle = "#2d5f80";
    ctx.fillRect(x + 6, y + 8, w - 12, h - 15);
    ctx.fillStyle = "#5aa4cc";
    ctx.fillRect(x + 8, y + 9, w - 16, h - 19);
    ctx.fillStyle = "#b8ebff";
    ctx.fillRect(x + 10, y + 10, Math.max(4, w - 24), 2);
    // Long iron tongs resting on rim
    ctx.fillStyle = "#353a47";
    ctx.fillRect(x + w - 12, y + 3, 3, 12);
    ctx.fillStyle = "#8a92a6";
    ctx.fillRect(x + w - 11, y + 4, 1, 9);
    // Animated steam wisp
    const drift = Math.round(Math.sin((now || 0) * 0.005 + x) * 2);
    ctx.fillStyle = "rgba(235, 248, 255, 0.55)";
    ctx.fillRect(x + 10 + drift, y + 3, 5, 3);
    ctx.fillRect(x + Math.floor(w / 2) - drift, y + 1, 6, 3);
    return;
  }

  if (k === "mine-cart") {
    // Steel ore cart brimming with copper, silver & mithril ore on timber ties
    ctx.fillStyle = "#4d2f1a";
    ctx.fillRect(x + 6, y + h - 4, w - 12, 3);
    drawOutlinedBox(ctx, x + 3, y + 6, w - 6, h - 11, "#4e5463", "#7b8396", "#2b2f38");
    // Iron reinforcement ribs
    ctx.fillStyle = "#323640";
    ctx.fillRect(x + Math.floor(w / 2) - 2, y + 8, 4, h - 15);
    // Gleaming copper, silver, and mithril ore chunks
    ctx.fillStyle = "#d47a42";
    ctx.fillRect(x + 7, y + 4, 9, 6);
    ctx.fillStyle = "#dce4f0";
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + 3, 10, 7);
    ctx.fillStyle = "#6de0f2";
    ctx.fillRect(x + w - 17, y + 4, 9, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + w - 15, y + 5, 3, 2);
    // Iron wheels
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 8, y + h - 6, 7, 5);
    ctx.fillRect(x + w - 15, y + h - 6, 7, 5);
    ctx.fillStyle = "#8a92a6";
    ctx.fillRect(x + 10, y + h - 5, 3, 3);
    ctx.fillRect(x + w - 13, y + h - 5, 3, 3);
    return;
  }

  if (k === "incubator") {
    // Warm glowing golden egg hatching dome
    drawOutlinedBox(ctx, x + 4, y + 12, w - 8, h - 14, "#8c5630", "#b87a48", "#543018");
    // Glass dome & warm amber glow
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 6, y + 3, w - 12, 13);
    ctx.fillStyle = "#ffd970";
    ctx.fillRect(x + 8, y + 5, w - 16, 10);
    ctx.fillStyle = "rgba(255, 224, 120, 0.35)";
    ctx.fillRect(x + 5, y + 2, w - 10, 15);
    // Straw + speckled eggs inside
    ctx.fillStyle = "#d9a942";
    ctx.fillRect(x + 8, y + 12, w - 16, 4);
    ctx.fillStyle = "#fff9eb";
    ctx.fillRect(x + 10, y + 8, 5, 6);
    ctx.fillRect(x + w - 15, y + 9, 5, 5);
    // Brass heater cap
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + 1, 8, 4);
    return;
  }

  if (k === "saddle-rack") {
    // Dark-oak saddle stand draped with stitched leather saddle & brass stirrups
    drawOutlinedBox(ctx, x + 3, y + 6, w - 6, h - 9, "#5c361d", "#84502b", "#381f0f");
    // Legs
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 5, y + h - 5, 4, 4);
    ctx.fillRect(x + w - 9, y + h - 5, 4, 4);
    // Leather saddle seat & cantle
    drawOutlinedBox(ctx, x + 7, y + 3, w - 18, 14, "#9e522b", "#c47242", "#693216");
    ctx.fillStyle = "#d9a94e";
    ctx.fillRect(x + 11, y + 15, 4, 5); // brass stirrup
    // Coiled leather bridle on right end
    ctx.fillStyle = "#693216";
    ctx.fillRect(x + w - 11, y + 5, 6, 12);
    ctx.fillStyle = "#e0b85a";
    ctx.fillRect(x + w - 9, y + 10, 2, 2);
    return;
  }

  if (k === "chalkboard-menu") {
    // Dark slate framed daily specials board with chalk lettering
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 5, "#7a4a28", "#a66c3e", "#4d2c15");
    ctx.fillStyle = "#242c33";
    ctx.fillRect(x + 5, y + 5, w - 10, h - 12);
    // Chalk header & lines
    ctx.fillStyle = "#f2c46b";
    ctx.fillRect(x + 8, y + 7, w - 16, 2);
    ctx.fillStyle = "#ede9dc";
    ctx.fillRect(x + 8, y + 12, Math.max(8, w - 22), 2);
    ctx.fillRect(x + 8, y + 16, Math.max(6, w - 26), 2);
    ctx.fillStyle = "#8fd4a4";
    ctx.fillRect(x + w - 14, y + 12, 5, 2);
    ctx.fillRect(x + w - 14, y + 16, 5, 2);
    // Chalk ledge
    ctx.fillStyle = "#5c361d";
    ctx.fillRect(x + 4, y + h - 6, w - 8, 3);
    return;
  }

  if (k === "cooling-rack") {
    // Golden brass tiered pastry cooling rack topped with fresh loaves & tarts
    drawOutlinedBox(ctx, x + 3, y + 2, w - 6, h - 4, "#a6782e", "#e0b254", "#6e4d18");
    for (let row = 0; row < 2; row++) {
      const ry = y + 6 + row * 11;
      ctx.fillStyle = "#3a2818";
      ctx.fillRect(x + 5, ry, w - 10, 8);
      // Brass wire grid
      ctx.fillStyle = "#d9a94e";
      ctx.fillRect(x + 5, ry + 6, w - 10, 2);
      // Fresh golden loaves & berry tarts
      ctx.fillStyle = "#d98b3e";
      ctx.fillRect(x + 7, ry + 1, 7, 5);
      ctx.fillStyle = "#f2c46b";
      ctx.fillRect(x + 8, ry + 1, 5, 2);
      ctx.fillStyle = "#d94a64";
      ctx.fillRect(x + 17, ry + 2, 6, 4);
    }
    return;
  }

  if (k === "aging-cask-lg") {
    // Giant horizontal reserve oak tun resting on heavy cradle beams
    const bx = x + 3;
    const by = y + 3;
    const bw = w - 6;
    const bh = h - 7;
    // Heavy cradle beams underneath
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(bx + 6, by + bh - 2, 6, 5);
    ctx.fillRect(bx + bw - 12, by + bh - 2, 6, 5);
    ctx.fillStyle = "#5c3318";
    ctx.fillRect(bx + 7, by + bh - 2, 4, 4);
    ctx.fillRect(bx + bw - 11, by + bh - 2, 4, 4);
    // Horizontal barrel body
    drawOutlinedBox(ctx, bx, by, bw, bh, "#8c542e", "#b87846", "#542e16");
    // Horizontal stave seams
    ctx.fillStyle = "#5c3318";
    ctx.fillRect(bx + 2, by + 7, bw - 4, 1);
    ctx.fillRect(bx + 2, by + 13, bw - 4, 1);
    ctx.fillRect(bx + 2, by + 18, bw - 4, 1);
    // 3 riveted dark iron bands
    for (const hx of [bx + 6, bx + Math.floor(bw / 2) - 2, bx + bw - 10]) {
      ctx.fillStyle = "#353a47";
      ctx.fillRect(hx, by + 1, 4, bh - 2);
      ctx.fillStyle = "#7a8296";
      ctx.fillRect(hx, by + 2, 1, bh - 4);
      ctx.fillStyle = "#b8c0d4";
      ctx.fillRect(hx + 1, by + 5, 2, 2);
      ctx.fillRect(hx + 1, by + bh - 7, 2, 2);
    }
    // Glowing brass bung & tap
    ctx.fillStyle = "#f0c056";
    ctx.fillRect(bx + Math.floor(bw / 2) - 1, by + 9, 3, 4);
    return;
  }

  if (k === "town-crest") {
    // Gilded wall banner & framed town map medallion
    drawOutlinedBox(ctx, x + 4, y + 2, w - 8, h - 4, "#9e2d39", "#d45360", "#611720");
    // Gold border & shield medallion
    ctx.fillStyle = "#e8c468";
    ctx.fillRect(x + 7, y + 5, w - 14, h - 10);
    ctx.fillStyle = "#325c4a";
    ctx.fillRect(x + 9, y + 7, w - 18, h - 14);
    // Valley tree/star crest
    ctx.fillStyle = "#f5d76e";
    ctx.fillRect(x + Math.floor(w / 2) - 2, y + 9, 4, 8);
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + 11, 8, 4);
    return;
  }

  if (k === "sawhorse") {
    // Timber carpentry sawhorse & curled wood shavings
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 6, y + 11, 5, h - 13);
    ctx.fillRect(x + w - 11, y + 11, 5, h - 13);
    ctx.fillStyle = "#7a4a24";
    ctx.fillRect(x + 7, y + 12, 3, h - 15);
    ctx.fillRect(x + w - 10, y + 12, 3, h - 15);
    // Top beam & sawn cedar board
    drawOutlinedBox(ctx, x + 3, y + 7, w - 6, 7, "#b57845", "#dba06b", "#6e4220");
    ctx.fillStyle = "#e8c587";
    ctx.fillRect(x + 8, y + 4, w - 16, 4);
    // Curled golden shavings on floor
    ctx.fillStyle = "#f2cf88";
    ctx.fillRect(x + 12, y + h - 5, 5, 3);
    ctx.fillRect(x + Math.floor(w / 2), y + h - 4, 6, 2);
    ctx.fillRect(x + w - 18, y + h - 6, 4, 3);
    return;
  }

  if (k === "blueprint-desk") {
    // Drafting table spread with architectural parchment/cyan blueprints & brass compass
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 4, y + h - 10, 6, 9);
    ctx.fillRect(x + w - 10, y + h - 10, 6, 9);
    drawOutlinedBox(ctx, x + 2, y + 4, w - 4, h - 11, "#9c6238", "#c98b54", "#6b3f20");
    // Architectural blueprint sheet
    drawOutlinedBox(ctx, x + 7, y + 6, w - 22, h - 16, "#2c5b8c", "#3e78b5", "#1c3d61");
    ctx.fillStyle = "#dceeff";
    ctx.fillRect(x + 10, y + 9, w - 28, 1);
    ctx.fillRect(x + 10, y + 13, w - 32, 1);
    ctx.fillRect(x + 12, y + 9, 1, 6);
    ctx.fillRect(x + 20, y + 9, 1, 6);
    // Rolled scroll tube & brass compass
    ctx.fillStyle = "#efe5c8";
    ctx.fillRect(x + w - 13, y + 7, 7, 10);
    ctx.fillStyle = "#f0c056";
    ctx.fillRect(x + w - 18, y + 13, 4, 4);
    return;
  }

  if (k === "rolling-ladder") {
    // Tall library shelf backing + angled sliding oak ladder with brass rail hooks
    drawOutlinedBox(ctx, x + 2, y + 1, w - 4, h - 3, "#5e361c", "#84502b", "#381e0e");
    ctx.fillStyle = "#2b160a";
    ctx.fillRect(x + 5, y + 5, w - 10, 7);
    ctx.fillRect(x + 5, y + 15, w - 10, 7);
    // Brass top track rail
    ctx.fillStyle = "#f0c056";
    ctx.fillRect(x + 4, y + 3, w - 8, 2);
    // Wooden sliding ladder rails & rungs
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 7, y + 3, 4, h - 4);
    ctx.fillRect(x + w - 11, y + 3, 4, h - 4);
    ctx.fillStyle = "#c98b54";
    ctx.fillRect(x + 8, y + 4, 2, h - 6);
    ctx.fillRect(x + w - 10, y + 4, 2, h - 6);
    for (let ry = y + 8; ry < y + h - 4; ry += 5) {
      ctx.fillStyle = "#e2ad74";
      ctx.fillRect(x + 10, ry, w - 20, 2);
    }
    return;
  }

  if (k === "stew-pot") {
    // Bubbling cast-iron cauldron hearth
    drawOutlinedBox(ctx, x + 3, y + 6, w - 6, h - 8, "#4b4652", "#6c6675", "#29262e");
    // Glowing embers beneath pot
    const pulse = Math.round(Math.sin((now || 0) * 0.008 + x));
    ctx.fillStyle = "#d94e1f";
    ctx.fillRect(x + 8, y + h - 7, w - 16, 4);
    ctx.fillStyle = "#ff9924";
    ctx.fillRect(x + 10, y + h - 7, w - 20, 2);
    // Cast-iron cauldron belly
    drawOutlinedBox(ctx, x + 6, y + 4, w - 12, 16, "#2c3038", "#4f5663", "#181a1f");
    // Savory stew surface & animated bubbles
    ctx.fillStyle = "#d98236";
    ctx.fillRect(x + 9, y + 6, w - 18, 7);
    ctx.fillStyle = "#ffe082";
    ctx.fillRect(x + 11 + pulse, y + 7, 3, 3);
    ctx.fillRect(x + w - 16 - pulse, y + 9, 2, 2);
    // Wooden ladle handle
    ctx.fillStyle = "#b87a45";
    ctx.fillRect(x + w - 12, y + 1, 3, 7);
    return;
  }

  if (k === "stall-wall-h") {
    // Classic box-stall oak kickboard + wrought-iron vertical bars + brass hitching ring
    drawOutlinedBox(ctx, x + 1, y + 14, w - 2, h - 15, "#875329", "#b37640", "#543015");
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 2, y + 2, 5, h - 4);
    ctx.fillRect(x + w - 7, y + 2, 5, h - 4);
    ctx.fillStyle = "#6e401d";
    ctx.fillRect(x + 3, y + 3, 3, h - 6);
    ctx.fillRect(x + w - 6, y + 3, 3, h - 6);
    // Top rail bar
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, 4, "#9e6334", "#c78950", "#5e3619");
    // Vertical iron grill bars between upper rail and kickboard
    for (let bx = x + 12; bx < x + w - 10; bx += 8) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(bx, y + 6, 3, 9);
      ctx.fillStyle = "#6c7685";
      ctx.fillRect(bx + 1, y + 6, 1, 9);
    }
    // Brass hitching ring
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(x + w - 12, y + 16, 4, 4);
    ctx.fillStyle = "#543015";
    ctx.fillRect(x + w - 11, y + 17, 2, 2);
    return;
  }

  if (k === "stall-rail-v") {
    // Vertical timber pen divider posts and horizontal slats
    for (let py = y + 4; py < y + h - 4; py += Math.max(18, Math.floor(h / 2) - 2)) {
      drawOutlinedBox(ctx, x + 8, py, w - 16, 10, "#875329", "#b37640", "#543015");
    }
    drawOutlinedBox(ctx, x + 11, y + 2, w - 22, h - 4, "#754621", "#9c6234", "#472710");
    return;
  }

  if (k === "bridle-rack") {
    // Timber wall rack with coiled leather bridles, halter, and glowing stable lantern
    drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 5, "#6b3e1f", "#945b33", "#40220f");
    // Coiled brown leather bridle & brass buckle on left
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + 7, y + 6, 12, 16);
    ctx.fillStyle = "#7a3b1a";
    ctx.fillRect(x + 9, y + 8, 8, 12);
    ctx.fillStyle = "#3a1c0c";
    ctx.fillRect(x + 11, y + 10, 4, 8);
    ctx.fillStyle = "#f0c056";
    ctx.fillRect(x + 12, y + 7, 2, 2);
    // Warm hanging brass stable lantern on right
    const lx = x + w - 18;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(lx, y + 5, 10, 15);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(lx + 2, y + 8, 6, 9);
    ctx.fillStyle = "#fff6c2";
    ctx.fillRect(lx + 4, y + 10, 2, 5);
    return;
  }

  if (k === "grooming-box") {
    // Open oak grooming tote with dandy brush, folded saddle blanket, and apple bucket
    drawOutlinedBox(ctx, x + 3, y + 7, Math.floor(w * 0.56), h - 10, "#8f592d", "#bc7c47", "#543015");
    // Folded crimson saddle blanket & wooden curry brush inside box
    ctx.fillStyle = "#b83c38";
    ctx.fillRect(x + 6, y + 5, 11, 7);
    ctx.fillStyle = "#e0b354";
    ctx.fillRect(x + 18, y + 6, 8, 5);
    // Wooden bucket brimming with shiny red apples
    const bx = x + Math.floor(w * 0.6);
    drawOutlinedBox(ctx, bx, y + 8, w - (bx - x) - 3, h - 10, "#754624", "#9e6638", "#472710");
    ctx.fillStyle = "#d9362b";
    ctx.fillRect(bx + 3, y + 4, 6, 6);
    ctx.fillRect(bx + 10, y + 5, 6, 5);
    ctx.fillStyle = "#ffd4c2";
    ctx.fillRect(bx + 4, y + 5, 2, 2);
    return;
  }

  if (k === "mud-bath") {
    // Soft clay-rimmed indoor mud wallow for happy pigs
    ctx.fillStyle = "#5c3d24";
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillRect(x + 2, y + 8, w - 4, h - 16);
    ctx.fillStyle = "#3f2716";
    ctx.fillRect(x + 7, y + 7, w - 14, h - 14);
    ctx.fillStyle = "#6e4a2e";
    ctx.fillRect(x + 12, y + 11, Math.max(8, w - 34), 3);
    const glint = Math.round(Math.sin((now || 0) * 0.004) * 2);
    ctx.fillStyle = "#8c613e";
    ctx.fillRect(x + 18 + glint, y + Math.floor(h / 2) + 2, 6, 3);
    ctx.fillRect(x + w - 26 - glint, y + Math.floor(h / 2) - 4, 5, 2);
    return;
  }

  if (k === "truffle-crate") {
    // Harvest crate brimming with dark Forest Truffles and turnips
    drawOutlinedBox(ctx, x + 3, y + 5, w - 6, h - 7, "#8c562c", "#ba7d49", "#522f15");
    ctx.fillStyle = "#4d2f24";
    ctx.fillRect(x + 7, y + 8, w - 14, 10);
    // Dark bumpy truffles + turnips
    ctx.fillStyle = "#2b1914";
    ctx.fillRect(x + 9, y + 7, 7, 7);
    ctx.fillRect(x + 19, y + 8, 7, 6);
    ctx.fillStyle = "#8a5a44";
    ctx.fillRect(x + 11, y + 8, 2, 2);
    ctx.fillRect(x + 21, y + 9, 2, 2);
    ctx.fillStyle = "#f2e6ff";
    ctx.fillRect(x + w - 18, y + 7, 7, 7);
    ctx.fillStyle = "#b84592";
    ctx.fillRect(x + w - 18, y + 6, 7, 3);
    return;
  }

  if (k === "pig-plaque") {
    // Rustic wooden plaque with pink pig snout emblem
    drawOutlinedBox(ctx, x + 4, y + 3, w - 8, h - 6, "#754624", "#a36b3c", "#472710");
    ctx.fillStyle = "#f5d7b0";
    ctx.fillRect(x + 8, y + 6, w - 16, h - 12);
    ctx.fillStyle = "#f498b0";
    ctx.fillRect(x + Math.floor(w / 2) - 7, y + 8, 14, 9);
    ctx.fillStyle = "#bd4e6c";
    ctx.fillRect(x + Math.floor(w / 2) - 4, y + 11, 2, 3);
    ctx.fillRect(x + Math.floor(w / 2) + 2, y + 11, 2, 3);
    return;
  }

  if (k === "horse-stall-door") {
    // Classic wooden Dutch horse ranch stall gate with heavy corner posts, vertical planks, X-brace, iron hinges & brass latch
    const innerL = x + 6;
    const innerR = x + w - 6;
    const doorW = innerR - innerL;
    const topY = y + 3;
    const botY = y + h - 2;
    const doorH = botY - topY;
    // Top wooden latch rail across the gate
    drawOutlinedBox(ctx, x + 2, topY, w - 4, 5, "#8f582b", "#ba7c46", "#522f15");
    // Slatted oak door panel
    drawOutlinedBox(ctx, innerL, topY + 3, doorW, doorH - 3, "#9e6535", "#ba7e48", "#5c3518");
    ctx.fillStyle = "#663d1c";
    for (let px = innerL + 6; px < innerR - 4; px += 7) {
      ctx.fillRect(px, topY + 5, 1, doorH - 7);
    }
    // Crisp X-brace diagonal cross-beams
    const steps = Math.max(8, Math.floor(doorW / 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx1 = Math.round(innerL + 2 + t * (doorW - 7));
      const by1 = Math.round(topY + 5 + t * (doorH - 9));
      const by2 = Math.round(botY - 5 - t * (doorH - 9));
      ctx.fillStyle = "#6b3f1d";
      ctx.fillRect(bx1, by1, 4, 3);
      ctx.fillRect(bx1, by2, 4, 3);
      ctx.fillStyle = "#c78b52";
      ctx.fillRect(bx1 + 1, by1, 2, 1);
      ctx.fillRect(bx1 + 1, by2, 2, 1);
    }
    // Heavy dark-oak vertical gate posts framing left and right
    drawOutlinedBox(ctx, x + 1, y + 1, 6, h - 2, "#6e401d", "#9c6234", "#3d200d");
    drawOutlinedBox(ctx, x + w - 7, y + 1, 6, h - 2, "#6e401d", "#9c6234", "#3d200d");
    // Wrought-iron strap hinges on left side
    ctx.fillStyle = "#2e2c33";
    ctx.fillRect(x + 4, topY + 6, 9, 3);
    ctx.fillRect(x + 4, botY - 8, 9, 3);
    ctx.fillStyle = "#575361";
    ctx.fillRect(x + 5, topY + 6, 6, 1);
    ctx.fillRect(x + 5, botY - 8, 6, 1);
    // Brass sliding bolt latch on right side
    ctx.fillStyle = "#2e2c33";
    ctx.fillRect(x + w - 13, topY + 6, 8, 4);
    ctx.fillStyle = "#e8b948";
    ctx.fillRect(x + w - 12, topY + 7, 6, 2);
    return;
  }

  if (k === "hay-stack") {
    // Tall, plump stacked golden hay bales tied with twine and bristling straw wisps
    const botY = y + h;
    // Bottom bale spanning width
    drawOutlinedBox(ctx, x + 2, y + 10, w - 4, h - 12, "#d9a938", "#f5d873", "#9e701e");
    // Twine cords & straw highlights on bottom bale
    ctx.fillStyle = "#6e431c";
    ctx.fillRect(x + 4, y + 15, w - 8, 2);
    ctx.fillRect(x + 4, botY - 6, w - 8, 1);
    ctx.fillStyle = "#fff0a8";
    ctx.fillRect(x + 6, y + 12, Math.max(6, w - 14), 2);
    // Offset upper bale stacked cleanly on top
    const topW = Math.max(18, w - 10);
    const topX = x + Math.floor((w - topW) / 2);
    drawOutlinedBox(ctx, topX, y + 1, topW, 14, "#e3b542", "#fae387", "#a87922");
    ctx.fillStyle = "#6e431c";
    ctx.fillRect(topX + 2, y + 7, topW - 4, 2);
    ctx.fillStyle = "#fff4bd";
    ctx.fillRect(topX + 4, y + 3, Math.max(4, topW - 10), 2);
    // Jagged golden straw wisps sticking out from sides and top
    ctx.fillStyle = "#f7de7e";
    ctx.fillRect(x, y + 14, 3, 2);
    ctx.fillRect(x + w - 3, y + 17, 3, 2);
    ctx.fillRect(topX - 2, y + 5, 3, 2);
    ctx.fillRect(topX + topW - 1, y + 8, 3, 2);
    ctx.fillStyle = "#fff0a8";
    ctx.fillRect(topX + 5, y - 1, 3, 2);
    ctx.fillRect(topX + topW - 9, y, 4, 2);
    return;
  }

  if (k === "hay-pile") {
    // Organic tufted loose golden hay mound scattered on stall/barn floor (non-solid floor layer)
    const cx = x + Math.floor(w * 0.5);
    const cy = y + Math.floor(h * 0.5);
    const rx = Math.max(10, Math.floor(w * 0.36));
    const ry = Math.max(7, Math.floor(h * 0.32));
    // Soft warm amber shadow skirt
    ctx.fillStyle = "#8a5e18";
    ctx.fillRect(cx - rx - 2, cy - ry + 3, rx * 2 + 4, ry * 2 - 2);
    ctx.fillRect(cx - rx + 4, cy - ry - 1, rx * 2 - 8, ry * 2 + 4);
    // Rich golden straw mound layers
    ctx.fillStyle = "#c9942a";
    ctx.fillRect(cx - rx, cy - ry + 2, rx * 2, ry * 2 - 3);
    ctx.fillRect(cx - rx + 5, cy - ry, rx * 2 - 10, ry * 2);
    ctx.fillStyle = "#e6b83e";
    ctx.fillRect(cx - rx + 5, cy - ry + 3, rx * 2 - 10, ry * 2 - 6);
    // Individual crisscrossed straw tufts & wisps (broken up organically so it reads as loose hay, not a mat)
    const tufts = [
      [-0.7, -0.3, 10, 2, "#f7de7e"],
      [0.1, -0.5, 9, 2, "#fff2b3"],
      [-0.5, 0.2, 12, 2, "#f7de7e"],
      [0.2, 0.3, 10, 2, "#f7de7e"],
      [-0.2, -0.1, 8, 3, "#b87f20"],
      [0.35, -0.15, 7, 2, "#b87f20"],
      [-0.85, 0.05, 6, 2, "#deb13e"],
      [0.65, 0.1, 7, 2, "#deb13e"],
      [-0.1, 0.6, 8, 2, "#f7de7e"],
      [-0.35, -0.65, 7, 2, "#e6be4c"],
    ];
    for (const [ox, oy, tw, th, col] of tufts) {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(cx + ox * rx), Math.round(cy + oy * ry), tw, th);
    }
    return;
  }

  // Fallback box
  drawOutlinedBox(ctx, x + 2, y + 2, w - 4, h - 4, "#9c6438", "#bf8250", "#663e20");
}

if (typeof module !== "undefined") {
  module.exports = { INTERIOR_ZONES, LIBRARY_BOOKS };
}
