/* Suncrest Winery — 1F Tasting Hall & Cellar + 2F Vintner Residence. */
(function (root) {
  const specs = [
    {
      id: "int_winery",
      name: "Suncrest Winery",
      w: 20, h: 15, mx: 10, ix: 10, iy: 13,
      to: "town_east", rtx: 25, rty: 9,
      floorStyle: "wine-cellar", wallStyle: "stone",
      residents: "Suncrest Tasting Hall (1F)",
      extraExits: [
        {
          x0: 17, y0: 2, x1: 18, y1: 2,
          to: "int_winery_2f",
          spawnX: 13 * 16 + 8,
          spawnY: 4 * 16 + 8,
          dir: "down",
        },
        {
          x0: 19, y0: 7, x1: 19, y1: 8,
          to: "town_east",
          spawnX: 29 * 16 + 8,
          spawnY: 7 * 16 + 8,
          dir: "right",
          isSideDoor: true,
          label: "Vineyard",
        },
      ],
      furniture: [
        { tx: 9, ty: 7, w: 2, h: 5, kind: "rug-red", solid: false },
        { tx: 4, ty: 8, w: 4, h: 3, kind: "rug-red", solid: false },
        { tx: 17, ty: 7, w: 2, h: 2, kind: "rug-red", solid: false },
        { tx: 17, ty: 2, w: 2, h: 2, kind: "stairs-up", solid: false, label: "Stairs to 2F Vintner Residence" },
        { tx: 8, ty: 5, w: 4, h: 1, kind: "tasting-bar", solid: true, shop: "winery", label: "Suncrest Vintage Tasting Bar" },
        { tx: 2, ty: 2, w: 2, h: 1, kind: "grape-press", solid: true, label: "Oak Grape Press", inspect: "A heavy oak screw press stained deep purple from autumn grape harvests." },
        { tx: 5, ty: 2, w: 2, h: 1, kind: "aging-cask-lg", solid: true, label: "Grand Harvest Tun No. 1", inspect: "Massive horizontal reserve oak tun stamped 'Suncrest Year 7'." },
        { tx: 12, ty: 2, w: 2, h: 1, kind: "aging-cask-lg", solid: true, label: "Suncrest Reserve Tun No. 2", inspect: "Slow-fermenting valley grape reserve resting on heavy oak cradle beams." },
        { tx: 15, ty: 2, w: 2, h: 1, kind: "chalkboard-menu", solid: true, label: "Cellar Vintage List", inspect: "Tasting notes on Wild Berry Vintage, Autumn Apple Cider, and Reserve Grape." },
        { tx: 2, ty: 6, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Tasting Cask" },
        { tx: 2, ty: 8, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Cellar Barrel" },
        { tx: 2, ty: 10, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Oak Cooperage Keg" },
        { tx: 2, ty: 12, w: 2, h: 1, kind: "aging-cask-lg", solid: true, label: "Spiced Orchard Reserve Tun", inspect: "Giant reserve cask infused with autumn apple and cinnamon bark." },
        { tx: 18, ty: 5, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Berry Wine Cask", inspect: "Sweet summer strawberry and wild grape wine aging in oak." },
        { tx: 18, ty: 10, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Spiced Cider Cask", inspect: "Crisp orchard apple cider infused with cinnamon and clove." },
        { tx: 14, ty: 6, w: 3, h: 1, kind: "wine-rack", solid: true, label: "Vintage Cabernet Rack", inspect: "Dusty cellar bottles resting horizontally behind cedar latticework." },
        { tx: 14, ty: 11, w: 3, h: 1, kind: "wine-rack", solid: true, label: "Bottled Reserve Rack", inspect: "Rows of corked Suncrest vintages labeled by harvest year." },
        { tx: 17, ty: 11, w: 2, h: 1, kind: "grape-press", solid: true, label: "Autumn Berry Press", inspect: "Fresh berry must glistens beneath a gleaming brass screw spindle." },
        { tx: 4, ty: 9, w: 1, h: 1, kind: "chair", facing: "right", solid: true },
        { tx: 5, ty: 9, w: 2, h: 1, kind: "table", solid: true, label: "Tasting Table", inspect: "Crystal tasting glasses and a slate platter await guests." },
        { tx: 7, ty: 9, w: 1, h: 1, kind: "chair", facing: "left", solid: true },
        { tx: 5, ty: 10, w: 1, h: 1, kind: "chair", facing: "up", solid: true },
      ],
    },
    {
      id: "int_winery_2f",
      name: "Suncrest Winery — 2F Home",
      w: 16, h: 12, mx: null, ix: 13, iy: 4,
      floorStyle: "wood-warm", wallStyle: "plaster",
      residents: "Corwin & Delphine",
      exits: [
        {
          x0: 13, y0: 2, x1: 14, y1: 2,
          to: "int_winery",
          spawnX: 17 * 16 + 8,
          spawnY: 4 * 16 + 8,
          dir: "down",
        },
      ],
      furniture: [
        { tx: 6, ty: 7, w: 4, h: 2, kind: "rug-red", solid: false },
        { tx: 13, ty: 2, w: 2, h: 2, kind: "stairs-down", solid: false, label: "Stairs to Tasting Hall (1F)" },
        { tx: 2, ty: 3, w: 3, h: 2, kind: "bed-double", solid: true, label: "Corwin & Delphine's Bed", inspect: "A quilted burgundy bedspread warmed by the afternoon sun." },
        { tx: 6, ty: 2, w: 2, h: 1, kind: "bookshelf", solid: true, label: "Vineyard Ledger Shelf", inspect: "Ledgers of rainfall, sugar Brix readings, and vintage tasting notes." },
        { tx: 9, ty: 2, w: 3, h: 1, kind: "kitchen", solid: true, label: "Vintner's Kitchen", inspect: "Simmering grape-leaf stew and crusty bread scent the upstairs loft." },
        { tx: 11, ty: 8, w: 1, h: 1, kind: "armchair", facing: "right", solid: true },
        { tx: 12, ty: 8, w: 2, h: 1, kind: "table", solid: true, label: "Supper Table", inspect: "Set for two with stoneware mugs and a small decanter of grape juice." },
        { tx: 14, ty: 8, w: 1, h: 1, kind: "armchair", facing: "left", solid: true },
        { tx: 2, ty: 9, w: 1, h: 1, kind: "wine-barrel", solid: true, label: "Family Reserve Cask", inspect: "Corwin's private small-batch cask saved for anniversary toasts." },
      ],
    },
  ];

  root.ESTABLISHMENT_SPECS = (root.ESTABLISHMENT_SPECS || []).concat(specs);
  if (typeof module !== "undefined" && module.exports) module.exports = specs;
})(typeof globalThis !== "undefined" ? globalThis : window);
