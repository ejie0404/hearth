/* Hearthroot villagers: who they are, where they are each hour, what they like, and what they say.
   Schedule x/y are source pixels (feet position) in that zone; hours run 6–26 (26 = 2 AM).
   days = weekday indices (0 = Sun). First matching slot wins; no match = at home (not on the map).
   hours = when a shopkeeper's shop is open (24h); they stand at their shop slot a bit longer than that.
   recolor swaps colors on a base sprite sheet so new villagers have a look until they get real art. */

const ITEM_PREFS_PTS = { love: 80, like: 40, neutral: 15, dislike: -30 };
const TALK_PTS = 10;
const PTS_PER_HEART = 100;
const MAX_HEARTS = 10;

const CHARACTERS = [
  {
    id: "mei", name: "Mei", role: "General Store", sheet: "npcs", prefix: "mei",
    birthday: [3, 12], hint: "Brindlewick Square, by the General Store",
    hours: { open: 9, close: 17, closedDay: 0 },
    loves: ["strawberry", "flower-pink"], likes: ["turnip", "egg", "tomato"], dislikes: ["fish-small"],
    reward: { at: 4, text: "Here, I put aside a few turnip seed packets for you. On the house!", give: { seeds: { turnip: 6 } } },
    schedule: [
      { zone: "town", x: 104, y: 118.4, from: 7, to: 19, days: [1, 2, 3, 4, 5, 6], shop: true },
      { zone: "forest", x: 184, y: 200, from: 10, to: 16, days: [0] },
      { zone: "town", x: 376, y: 152, from: 19, to: 22 },
    ],
    intro: "Oh, you're the new farmer at Wickstead Hollow! I'm Mei. I run the general store, so if it grows, I probably sell the seed for it!",
    lines: [
      ["Morning! If your pouch is overflowing, I sell bigger bags. They're not cheap, though!", "Don't forget: seeds only sprout in their own season."],
      ["You're getting a real farmer's tan! It suits you.", "I saved the plumpest seed packets for you. Don't tell anyone."],
      ["The store feels brighter when you stop by. Is that silly?", "Some evenings I sit by the fountain and wonder what you're growing out there."],
    ],
  },
  {
    id: "bram", name: "Bram", role: "Blacksmith", sheet: "npcs", prefix: "bram",
    birthday: [6, 3], hint: "Brindlewick Square, by the Blacksmith",
    hours: { open: 10, close: 16, closedDay: 4 },
    loves: ["corn", "pumpkin"], likes: ["potato", "fresh-milk"], dislikes: ["flower-pink", "flower-blue"],
    reward: { at: 4, text: "Had some leftover materials. Take 'em. Better in your hands than gathering dust.", give: { wood: 5, stone: 5 } },
    schedule: [
      { zone: "town", x: 264, y: 118.4, from: 7, to: 19, days: [0, 1, 2, 3, 5, 6], shop: true },
      { zone: "harbor", x: 232, y: 216, from: 9, to: 15, days: [4] },
      { zone: "town", x: 296, y: 150, from: 19, to: 23 },
    ],
    intro: "Name's Bram. I keep the forge hot. Bring me ore from the Old Mine and I'll smelt it into bars, then make your tools sing.",
    lines: [
      ["Hmph. Busy. But I've always got time for a farmer with good calluses.", "Bring me ore from the Old Mine. I'll smelt it into bars and make those tools of yours worth swinging."],
      ["Your swing's improving. I can tell by the dents.", "Thursdays I fish at the harbor. Don't tell Finn I'm bad at it."],
      ["I forged my first hoe for a farmer just like you. Good to see the Hollow worked again.", "Need a hand at the farm, just ask. My hands are big. Useful."],
    ],
  },
  {
    id: "hana", name: "Hana", role: "Rosewood Inn", sheet: "town_npcs", prefix: "hana",
    birthday: [4, 20], hint: "Rosewood Inn, Brindlewick Square",
    hours: { open: 7, close: 22 },
    loves: ["gold-milk", "strawberry", "melon"], likes: ["egg", "fresh-milk", "potato", "cabbage", "carrot"], dislikes: [],
    reward: { at: 4, text: "Guests keep tipping extra for dishes made with your produce. This share is yours!", give: { gold: 150 } },
    schedule: [{ zone: "town", x: 424, y: 118.4, from: 6, to: 24, shop: true }],
    intro: "Welcome to the Rosewood Inn! I'm Hana. Tired farmers are my favorite customers. Sit, eat, rest.",
    lines: [
      ["Busy day? The soup's on whenever you need it.", "Half the town ends up here by evening. Best place for gossip."],
      ["I tried a new recipe with your vegetables. Everyone asked where they came from!", "Mei and Bram argue over the last slice of pie every night. It's adorable."],
      ["When I see your lantern coming down the road, I put the kettle on.", "You're part of this town now. The inn wouldn't feel right without you."],
    ],
  },
  {
    id: "johnny", name: "Mayor Johnny", role: "Mayor", sheet: "town_npcs", prefix: "mayor",
    birthday: [9, 1], hint: "Brindlewick Square, daytime",
    loves: ["fish-gold"], likes: ["corn", "turnip", "egg", "pumpkin"], dislikes: ["fish-small"],
    reward: { at: 4, text: "The town council approved a small grant for our hardest-working farmer. Congratulations!", give: { gold: 300 } },
    schedule: [
      { zone: "farm", x: 200, y: 136, from: 7, to: 9, days: [1] },
      { zone: "town", x: 336, y: 296, from: 8, to: 18, patrol: [272, 368] },
      { zone: "town", x: 440, y: 152, from: 18, to: 22 },
    ],
    intro: "Ah, our new farmer! Mayor Johnny, at your service. Brindlewick is small, but we've got big hearts!",
    lines: [
      ["A fine day for civic pride! And farming. Mostly farming.", "Every crop you ship puts Brindlewick on the map!"],
      ["The townsfolk speak highly of you. I've started taking notes.", "I check on Wickstead Hollow on Monday mornings. Official business. And the fresh air."],
      ["When I'm old and grey (er, greyer) I'll tell everyone I welcomed you to town.", "Between you and me, you're the best thing to happen to Brindlewick in years."],
    ],
  },
  {
    id: "finn", name: "Captain Finn", role: "Harbor captain", sheet: "town_npcs", prefix: "finn",
    birthday: [7, 15], hint: "Breezy Harbor, by the piers",
    loves: ["fish-bream", "fish-gold"], likes: ["fish-trout", "potato", "tomato"], dislikes: ["flower-pink", "flower-blue", "strawberry"],
    reward: { at: 4, text: "Found this old doubloon in a net years ago. Brings luck. Or at least gold!", give: { gold: 200 } },
    schedule: [
      { zone: "harbor", x: 164, y: 232, from: 6, to: 18 },
      { zone: "town", x: 344, y: 150, from: 19, to: 23 },
    ],
    intro: "Ahoy! Captain Finn. I run the harbor and buy any fish worth its scales.",
    lines: [
      ["Tide's good today. Fish are biting, if you've got the patience.", "The sea gives, the sea takes. Mostly it gives Creek Fish."],
      ["You've got sea legs for a landlubber. Har!", "Evenings I warm up at the inn. Hana's chowder is half the reason I stay."],
      ["I've sailed a dozen ports, but Brindlewick's the only one with you in it. Har!", "If I ever retire, I'll leave you my best rod. Maybe."],
    ],
  },
  {
    id: "sable", name: "Sable", role: "Stargazer & almanac keeper", sheet: "npcs", prefix: "mei",
    recolor: { "#523030": "#c9cfdc", "#361d22": "#8f97ad", "#7d4f49": "#eef1f7", "#f28598": "#6c5fc7", "#c44f6b": "#463a8f" },
    birthday: [11, 21], hint: "Pinewood Forest cottage, afternoons and nights",
    loves: ["flower-blue", "radish"], likes: ["fresh-milk", "strawberry", "kale"], dislikes: ["corn"],
    reward: { at: 4, text: "These grew on my rooftop, right under the stars. Plant them in spring.", give: { seeds: { strawberry: 3 } } },
    schedule: [{ zone: "forest", x: 440, y: 152, from: 14, to: 26 }],
    intro: "Mm? A visitor. I'm Sable. I watch the sky and keep the valley's almanac. I sleep through the mornings, so come by later in the day.",
    lines: [
      ["The stars are restless tonight. The season is listening.", "Most people only look down at their fields. Look up once in a while."],
      ["You've started watching the sky too, haven't you? I can tell.", "My grandmother kept this almanac. Her handwriting is worse than mine."],
      ["Some nights I find your farmhouse lantern in my telescope. It's comforting.", "If you ever want to name a star, I know a few without owners."],
    ],
  },
  {
    id: "willa", name: "Willa", role: "Herbalist", sheet: "town_npcs", prefix: "hana",
    recolor: { "#a34326": "#5b3f78", "#e07748": "#8d6bb3", "#612116": "#36244a", "#5eb868": "#9a8f3e", "#367d46": "#615a22" },
    birthday: [2, 3], hint: "Pinewood Forest, daytime",
    loves: ["flower-pink", "flower-blue"], likes: ["turnip", "potato", "carrot", "kale"], dislikes: ["fish-small", "fish-trout", "fish-bream"],
    reward: { at: 4, text: "Seed potatoes from my own patch. They're stubborn, like me. They'll grow anywhere in spring.", give: { seeds: { potato: 4 } } },
    schedule: [
      { zone: "town", x: 152, y: 216, from: 10, to: 15, days: [3] },
      { zone: "forest", x: 136, y: 196, from: 7, to: 17 },
    ],
    intro: "Careful where you step, those are chamomile! I'm Willa. I gather herbs and flowers in Pinewood Forest.",
    lines: [
      ["The forest gives a little every day if you don't take too much.", "Flowers are the forest's way of saying good morning."],
      ["You walk softer in the forest now. The birds noticed.", "On Wednesdays I sell bundles in the square. Mostly to Iris, for her tinctures."],
      ["I pressed a flower for you. Well, I meant to. It's still in my book. Soon!", "You make the forest feel less lonely."],
    ],
  },
  {
    id: "iris", name: "Dr. Iris", role: "Clinic doctor", sheet: "npcs", prefix: "mei",
    recolor: { "#523030": "#e3b45a", "#361d22": "#b07f2f", "#7d4f49": "#f5d98c", "#f28598": "#6cc4b8", "#c44f6b": "#2f8378" },
    birthday: [1, 9], hint: "Clinic cottage, south of Brindlewick Square",
    loves: ["fresh-milk", "gold-milk"], likes: ["turnip", "strawberry", "egg", "cucumber", "kale"], dislikes: ["fish-small"],
    reward: { at: 4, text: "My own vitamin tonic. Drink it all. Doctor's orders!", give: { stamina: 100 } },
    schedule: [
      { zone: "harbor", x: 280, y: 176, from: 10, to: 15, days: [3] },
      { zone: "town", x: 408, y: 328, from: 9, to: 18, days: [0, 1, 2, 4, 5, 6] },
    ],
    intro: "Hello! I'm Dr. Iris, from the clinic south of the square. Farmers overdo it. Please don't overdo it.",
    lines: [
      ["Drink water, sleep before midnight, and eat your vegetables. Doctor's orders.", "If you faint in the fields, I'll hear about it. Small town."],
      ["Your color's better than last month. All that fresh air.", "Wednesday is my day off. I walk the harbor and pretend I'm not on call."],
      ["I worry about you sometimes. In the professional sense. Mostly.", "You're the only patient who brings me gifts instead of complaints."],
    ],
  },
  {
    id: "oden", name: "Oden", role: "Carpenter", sheet: "npcs", prefix: "bram",
    recolor: { "#c99a44": "#3a3030", "#edd077": "#5e4c48", "#8f6528": "#241c1c", "#628f42": "#c0463a", "#3a5e29": "#7d2a22", "#475978": "#9c7a4a" },
    birthday: [10, 7], hint: "Pinewood Forest mornings, the Square afternoons",
    loves: ["potato", "corn"], likes: ["egg", "fish-trout", "pumpkin"], dislikes: ["flower-pink"],
    reward: { at: 4, text: "Offcuts from the workshop. Good wood. Use it.", give: { wood: 10 } },
    schedule: [
      { zone: "forest", x: 248, y: 280, from: 7, to: 12 },
      { zone: "town", x: 200, y: 232, from: 13, to: 18 },
      { zone: "town", x: 248, y: 150, from: 19, to: 22 },
    ],
    intro: "Oden. Carpenter. I cut wood in the forest mornings and fix things in town afternoons.",
    lines: [
      ["Good timber this side of the river.", "Measure twice, cut once. Applies to most things."],
      ["Your fences are holding up. Nice.", "Someday I'll build you a proper barn extension. When you've got the lumber."],
      ["I don't talk much. But I like it when you're around.", "Carved you a little wooden bird. It's still in the workshop. It's a good bird."],
    ],
  },
  {
    id: "garrick", name: "Garrick", role: "Retired miner", sheet: "town_npcs", prefix: "finn",
    recolor: { "#73462a": "#a8a8b0", "#8a4f28": "#d2d2d8", "#4a2a18": "#6e6e78", "#4969a8": "#8a6a3e", "#283c66": "#5e4526", "#1c2c4f": "#3b2a16", "#f2c44e": "#8a3b2e", "#c4842b": "#5e2219" },
    birthday: [0, 17], hint: "Breezy Harbor, by the east cottage",
    loves: ["fish-trout", "potato"], likes: ["egg", "corn", "radish"], dislikes: ["strawberry"],
    reward: { at: 4, text: "Kept this stone from my last day underground. No use to me now. Bram can make something of it.", give: { stone: 10 } },
    schedule: [
      { zone: "harbor", x: 424, y: 168, from: 8, to: 17 },
      { zone: "town", x: 200, y: 150, from: 18, to: 22 },
    ],
    intro: "Heh, a young farmer. I'm Garrick. Spent forty years underground, mining. Now I just watch the boats.",
    lines: [
      ["The Old Mine's open again, up in the north wall of Pinewood Forest. Best ore in the valley.", "My knees tell me when the weather's turning. They're never wrong."],
      ["You've got good hands. Miner's hands. You'd do fine down below.", "Found a silver vein once, thick as my arm. Spent it all on a boat I can't sail."],
      ["Every floor down, the ore gets richer and the rocks get harder. Upgrade that hammer!", "You remind me of me, back when my back still worked."],
    ],
  },
  {
    id: "marisol", name: "Marisol", role: "Traveling merchant", sheet: "town_npcs", prefix: "hana",
    recolor: { "#a34326": "#2e2420", "#e07748": "#54423a", "#612116": "#1a1412", "#5eb868": "#e0803a", "#367d46": "#a3481f" },
    birthday: [8, 24], hint: "Breezy Harbor, weekends only",
    loves: ["fish-gold", "strawberry", "melon"], likes: ["flower-pink", "corn", "tomato"], dislikes: ["turnip"],
    reward: { at: 4, text: "Corn seed from a farm three ports away. It loves the summer heat!", give: { seeds: { corn: 3 } } },
    schedule: [{ zone: "harbor", x: 312, y: 216, from: 9, to: 17, days: [0, 6] }],
    intro: "Welcome, friend! Marisol, traveling merchant. I sail in every weekend with stories and spices.",
    lines: [
      ["Every port has a story. This one smells like turnips!", "I'm only here on weekends, so make the most of me!"],
      ["You're my favorite customer. I say that in every port, but here I mean it.", "Next time I'll bring you something from across the sea."],
      ["I've started planning my routes so I land in Brindlewick sooner.", "Maybe one day I'll stay longer than a weekend."],
    ],
  },
];

function scheduleSlot(c, weekday, hour) {
  return c.schedule.find((s) => (!s.days || s.days.includes(weekday)) && hour >= s.from && hour < s.to) || null;
}

function heartsOf(pts) {
  return Math.min(MAX_HEARTS, Math.floor(pts / PTS_PER_HEART));
}

function giftReaction(c, itemId) {
  if (c.loves.includes(itemId) || (itemId.startsWith("jewel-") && !c.dislikes.includes(itemId))) return "love";
  if (c.likes.includes(itemId)) return "like";
  if (c.dislikes.includes(itemId)) return "dislike";
  return "neutral";
}

function giftPoints(reaction, isBirthday) {
  const pts = ITEM_PREFS_PTS[reaction];
  return isBirthday && pts > 0 ? pts * 3 : pts;
}

if (typeof module !== "undefined") {
  module.exports = { CHARACTERS, scheduleSlot, heartsOf, giftReaction, giftPoints, TALK_PTS, PTS_PER_HEART };
}
