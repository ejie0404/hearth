(function (root) {
  const specs = [
    {
      id: "int_grocery",
      name: "Brindlewick Grocery",
      w: 18, h: 14, mx: 9, ix: 9, iy: 12,
      to: "town", rtx: 6, rty: 9,
      floorStyle: "tile-market", wallStyle: "plaster",
      residents: "Mei's Store (1F)",
      extraExits: [
        { x0: 15, y0: 2, x1: 16, y1: 2, to: "int_grocery_2f", spawnX: 13 * 16 + 8, spawnY: 4 * 16 + 8, dir: "down" },
      ],
      furniture: [
        { tx: 7, ty: 8, w: 4, h: 3, kind: "rug-floral", solid: false },
        { tx: 15, ty: 2, w: 2, h: 2, kind: "stairs-up", solid: false, label: "Stairs to 2F Apartment" },
        { tx: 7, ty: 5, w: 4, h: 1, kind: "counter-cashier", solid: true, shop: "seeds", label: "Grocery Checkout & Cashier" },
        { tx: 2, ty: 2, w: 3, h: 1, kind: "seed-rack", solid: true, label: "Heirloom Seed Packet Rack", inspect: "Hand-labeled packets of turnip, potato, and melon seeds." },
        { tx: 5, ty: 2, w: 2, h: 1, kind: "hanging-herbs", solid: true, label: "Dried Culinary Herbs", inspect: "Bundles of valley sage, rosemary, and chamomile suspended to dry." },
        { tx: 11, ty: 2, w: 1, h: 1, kind: "flower-vase", solid: true, label: "Counter Bouquet" },
        { tx: 12, ty: 2, w: 2, h: 1, kind: "produce-bin", solid: true, label: "Fresh Orchard Crate", inspect: "Crisp valley apples and pears stacked in slatted crates." },
        { tx: 2, ty: 5, w: 2, h: 1, kind: "seed-rack", solid: true, label: "Seasonal Flower Seeds", inspect: "Bright packets of cosmos, strawberry, and pumpkin seeds." },
        { tx: 14, ty: 5, w: 2, h: 1, kind: "flour-sacks", solid: true, label: "Bulk Grain & Sugar Sacks", inspect: "Plump burlap sacks of stone-ground flour and raw sugar." },
        { tx: 2, ty: 8, w: 3, h: 1, kind: "grocery-shelf", solid: true, label: "Canned Goods & Spices", inspect: "Tin jars of valley herbs, sea salt, and pickled greens." },
        { tx: 2, ty: 11, w: 3, h: 1, kind: "grocery-shelf", solid: true, label: "Baking Staples & Pantry", inspect: "Sacks of stone-ground flour, honey jars, and rolled oats." },
        { tx: 13, ty: 7, w: 3, h: 1, kind: "produce-bin", solid: true, label: "Farm Vegetable Bins", inspect: "Freshly washed carrots, cabbages, and leafy greens." },
        { tx: 13, ty: 10, w: 3, h: 1, kind: "grocery-shelf", solid: true, label: "Jams & Preserves Aisle", inspect: "Jars of strawberry jam sparkle in the afternoon light." },
        { tx: 6, ty: 11, w: 1, h: 1, kind: "shopping-basket", solid: true, label: "Hand Baskets", inspect: "Woven wicker baskets stacked neatly by the entrance." },
        { tx: 11, ty: 11, w: 2, h: 1, kind: "chalkboard-menu", solid: true, label: "Daily Produce Specials", inspect: "Chalk lettering announces today's crispest orchard harvests." },
      ],
    },
    {
      id: "int_grocery_2f",
      name: "Brindlewick Grocery — 2F Home",
      w: 16, h: 12, mx: null, ix: 13, iy: 4,
      floorStyle: "wood-warm", wallStyle: "plaster",
      residents: "Mei, Grandpa Silas & Leo",
      exits: [
        { x0: 13, y0: 2, x1: 14, y1: 2, to: "int_grocery", spawnX: 15 * 16 + 8, spawnY: 4 * 16 + 8, dir: "down" },
      ],
      furniture: [
        { tx: 6, ty: 7, w: 4, h: 2, kind: "rug-floral", solid: false },
        { tx: 13, ty: 2, w: 2, h: 2, kind: "stairs-down", solid: false, label: "Stairs to Grocery 1F" },
        { tx: 2, ty: 3, w: 2, h: 2, kind: "bed-single", solid: true, label: "Mei's Bed" },
        { tx: 5, ty: 3, w: 2, h: 2, kind: "bed-single", solid: true, label: "Grandpa Silas's Bed" },
        { tx: 7, ty: 3, w: 1, h: 1, kind: "chair-rock", facing: "down", solid: true, label: "Grandpa Silas's Rocker", inspect: "A worn oak rocking chair beside a neat stack of almanacs." },
        { tx: 9, ty: 2, w: 3, h: 1, kind: "kitchen", solid: true, label: "Family Kitchen", inspect: "Silas's simmering pot of vegetable soup smells wonderful." },
        { tx: 2, ty: 9, w: 2, h: 2, kind: "bed-kid", solid: true, label: "Leo's Bed", inspect: "A wooden toy beetle sits tucked neatly by Leo's pillow." },
        { tx: 11, ty: 8, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
        { tx: 12, ty: 8, w: 2, h: 1, kind: "table", solid: true, label: "Family Dining Table" },
        { tx: 14, ty: 8, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
      ],
    },
  ];
  root.ESTABLISHMENT_SPECS = (root.ESTABLISHMENT_SPECS || []).concat(specs);
  if (typeof module !== "undefined" && module.exports) module.exports = specs;
})(typeof globalThis !== "undefined" ? globalThis : window);
