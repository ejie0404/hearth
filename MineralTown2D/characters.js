/* Hearthroot villagers: who they are, where they are each hour, what they like, and what they say.
   Schedule x/y are source pixels (feet position) in that zone; hours run 6–26 (26 = 2 AM).
   days = weekday indices (0 = Sun). First matching slot wins; no match = at home (not on the map).
   hours = when a shopkeeper's shop is open (24h); they stand at their shop slot a bit longer than that.
   recolor swaps colors on a base sprite sheet so new villagers have a distinct palette. */

const ITEM_PREFS_PTS = { love: 80, like: 40, neutral: 15, dislike: -30 };
const TALK_PTS = 10;
const PTS_PER_HEART = 100;
const MAX_HEARTS = 10;

const CHARACTERS = [
  // === 1. int_grocery / int_grocery_2f — Mei's Family (3) ===
  {
    id: "mei", name: "Mei", ageGroup: "adult", home: "int_grocery_2f", household: "Mei's Family",
    role: "General Store", shopMode: "seeds", sheet: "npcs", prefix: "mei",
    birthday: [3, 12], hint: "General Store (Mon–Sat); Pinewood Forest & Rose Plaza (Sun)",
    hours: { open: 9, close: 17, closedDay: 0 },
    loves: ["strawberry", "flower-pink", "berry-tart"],
    likes: ["turnip", "egg", "tomato", "honey-muffin"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "Here, I put aside a few turnip seed packets for you. On the house!", give: { seeds: { turnip: 6 } } },
    schedule: [
      { zone: "int_grocery_2f", x: 104, y: 124, from: 6, to: 8, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_grocery", x: 136, y: 76, from: 8, to: 18, days: [1, 2, 3, 4, 5, 6], shop: true },
      { zone: "town", x: 264, y: 284, from: 18, to: 21, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_grocery_2f", x: 104, y: 124, from: 6, to: 10, days: [0] },
      { zone: "forest", x: 184, y: 200, from: 10, to: 16, days: [0] },
      { zone: "town", x: 264, y: 284, from: 16, to: 20, days: [0], patrol: [248, 344] },
      { zone: "int_grocery_2f", x: 104, y: 124, from: 20, to: 26 },
    ],
    intro: "Oh, you're the new farmer at Wickstead Hollow! I'm Mei. I run the General Store with my grandpa Silas and little brother Leo!",
    lines: [
      ["Morning! If your pouch is overflowing, I sell bigger bags. They're not cheap, though!", "Don't forget: seeds only sprout in their own season."],
      ["You're getting a real farmer's tan! It suits you.", "I saved the plumpest seed packets for you. Don't tell anyone."],
      ["The store feels brighter when you stop by. Is that silly?", "Some evenings I sit by the fountain and wonder what you're growing out there."],
    ],
  },
  {
    id: "taro", name: "Grandpa Silas", ageGroup: "elder", home: "int_grocery_2f", household: "Mei's Family",
    role: "Retired Grocer", sheet: "villagers_extra", prefix: "elder_m",
    recolor: { "#c8cdd8": "#dcdde3", "#8e95a6": "#9fa4b3", "#edf0f7": "#f5f6fa", "#4a78b8": "#5b8a5e", "#2d4c7a": "#365938", "#7ca8e0": "#86b889", "#d86464": "#c98b44", "#9c3a3a": "#8a5922", "#f29898": "#ebba7a", "#5a5248": "#4a4238", "#38322c": "#2e2922" },
    birthday: [9, 18], hint: "General Store mornings; Rose Plaza daytime",
    loves: ["apple-cider", "turnip", "radish", "truffle"],
    likes: ["potato", "cabbage", "country-bread", "fresh-milk"],
    dislikes: ["vintage-wine"],
    reward: { at: 4, text: "I stashed these cabbage seeds back when I ran the counter. Grow 'em well!", give: { seeds: { cabbage: 4 } } },
    schedule: [
      { zone: "int_grocery_2f", x: 136, y: 124, from: 6, to: 9 },
      { zone: "town", x: 264, y: 204, from: 9, to: 17, patrol: [248, 312] },
      { zone: "town", x: 296, y: 300, from: 17, to: 20, patrol: [248, 344] },
      { zone: "int_grocery_2f", x: 136, y: 124, from: 20, to: 26 },
    ],
    intro: "Haha, welcome to Brindlewick! I'm Silas—Mei's grandfather. I handed her the apron, and now I inspect the sunshine for a living.",
    lines: [
      ["Good soil smells like rain and promise. Yours smells mighty fine from down the road.", "Keep an eye on Leo if you see him near the fountain—he's always chasing frogs."],
      ["Mei works too hard. Make sure she takes a breather when you drop by the shop.", "My knees predict frost better than any almanac, though Sable pretends not to hear."],
      ["You remind me of the old days when every field in the Hollow was green.", "Come by for tea whenever you like. We always keep a warm kettle at the store."],
    ],
  },
  {
    id: "leo", name: "Leo", ageGroup: "child", home: "int_grocery_2f", household: "Mei's Family",
    role: "Mei's Little Brother", sheet: "villagers_extra", prefix: "kid_boy",
    recolor: { "#5a3828": "#8a4224", "#362018": "#572612", "#8c5e42": "#b8643d", "#4a78b8": "#3e9ca6", "#2d4c7a": "#25666e", "#7ca8e0": "#6fd0db", "#d86464": "#e0a938", "#9c3a3a": "#9e721b", "#f29898": "#f7cf6a", "#5a5248": "#495668", "#38322c": "#2c3542" },
    birthday: [4, 6], hint: "North Market St daytime; Library afternoons; General Store evenings",
    loves: ["berry-tart", "grape-juice", "melon"],
    likes: ["strawberry", "honey-muffin", "egg"],
    dislikes: ["radish", "kale", "vintage-wine"],
    reward: { at: 4, text: "Found a shiny stone by the creek! Bram says it's real ore, so you can have it!", give: { gold: 80 } },
    schedule: [
      { zone: "int_grocery_2f", x: 168, y: 124, from: 6, to: 9 },
      { zone: "town", x: 152, y: 172, from: 9, to: 15 },
      { zone: "int_library", x: 136, y: 156, from: 15, to: 18 },
      { zone: "int_grocery_2f", x: 168, y: 124, from: 18, to: 26 },
    ],
    intro: "Whoa, are you the new farmer?! I'm Leo! I help Mei count seed packets—well, mostly I count bugs outside!",
    lines: [
      ["One day I'm gonna catch a Golden Carp bigger than Captain Finn's hat!", "Lily and I read adventure books at the library every afternoon."],
      ["Do cows really make milk just from eating grass? Farming is basically magic!", "Grandpa Silas sneaks me honey muffins when Mei isn't looking."],
      ["You're my favorite grown-up in town, next to Mei and Grandpa!", "When I grow up, I want a farm right next to yours!"],
    ],
  },

  // === 2. int_townhall / int_townhall_2f — Mayor's Household (2) ===
  {
    id: "johnny", name: "Mayor Johnny", ageGroup: "elder", home: "int_townhall_2f", household: "Mayor's Household",
    role: "Mayor of Brindlewick", sheet: "town_npcs", prefix: "mayor",
    birthday: [9, 1], hint: "Farm Monday mornings; Rose Plaza daytime; Town Hall nights",
    loves: ["fish-gold", "vintage-wine"],
    likes: ["corn", "turnip", "egg", "pumpkin", "country-bread"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "The town council approved a small grant for our hardest-working farmer. Congratulations!", give: { gold: 300 } },
    schedule: [
      { zone: "farm", x: 136, y: 156, from: 7, to: 9, days: [1] },
      { zone: "int_townhall_2f", x: 104, y: 124, from: 6, to: 9 },
      { zone: "town", x: 312, y: 188, from: 9, to: 17 },
      { zone: "int_inn", x: 168, y: 156, from: 17, to: 21 },
      { zone: "int_townhall_2f", x: 104, y: 124, from: 21, to: 26 },
    ],
    intro: "Ah, our new farmer! Mayor Johnny, at your service. Brindlewick is small, but we've got big hearts!",
    lines: [
      ["A fine day for civic pride! And farming. Mostly farming.", "Every crop you ship puts Brindlewick on the map!"],
      ["The townsfolk speak highly of you. I've started taking notes.", "Eleanor insists I take an evening stroll instead of burying myself in Town Hall ledgers."],
      ["When I'm old and grey (er, greyer) I'll tell everyone I welcomed you to town.", "Between you and me, you're the best thing to happen to Brindlewick in years."],
    ],
  },
  {
    id: "eleanor", name: "Eleanor", ageGroup: "elder", home: "int_townhall_2f", household: "Mayor's Household",
    role: "First Lady & Town Archivist", sheet: "villagers_extra", prefix: "elder_f",
    recolor: { "#c8cdd8": "#ded6c8", "#8e95a6": "#a69c8e", "#edf0f7": "#f7f2e8", "#4a78b8": "#b85a78", "#2d4c7a": "#7a324a", "#7ca8e0": "#e08ca8", "#d86464": "#e8dcc8", "#9c3a3a": "#b09f84", "#f29898": "#faf4e8", "#5a5248": "#52464a", "#38322c": "#332b2e" },
    birthday: [5, 14], hint: "Town Hall mornings & nights; East Plaza daytime",
    loves: ["honey-muffin", "flower-blue", "apple-cider", "truffle"],
    likes: ["flower-pink", "strawberry", "fresh-milk", "berry-tart"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "I pressed these rare flower seeds into my ledger years ago. They'll look lovely on your farm.", give: { gold: 200 } },
    schedule: [
      { zone: "int_townhall_2f", x: 168, y: 124, from: 6, to: 10 },
      { zone: "town", x: 344, y: 252, from: 10, to: 16 },
      { zone: "int_bakery", x: 136, y: 156, from: 16, to: 19 },
      { zone: "int_townhall_2f", x: 168, y: 124, from: 19, to: 26 },
    ],
    intro: "Good day, dear! I'm Eleanor, Johnny's wife. Someone has to keep the mayor's collar straight and the town's flowerbeds tidy!",
    lines: [
      ["Johnny loves his speeches, bless him, so I make sure he eats before he leaves Town Hall.", "Marta's bakery smells heavenly every afternoon—I can never resist stopping by."],
      ["Brindlewick feels livelier since you moved into the Hollow.", "Every ribbon on the plaza lamp posts was sewn right in our parlor."],
      ["You're always welcome at Town Hall, even if it's just to warm your hands by the hearth.", "Johnny and I both agree: the valley is lucky to have you."],
    ],
  },

  // === 3. int_library / int_library_2f — Librarian's Household (2) ===
  {
    id: "clara", name: "Clara", ageGroup: "adult", home: "int_library_2f", household: "Librarian's Household",
    role: "Head Librarian", sheet: "villagers_extra", prefix: "librarian",
    recolor: { "#5a3828": "#4a2a1e", "#362018": "#2b160f", "#8c5e42": "#784836", "#4a78b8": "#356e57", "#2d4c7a": "#1e4535", "#7ca8e0": "#5da183", "#d86464": "#d49b42", "#9c3a3a": "#946722", "#f29898": "#f0c678", "#5a5248": "#3b3532", "#38322c": "#24201e" },
    birthday: [7, 22], hint: "Brindlewick Library (Mon–Sat); East Plaza (Sun)",
    loves: ["honey-muffin", "apple-cider", "flower-blue"],
    likes: ["fresh-milk", "cabbage", "country-bread", "carrot"],
    dislikes: ["fish-small", "vintage-wine"],
    reward: { at: 4, text: "I copied out an old agricultural ledger for you—and tucked some seeds inside!", give: { seeds: { carrot: 5 } } },
    schedule: [
      { zone: "int_library_2f", x: 104, y: 124, from: 6, to: 9, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_library", x: 136, y: 76, from: 9, to: 18, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_library_2f", x: 104, y: 124, from: 6, to: 10, days: [0] },
      { zone: "town", x: 360, y: 220, from: 10, to: 15, days: [0] },
      { zone: "int_library_2f", x: 104, y: 124, from: 15, to: 26 },
    ],
    intro: "Shh—oh, no need to whisper! Welcome to Brindlewick Library. I'm Clara. My daughter Lily and I live right upstairs.",
    lines: [
      ["We keep volumes on soil lore, star charts, and old Brindlewick recipes.", "Feel free to browse the shelves whenever you need a quiet moment."],
      ["Lily asks me ten questions a day about what you're planting next.", "I've been cataloging Sable's almanacs—they're eccentric, but remarkably accurate."],
      ["Quiet company is a rare gift. Thank you for always visiting us.", "If you ever want to borrow my favorite botanical journal, it's yours."],
    ],
  },
  {
    id: "lily", name: "Lily", ageGroup: "child", home: "int_library_2f", household: "Librarian's Household",
    role: "Bookish Child", sheet: "villagers_extra", prefix: "kid_girl",
    recolor: { "#5a3828": "#7d5535", "#362018": "#4f341e", "#8c5e42": "#ab7b52", "#4a78b8": "#8d6bb8", "#2d4c7a": "#5b4182", "#7ca8e0": "#b89ae0", "#d86464": "#e8986b", "#9c3a3a": "#ab633c", "#f29898": "#ffc29e", "#5a5248": "#4f4659", "#38322c": "#322b38" },
    birthday: [2, 19], hint: "South Plaza daytime; Brindlewick Library afternoons & nights",
    loves: ["honey-muffin", "flower-pink", "berry-tart"],
    likes: ["grape-juice", "strawberry", "fresh-milk"],
    dislikes: ["fish-small", "vintage-wine", "radish"],
    reward: { at: 4, text: "I drew a picture of your farm in my notebook! Mama said I should give you this flower seed too.", give: { seeds: { strawberry: 2 } } },
    schedule: [
      { zone: "int_library_2f", x: 168, y: 124, from: 6, to: 10 },
      { zone: "town", x: 296, y: 284, from: 10, to: 15, patrol: [248, 344] },
      { zone: "int_library_2f", x: 168, y: 124, from: 15, to: 26 },
    ],
    intro: "Hi! I'm Lily! I live in the library with Mama. Have you read the book about the giant turnip? I think it was about your farm!",
    lines: [
      ["Leo and Rosie meet me by the fountain before we go read fairy tales.", "Honey muffins are the best reading snack—just don't get crumbs on the pages!"],
      ["Mama taught me how to press wildflowers between heavy dictionaries.", "Do you have baby chicks in your coop? Pippin says they're super fluffy!"],
      ["I saved the brightest window seat in the library just for you.", "When I finish all the storybooks, I want to read a farming book!"],
    ],
  },

  // === 4. int_smithy / int_craftsmen — Bram (Timber & Iron Lodge) ===
  {
    id: "bram", name: "Bram", ageGroup: "adult", home: "int_craftsmen", household: "Timber & Iron Lodge (Bram & Oden)",
    role: "Blacksmith", shopMode: "smithy", sheet: "npcs", prefix: "bram",
    birthday: [6, 3], hint: "Forge B1 (07–09) & Blacksmith Forge (Closed Thu); Harbor (Thu); Inn evenings; Timber & Iron Lodge nights",
    hours: { open: 10, close: 16, closedDay: 4 },
    loves: ["corn", "pumpkin", "vintage-wine", "truffle"],
    likes: ["potato", "fresh-milk", "country-bread"],
    dislikes: ["flower-pink", "flower-blue"],
    reward: { at: 4, text: "Had some leftover materials. Take 'em. Better in your hands than gathering dust.", give: { wood: 5, stone: 5 } },
    schedule: [
      { zone: "int_craftsmen", x: 104, y: 124, from: 6, to: 7, days: [0, 1, 2, 3, 5, 6] },
      { zone: "int_smithy_b1", x: 104, y: 124, from: 7, to: 9, days: [0, 1, 2, 3, 5, 6] },
      { zone: "int_smithy", x: 136, y: 76, from: 9, to: 17, days: [0, 1, 2, 3, 5, 6], shop: true },
      { zone: "int_craftsmen", x: 104, y: 124, from: 6, to: 9, days: [4] },
      { zone: "harbor", x: 264, y: 236, from: 9, to: 15, days: [4] },
      { zone: "int_craftsmen", x: 104, y: 124, from: 15, to: 17, days: [4] },
      { zone: "int_inn", x: 136, y: 156, from: 17, to: 22 },
      { zone: "int_craftsmen", x: 104, y: 124, from: 22, to: 26 },
    ],
    intro: "Name's Bram. I keep the forge hot and share Timber & Iron Lodge with Oden. Bring me ore from the Old Mine and I'll smelt it into bars, then make your tools sing.",
    lines: [
      ["Hmph. Busy. Early mornings I fire up the blast furnace down in the forge basement.", "Bring me ore from the Old Mine. I'll smelt it into bars and make those tools of yours worth swinging."],
      ["Your swing's improving. I can tell by the dents.", "Thursdays I fish at the harbor. Don't tell Finn I'm bad at it."],
      ["I forged my first hoe for a farmer just like you. Good to see the Hollow worked again.", "Need a hand at the farm, just ask. My hands are big. Useful."],
    ],
  },

  // === 5. int_clinic / int_clinic_2f — Clinic Partners (2) ===
  {
    id: "iris", name: "Dr. Iris", ageGroup: "adult", home: "int_clinic_2f", household: "Clinic Partners",
    role: "Clinic Doctor", shopMode: "clinic", sheet: "npcs", prefix: "mei",
    recolor: { "#523030": "#e3b45a", "#361d22": "#b07f2f", "#7d4f49": "#f5d98c", "#f28598": "#6cc4b8", "#c44f6b": "#2f8378" },
    birthday: [1, 9], hint: "Brindlewick Clinic (Closed Wed); Harbor promenade (Wed)",
    hours: { open: 9, close: 17, closedDay: 3 },
    loves: ["fresh-milk", "gold-milk", "bodigizer-xl"],
    likes: ["turnip", "strawberry", "egg", "cucumber", "kale"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "My own vitamin tonic. Drink it all. Doctor's orders!", give: { stamina: 100 } },
    schedule: [
      { zone: "int_clinic_2f", x: 104, y: 124, from: 6, to: 8, days: [0, 1, 2, 4, 5, 6] },
      { zone: "int_clinic", x: 136, y: 76, from: 8, to: 18, days: [0, 1, 2, 4, 5, 6], shop: true },
      { zone: "int_clinic_2f", x: 104, y: 124, from: 6, to: 10, days: [3] },
      { zone: "harbor", x: 280, y: 204, from: 10, to: 15, days: [3] },
      { zone: "int_clinic_2f", x: 104, y: 124, from: 15, to: 26 },
    ],
    intro: "Hello! I'm Dr. Iris, from the Brindlewick Clinic. Julian and I keep everyone healthy—so please don't overwork yourself!",
    lines: [
      ["Drink water, sleep before midnight, and eat your vegetables. Doctor's orders.", "If you faint in the fields, I'll hear about it. Small town."],
      ["Your color's better than last month. All that fresh air.", "Wednesday is my day off. Julian minds the desk while I walk the harbor."],
      ["I worry about you sometimes. In the professional sense. Mostly.", "You're the only patient who brings me gifts instead of complaints."],
    ],
  },
  {
    id: "julian", name: "Julian", ageGroup: "adult", home: "int_clinic_2f", household: "Clinic Partners",
    role: "Clinic Nurse & Herbalist", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#262b3d", "#362018": "#151824", "#8c5e42": "#46506e", "#4a78b8": "#dce8e6", "#2d4c7a": "#9eb8b4", "#7ca8e0": "#f4faf9", "#d86464": "#3e9c8f", "#9c3a3a": "#246960", "#f29898": "#74cfc2", "#5a5248": "#3d464d", "#38322c": "#262c30" },
    birthday: [10, 11], hint: "Brindlewick Clinic daytime; Forest (Sun); Craftsman Quarter evenings",
    loves: ["bodigizer-xl", "flower-blue", "kale"],
    likes: ["apple-cider", "tomato", "cucumber", "flower-pink"],
    dislikes: ["vintage-wine", "fish-small"],
    reward: { at: 4, text: "I brewed an extra batch of restorative medicine after hours. Keep it in your pack!", give: { stamina: 80 } },
    schedule: [
      { zone: "int_clinic_2f", x: 168, y: 124, from: 6, to: 9 },
      { zone: "int_clinic", x: 168, y: 76, from: 9, to: 17, days: [1, 2, 4, 5, 6] },
      { zone: "int_clinic", x: 136, y: 76, from: 9, to: 17, days: [3] },
      { zone: "forest", x: 136, y: 204, from: 9, to: 17, days: [0] },
      { zone: "town_north", x: 152, y: 172, from: 17, to: 20 },
      { zone: "int_clinic_2f", x: 168, y: 124, from: 20, to: 26 },
    ],
    intro: "Nice to meet you! I'm Julian, the clinic nurse. Between Dr. Iris's checkups and my tinctures, Brindlewick stays in top shape.",
    lines: [
      ["We stock Bodigizer XL and Herbal Tonics for long days in the Old Mine.", "Willa brings us fresh chamomile from Pinewood Forest every week."],
      ["Iris pretends she never rests, so I sneak peppermint tea onto her desk.", "Sundays I hike into the forest to check on the wild herb patches."],
      ["You take better care of yourself lately—Iris and I both noticed!", "Whenever you're worn thin, the clinic door is always open."],
    ],
  },

  // === 6. int_poultry / int_poultry_2f — Meadowbrook Livestock & Poultry (3) ===
  {
    id: "lilah", name: "Henrietta", ageGroup: "adult", home: "int_poultry_2f", household: "Meadowbrook Family",
    role: "Meadowbrook Livestock & Poultry", shopMode: "poultry", sheet: "villagers_extra", prefix: "woman_apron",
    recolor: { "#5a3828": "#94462b", "#362018": "#5e2916", "#8c5e42": "#bf6947", "#4a78b8": "#cc9139", "#2d4c7a": "#8f5f1a", "#7ca8e0": "#ebba63", "#d86464": "#ede6d8", "#9c3a3a": "#b5aa98", "#f29898": "#fcfaf5", "#5a5248": "#5e4b3c", "#38322c": "#3d3025" },
    birthday: [3, 27], hint: "Meadowbrook Livestock & Poultry (Closed Sun); Ranch Ave (Sun)",
    hours: { open: 8, close: 16, closedDay: 0 },
    loves: ["corn", "honey-muffin", "gold-milk"],
    likes: ["egg", "strawberry", "country-bread", "carrot"],
    dislikes: ["fish-small", "fish-trout"],
    reward: { at: 4, text: "Our hens and cows did wonderfully this week! Here's a little feed fund for your farm animals.", give: { gold: 180 } },
    schedule: [
      { zone: "int_poultry_2f", x: 104, y: 124, from: 6, to: 7, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_poultry", x: 136, y: 76, from: 7, to: 17, days: [1, 2, 3, 4, 5, 6], shop: true },
      { zone: "int_poultry_2f", x: 104, y: 124, from: 6, to: 10, days: [0] },
      { zone: "town_east", x: 152, y: 172, from: 10, to: 15, days: [0], patrol: [120, 184] },
      { zone: "int_poultry_2f", x: 104, y: 124, from: 15, to: 26 },
    ],
    intro: "Welcome to Meadowbrook Livestock & Poultry! I'm Henrietta—Theo and I run the valley's one-stop shop for Hens, Dairy Cows, Truffle Pigs, Ranch Horses, and Fodder!",
    lines: [
      ["Whether you need laying Hens, gentle Dairy Cows, keen-nosed Truffle Pigs, or a swift Ranch Horse, Meadowbrook has you covered!", "Keep Fodder stocked and pet your animals daily—happy livestock reward you richly."],
      ["Pippin tries to name every chick, calf, piglet, and foal before breakfast!", "Sundays we close the counter so the whole family can stroll Ranch Ave together."],
      ["Your farmstead is thriving—even our Truffle Pigs perk up when you walk down Ranch Ave!", "Drop by Meadowbrook anytime you're ready to grow your barn or coop."],
    ],
  },
  {
    id: "theo", name: "Theo", ageGroup: "adult", home: "int_poultry_2f", household: "Meadowbrook Family",
    role: "Livestock Rancher & Fodder Keeper", shopMode: "poultry", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#785838", "#362018": "#4a341e", "#8c5e42": "#a68056", "#4a78b8": "#5f7a44", "#2d4c7a": "#3c4f28", "#7ca8e0": "#89a868", "#d86464": "#b5693d", "#9c3a3a": "#7a4120", "#f29898": "#db8e60", "#5a5248": "#4f463b", "#38322c": "#332c24" },
    birthday: [6, 15], hint: "Ranch Ave mornings; Meadowbrook Livestock & Poultry counter afternoons; West Entry Blvd (Sun)",
    hours: { open: 12, close: 17, closedDay: 0 },
    loves: ["apple-cider", "pumpkin", "corn"],
    likes: ["potato", "fresh-milk", "country-bread", "turnip"],
    dislikes: ["flower-pink"],
    reward: { at: 4, text: "Baled up extra dry fodder for your barn and coop. Put it to good use!", give: { fodder: 12 } },
    schedule: [
      { zone: "int_poultry_2f", x: 136, y: 124, from: 6, to: 7, days: [1, 2, 3, 4, 5, 6] },
      { zone: "town_east", x: 136, y: 172, from: 7, to: 12, days: [1, 2, 3, 4, 5, 6] },
      { zone: "int_poultry", x: 168, y: 76, from: 12, to: 17, days: [1, 2, 3, 4, 5, 6], shop: true },
      { zone: "int_poultry_2f", x: 136, y: 124, from: 6, to: 10, days: [0] },
      { zone: "town_east", x: 200, y: 236, from: 10, to: 15, days: [0] },
      { zone: "int_poultry_2f", x: 136, y: 124, from: 15, to: 26 },
    ],
    intro: "Hey there, neighbor! Name's Theo. Henrietta and I run Meadowbrook Livestock & Poultry—Hens, Dairy Cows, Truffle Pigs, Ranch Horses, and fresh Fodder all under one roof!",
    lines: [
      ["Good Fodder keeps Hens, Dairy Cows, Truffle Pigs, and Ranch Horses healthy year-round.", "Mornings I haul feed sacks out on Ranch Ave before taking the afternoon counter at Meadowbrook."],
      ["Truffle Pigs have noses like bloodhounds—turn one loose outside and it'll root up Forest Truffles in no time!", "A good Ranch Horse cuts the walk between Wickstead Hollow and town in half."],
      ["Always good having another pair of muddy boots on Ranch Ave.", "Stop by Meadowbrook anytime for fresh Fodder or a new addition to your herd."],
    ],
  },
  {
    id: "pippin", name: "Pippin", ageGroup: "child", home: "int_poultry_2f", household: "Meadowbrook Family",
    role: "Barn & Coop Helper", sheet: "villagers_extra", prefix: "kid_boy",
    recolor: { "#5a3828": "#9e7642", "#362018": "#694c24", "#8c5e42": "#c99f63", "#4a78b8": "#579e54", "#2d4c7a": "#366934", "#7ca8e0": "#83cc80", "#d86464": "#e07058", "#9c3a3a": "#9e4430", "#f29898": "#fa9d89", "#5a5248": "#5c4d3c", "#38322c": "#3b3024" },
    birthday: [1, 25], hint: "Ranch Ave yard daytime; South Rose Plaza late afternoons",
    loves: ["grape-juice", "honey-muffin", "egg"],
    likes: ["berry-tart", "corn", "strawberry", "carrot"],
    dislikes: ["vintage-wine", "fish-small"],
    reward: { at: 4, text: "I saved the shiniest feathers—and these corn seeds—for my best farmer friend!", give: { seeds: { corn: 3 } } },
    schedule: [
      { zone: "int_poultry_2f", x: 168, y: 124, from: 6, to: 9 },
      { zone: "town_east", x: 184, y: 172, from: 9, to: 16 },
      { zone: "town", x: 328, y: 284, from: 16, to: 18, patrol: [264, 360] },
      { zone: "int_poultry_2f", x: 168, y: 124, from: 18, to: 26 },
    ],
    intro: "Hi! I'm Pippin! Did you know chickens can recognize your face? And our Truffle Pigs know me by my boots!",
    lines: [
      ["Mom says I'm Chief Barn & Coop Inspector at Meadowbrook!", "Corn kernels are a hen's favorite treat—and the pigs go wild for roots."],
      ["I raced Sammy down to the harbor bridge yesterday. It was a tie!", "When I'm older, Dad says I can ride a Ranch Horse delivering crates to Rosewood Inn."],
      ["You're super nice to the animals! Even grumpy Old Cluck likes you.", "Come see our Meadowbrook yard whenever you want—I'll introduce you to every chick and calf!"],
    ],
  },

  // === 7. int_inn / int_inn_2f — Rosewood Innkeepers (2) ===
  {
    id: "hana", name: "Hana", ageGroup: "adult", home: "int_inn_2f", household: "Rosewood Innkeepers",
    role: "Rosewood Innkeeper", shopMode: "inn", sheet: "town_npcs", prefix: "hana",
    birthday: [4, 20], hint: "Rosewood Inn (Open daily 07:00–22:00)",
    hours: { open: 7, close: 22 },
    loves: ["gold-milk", "strawberry", "melon", "berry-tart"],
    likes: ["egg", "fresh-milk", "potato", "cabbage", "carrot", "country-bread"],
    dislikes: [],
    reward: { at: 4, text: "Guests keep tipping extra for dishes made with your produce. This share is yours!", give: { gold: 150 } },
    schedule: [
      { zone: "int_inn", x: 136, y: 76, from: 6, to: 23, shop: true },
      { zone: "int_inn_2f", x: 104, y: 124, from: 23, to: 26 },
    ],
    intro: "Welcome to the Rosewood Inn! I'm Hana. My husband Kenji is in the kitchen, and tired farmers are always our favorite guests.",
    lines: [
      ["Busy day? The soup's on whenever you need it.", "Half the town ends up here by evening. Best place for gossip."],
      ["Kenji tried a new stew with your vegetables. Everyone asked where they came from!", "Bram and Finn argue over the last slice of tart every night. It's adorable."],
      ["When I see your lantern coming down the road, I put the kettle on.", "You're part of this town now. The inn wouldn't feel right without you."],
    ],
  },
  {
    id: "kenji", name: "Kenji", ageGroup: "adult", home: "int_inn_2f", household: "Rosewood Innkeepers",
    role: "Inn Chef", shopMode: "inn", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#242226", "#362018": "#141216", "#8c5e42": "#48444d", "#4a78b8": "#3f4b5e", "#2d4c7a": "#252d3b", "#7ca8e0": "#677791", "#d86464": "#b83b3b", "#9c3a3a": "#7a2020", "#f29898": "#e66767", "#5a5248": "#2e3036", "#38322c": "#1c1e22" },
    birthday: [8, 9], hint: "Rosewood Inn kitchen (Open daily 07:00–22:00)",
    hours: { open: 7, close: 22 },
    loves: ["fish-bream", "tomato", "country-bread", "truffle"],
    likes: ["fish-trout", "cabbage", "carrot", "egg", "vintage-wine"],
    dislikes: ["flower-pink"],
    reward: { at: 4, text: "I saved a hot plate of my chef's special for you—eat up and keep your strength up!", give: { stamina: 90 } },
    schedule: [
      { zone: "int_inn", x: 168, y: 76, from: 6, to: 23, shop: true },
      { zone: "int_inn_2f", x: 168, y: 124, from: 23, to: 26 },
    ],
    intro: "Good appetite, friend! I'm Kenji—Hana's husband and head chef here at the Rosewood Inn. Everything tastes better straight from the Hollow.",
    lines: [
      ["Every morning I walk North Market St to pick up fresh flour from Toby and crisp greens from Mei.", "A hot broth fixes half the troubles a heavy hammer causes."],
      ["Hana greets everyone at the door, and I listen to the laughter from behind the stove.", "Bring us ripe summer tomatoes sometime—nothing beats them in stew."],
      ["Cooking for a busy room feels right when I know you're in town.", "Pull up a chair anytime after sundown. There's always a bowl with your name on it."],
    ],
  },

  // === 8. int_bakery / int_bakery_2f — Hearthstone Bakers (2) ===
  {
    id: "marta", name: "Marta", ageGroup: "adult", home: "int_bakery_2f", household: "Hearthstone Bakers",
    role: "Pastry Chef", shopMode: "bakery", sheet: "villagers_extra", prefix: "woman_apron",
    recolor: { "#5a3828": "#823828", "#362018": "#521e14", "#8c5e42": "#b05642", "#4a78b8": "#b34d68", "#2d4c7a": "#782b40", "#7ca8e0": "#db7993", "#d86464": "#f2ece1", "#9c3a3a": "#bfb4a4", "#f29898": "#fffcf7", "#5a5248": "#544844", "#38322c": "#362d2a" },
    birthday: [5, 5], hint: "Hearthstone Bakery (Closed Tue); East Plaza (Tue)",
    hours: { open: 7, close: 17, closedDay: 2 },
    loves: ["berry-tart", "strawberry", "honey-muffin", "truffle"],
    likes: ["fresh-milk", "gold-milk", "egg", "apple-cider"],
    dislikes: ["fish-small", "fish-bream"],
    reward: { at: 4, text: "Fresh out of the oven! Take these strawberry seeds too—they make the finest tarts.", give: { seeds: { strawberry: 4 } } },
    schedule: [
      { zone: "int_bakery", x: 136, y: 76, from: 6, to: 18, days: [0, 1, 3, 4, 5, 6], shop: true },
      { zone: "int_bakery_2f", x: 104, y: 124, from: 6, to: 10, days: [2] },
      { zone: "town", x: 360, y: 284, from: 10, to: 15, days: [2] },
      { zone: "int_bakery_2f", x: 104, y: 124, from: 15, to: 26 },
    ],
    intro: "Smell that butter and sugar? Welcome to Hearthstone Bakery! I'm Marta—I bake the pastries while my husband Toby tends the bread ovens.",
    lines: [
      ["Toby wakes at dawn for the sourdough, and I glaze the berry tarts right after.", "A Honey Muffin in your pocket is the best insurance against an empty stomach!"],
      ["Every Tuesday we lock the ovens and take a quiet afternoon in the plaza.", "Lily and Eleanor are our most loyal tasters—nobody leaves without crumbs!"],
      ["Your strawberries practically melt into jam on their own.", "Stop by whenever the valley wind gets brisk—our ovens keep the whole shop toasty."],
    ],
  },
  {
    id: "toby", name: "Toby", ageGroup: "adult", home: "int_bakery_2f", household: "Hearthstone Bakers",
    role: "Bread Baker", shopMode: "bakery", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#61412b", "#362018": "#3b2416", "#8c5e42": "#8f6547", "#4a78b8": "#d9c7a7", "#2d4c7a": "#a39172", "#7ca8e0": "#f2e6cf", "#d86464": "#b86b3d", "#9c3a3a": "#804522", "#f29898": "#e09465", "#5a5248": "#574a3e", "#38322c": "#382f27" },
    birthday: [11, 8], hint: "Hearthstone Bakery (Closed Tue); Rosewood Inn evenings",
    hours: { open: 7, close: 17, closedDay: 2 },
    loves: ["country-bread", "pumpkin", "corn"],
    likes: ["fresh-milk", "egg", "apple-cider", "potato"],
    dislikes: ["flower-blue"],
    reward: { at: 4, text: "A stout farmer needs good flour and coin. Here's a little baker's bonus for you!", give: { gold: 160 } },
    schedule: [
      { zone: "int_bakery", x: 168, y: 76, from: 6, to: 18, days: [0, 1, 3, 4, 5, 6], shop: true },
      { zone: "int_bakery_2f", x: 168, y: 124, from: 6, to: 10, days: [2] },
      { zone: "town", x: 360, y: 220, from: 10, to: 15, days: [2] },
      { zone: "int_bakery_2f", x: 168, y: 124, from: 15, to: 18, days: [2] },
      { zone: "int_inn", x: 56, y: 156, from: 18, to: 21 },
      { zone: "int_bakery_2f", x: 168, y: 124, from: 21, to: 26 },
    ],
    intro: "Morning! I'm Toby, bread baker at Hearthstone Bakery. Nothing beats pulling a crusty Country Bread loaf out at sunrise.",
    lines: [
      ["You can hear Marta humming over the mixer from half a street away.", "Evenings I drop off loaves at Rosewood Inn and swap stories with Bram."],
      ["Pumpkins make the richest autumn bread if you roast them slow.", "You've got the steady patience of a good baker—and a great farmer."],
      ["Whenever you pass our door, there's always a warm heel of bread waiting.", "Brindlewick smells sweeter with your harvest coming into town."],
    ],
  },

  // === 9. int_winery / int_winery_2f — Vineyard Vintners (2) ===
  {
    id: "duke", name: "Corwin", ageGroup: "adult", home: "int_winery_2f", household: "Vineyard Vintners",
    role: "Master Vintner", shopMode: "winery", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#382522", "#362018": "#211412", "#8c5e42": "#5e403b", "#4a78b8": "#7d2942", "#2d4c7a": "#4f1627", "#7ca8e0": "#ad4b68", "#d86464": "#c99846", "#9c3a3a": "#8c6322", "#f29898": "#edc374", "#5a5248": "#3d3336", "#38322c": "#261f21" },
    birthday: [10, 26], hint: "Brindlewick Winery (Closed Sat); Winery Ave (Sat)",
    hours: { open: 10, close: 19, closedDay: 6 },
    loves: ["vintage-wine", "apple-cider", "fish-gold", "truffle"],
    likes: ["grape-juice", "corn", "melon", "pumpkin"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "Saved a solid cask-fund from this year's vintage. Spend it wisely on the farm!", give: { gold: 250 } },
    schedule: [
      { zone: "int_winery_2f", x: 104, y: 124, from: 6, to: 9, days: [0, 1, 2, 3, 4, 5] },
      { zone: "int_winery", x: 136, y: 76, from: 9, to: 20, days: [0, 1, 2, 3, 4, 5], shop: true },
      { zone: "int_winery_2f", x: 104, y: 124, from: 6, to: 10, days: [6] },
      { zone: "town_east", x: 456, y: 172, from: 10, to: 16, days: [6] },
      { zone: "int_winery_2f", x: 104, y: 124, from: 16, to: 26 },
    ],
    intro: "Hmph, step on in! I'm Corwin—been tending the Brindlewick Winery cellars with my wife Delphine for twenty harvests.",
    lines: [
      ["Good vintage takes oak, cool stone, and patience. Same as raising a decent crop.", "We press sweet Wild Grape Juice for folks who prefer a lighter sip."],
      ["Delphine talks enough for both of us at the tasting bar. Keeps the place lively.", "Saturdays we inspect the vineyard rows out east to check the vines."],
      ["You don't rush your fields, and I respect that. A toast to Wickstead Hollow!", "When the cellar barrels are ready, you'll always get first pour."],
    ],
  },
  {
    id: "manna", name: "Delphine", ageGroup: "adult", home: "int_winery_2f", household: "Vineyard Vintners",
    role: "Tasting Room Host", shopMode: "winery", sheet: "villagers_extra", prefix: "woman_apron",
    recolor: { "#5a3828": "#4a2c40", "#362018": "#2b1624", "#8c5e42": "#734864", "#4a78b8": "#784982", "#2d4c7a": "#4c2954", "#7ca8e0": "#a671b3", "#d86464": "#e6d2aa", "#9c3a3a": "#ad9972", "#f29898": "#faf0dc", "#5a5248": "#473b47", "#38322c": "#2b232b" },
    birthday: [8, 12], hint: "Brindlewick Winery (Closed Sat); Winery Ave (Sat)",
    hours: { open: 10, close: 19, closedDay: 6 },
    loves: ["grape-juice", "vintage-wine", "flower-pink", "truffle"],
    likes: ["melon", "strawberry", "berry-tart", "apple-cider"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "Oh, aren't you sweet! Here—take some melon seeds from our sunny south wall!", give: { seeds: { melon: 3 } } },
    schedule: [
      { zone: "int_winery_2f", x: 168, y: 124, from: 6, to: 9, days: [0, 1, 2, 3, 4, 5] },
      { zone: "int_winery", x: 168, y: 76, from: 9, to: 20, days: [0, 1, 2, 3, 4, 5], shop: true },
      { zone: "int_winery_2f", x: 168, y: 124, from: 6, to: 10, days: [6] },
      { zone: "town_east", x: 424, y: 172, from: 10, to: 16, days: [6] },
      { zone: "int_winery_2f", x: 168, y: 124, from: 16, to: 26 },
    ],
    intro: "Oh, hello there! I'm Delphine! Corwin acts all gruff by the barrels, so I run the Tasting Room and keep everyone smiling.",
    lines: [
      ["Between Vintage Wine, Spiced Cider, and Wild Grape Juice, there's a bottle for every mood!", "Don't mind Corwin's scowl—he's secretly thrilled whenever folks visit the cellar."],
      ["I keep a vase of spring flowers on the tasting bar—makes the whole room feel bright.", "Saturdays we stroll the vineyard path together while the cellar rests."],
      ["You're practically family around here now, you know that?", "Come by anytime you need a breather from the hoe—we'll pour you something cool!"],
    ],
  },

  // === 10. int_carpenter / int_craftsmen — Oden (Timber & Iron Lodge) ===
  {
    id: "oden", name: "Oden", ageGroup: "adult", home: "int_craftsmen", household: "Timber & Iron Lodge (Bram & Oden)",
    role: "Master Carpenter", shopMode: "carpenter", sheet: "npcs", prefix: "bram",
    recolor: { "#c99a44": "#3a3030", "#edd077": "#5e4c48", "#8f6528": "#241c1c", "#628f42": "#c0463a", "#3a5e29": "#7d2a22", "#475978": "#9c7a4a" },
    birthday: [10, 7], hint: "Pinewood Forest mornings; Carpenter Shop (Closed Fri); Inn evenings; Timber & Iron Lodge nights",
    hours: { open: 10, close: 17, closedDay: 5 },
    loves: ["potato", "corn", "apple-cider"],
    likes: ["egg", "fish-trout", "pumpkin", "country-bread"],
    dislikes: ["flower-pink"],
    reward: { at: 4, text: "Offcuts from the workshop. Good wood. Use it.", give: { wood: 10 } },
    schedule: [
      { zone: "int_craftsmen", x: 152, y: 124, from: 6, to: 7 },
      { zone: "forest", x: 248, y: 236, from: 7, to: 9, days: [0, 1, 2, 3, 4, 6] },
      { zone: "int_carpenter", x: 136, y: 76, from: 9, to: 18, days: [0, 1, 2, 3, 4, 6], shop: true },
      { zone: "forest", x: 248, y: 236, from: 7, to: 16, days: [5] },
      { zone: "int_craftsmen", x: 152, y: 124, from: 16, to: 18, days: [5] },
      { zone: "int_inn", x: 88, y: 156, from: 18, to: 21 },
      { zone: "int_craftsmen", x: 152, y: 124, from: 21, to: 26 },
    ],
    intro: "Oden. Carpenter. I cut timber in Pinewood Forest mornings, run the Woodshop by day, and share Timber & Iron Lodge with Bram.",
    lines: [
      ["Good timber this side of the river.", "Measure twice, cut once. Applies to most things."],
      ["Your fences are holding up. Nice.", "Bring lumber and stone to the workshop if you ever need farm supplies."],
      ["I don't talk much. But I like it when you're around.", "Carved you a little wooden bird. It's still on my workbench. It's a good bird."],
    ],
  },

  // === 11. int_elders — Hawthorne Cottage (3) ===
  {
    id: "arthur", name: "Arthur", ageGroup: "elder", home: "int_elders", household: "Hawthorne Cottage",
    role: "Retired Clockmaker", sheet: "villagers_extra", prefix: "elder_m",
    recolor: { "#c8cdd8": "#cfd4de", "#8e95a6": "#8d93a1", "#edf0f7": "#f0f3fa", "#4a78b8": "#6e523a", "#2d4c7a": "#473322", "#7ca8e0": "#9c7a5c", "#d86464": "#c99b3b", "#9c3a3a": "#87651e", "#f29898": "#ebca73", "#5a5248": "#423c36", "#38322c": "#292521" },
    birthday: [11, 3], hint: "Maple Lane daytime; Hawthorne Cottage mornings & evenings",
    loves: ["vintage-wine", "country-bread", "fish-trout"],
    likes: ["apple-cider", "potato", "radish", "turnip"],
    dislikes: ["strawberry"],
    reward: { at: 4, text: "A sturdy pocket-fund I kept behind my mantelpiece clock. Put it toward your farm!", give: { gold: 220 } },
    schedule: [
      { zone: "int_elders", x: 88, y: 140, from: 6, to: 10 },
      { zone: "town_east", x: 168, y: 380, from: 10, to: 16, patrol: [136, 232] },
      { zone: "int_elders", x: 88, y: 140, from: 16, to: 26 },
    ],
    intro: "Tick-tock, good morning! I'm Arthur. Built clocks for forty years before retiring to Hawthorne Cottage with Evelyn and our Rosie.",
    lines: [
      ["Every town needs a good clockmaker—and a better farmer. You're doing fine work.", "I oil the Town Hall clock once a month just to keep my wrists busy."],
      ["Evelyn knits faster than my pendulums swing.", "Rosie brings home stories about every butterfly in the square."],
      ["Time moves gentler when you spend it with good neighbors.", "Drop into Hawthorne Cottage whenever you fancy a warm loaf and a quiet chat."],
    ],
  },
  {
    id: "evelyn", name: "Evelyn", ageGroup: "elder", home: "int_elders", household: "Hawthorne Cottage",
    role: "Knitter & Baker", sheet: "villagers_extra", prefix: "elder_f",
    recolor: { "#c8cdd8": "#e8ebf2", "#8e95a6": "#adb4c2", "#edf0f7": "#ffffff", "#4a78b8": "#457d7d", "#2d4c7a": "#284f4f", "#7ca8e0": "#72b0b0", "#d86464": "#e39c7b", "#9c3a3a": "#a36346", "#f29898": "#ffc9ad", "#5a5248": "#4f4a4a", "#38322c": "#302c2c" },
    birthday: [2, 11], hint: "Craftsman Quarter afternoons; Hawthorne Cottage mornings & evenings",
    loves: ["berry-tart", "apple-cider", "flower-pink"],
    likes: ["honey-muffin", "fresh-milk", "cabbage", "carrot"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "Knitted you a warm scarf—and tucked these winter kale seeds in the pocket!", give: { seeds: { kale: 4 } } },
    schedule: [
      { zone: "int_elders", x: 136, y: 140, from: 6, to: 11 },
      { zone: "town_north", x: 296, y: 220, from: 11, to: 16, patrol: [248, 360] },
      { zone: "int_elders", x: 136, y: 140, from: 16, to: 26 },
    ],
    intro: "Oh, hello sweetheart! I'm Evelyn. Arthur and I share Hawthorne Cottage with our granddaughter Rosie.",
    lines: [
      ["I'm knitting mittens for all the town children before winter frost arrives.", "Arthur pretends he doesn't like sweets, then eats half a Berry Tart in one sitting."],
      ["You look like you could use a second helping of supper! Don't skip meals.", "Marta and I swap pastry recipes whenever we meet by the plaza."],
      ["Having a caring neighbor out in Wickstead Hollow warms my old heart.", "Our cottage kettle is always singing if you need a rest."],
    ],
  },
  {
    id: "rosie", name: "Rosie", ageGroup: "child", home: "int_elders", household: "Hawthorne Cottage",
    role: "Garden Explorer", sheet: "villagers_extra", prefix: "kid_girl",
    recolor: { "#5a3828": "#3b2822", "#362018": "#241612", "#8c5e42": "#66483e", "#4a78b8": "#c44545", "#2d4c7a": "#852626", "#7ca8e0": "#eb7575", "#d86464": "#ebba3f", "#9c3a3a": "#ab801d", "#f29898": "#ffe07d", "#5a5248": "#423c3a", "#38322c": "#292423" },
    birthday: [4, 24], hint: "Rose Plaza daytime; Maple Lane late afternoons; Hawthorne Cottage evenings",
    loves: ["honey-muffin", "grape-juice", "flower-pink"],
    likes: ["berry-tart", "strawberry", "flower-blue"],
    dislikes: ["vintage-wine", "radish"],
    reward: { at: 4, text: "Look! I collected these seeds by the plaza planters just for you!", give: { seeds: { turnip: 5 } } },
    schedule: [
      { zone: "int_elders", x: 168, y: 156, from: 6, to: 9 },
      { zone: "town", x: 264, y: 300, from: 9, to: 15, patrol: [248, 344] },
      { zone: "town_east", x: 232, y: 380, from: 15, to: 18 },
      { zone: "int_elders", x: 168, y: 156, from: 18, to: 26 },
    ],
    intro: "Hi! I'm Rosie! I live with Grandma Evelyn and Grandpa Arthur! Do you have flowers on your farm?",
    lines: [
      ["Grandma says bees are our tiniest farmhands, so I never swat them!", "Lily, Leo, and I count clouds from the plaza steps after lunch."],
      ["Grandpa taught me how to tell time just by looking at shadows!", "Wild Grape Juice is my favorite—especially with a Honey Muffin!"],
      ["You always wave back when I see you in town. That makes you my favorite!", "I'm growing a sunflower in a cup on our windowsill, just like a real farmer."],
    ],
  },

  // === 12. int_willow — Willow Cottage (2) ===
  {
    id: "willa", name: "Willa", ageGroup: "adult", home: "int_willow", household: "Willow Cottage",
    role: "Herbalist", sheet: "town_npcs", prefix: "hana",
    recolor: { "#a34326": "#5b3f78", "#e07748": "#8d6bb3", "#612116": "#36244a", "#5eb868": "#9a8f3e", "#367d46": "#615a22" },
    birthday: [2, 3], hint: "Pinewood Forest daytime; West Plaza (Wed); Willow Cottage nights",
    loves: ["flower-pink", "flower-blue", "country-bread", "truffle"],
    likes: ["turnip", "potato", "carrot", "kale", "apple-cider"],
    dislikes: ["fish-small", "fish-trout", "fish-bream"],
    reward: { at: 4, text: "Seed potatoes from my own patch. They're stubborn, like me. They'll grow anywhere in spring.", give: { seeds: { potato: 4 } } },
    schedule: [
      { zone: "int_willow", x: 88, y: 140, from: 6, to: 8 },
      { zone: "town", x: 248, y: 236, from: 10, to: 15, days: [3] },
      { zone: "forest", x: 168, y: 236, from: 8, to: 17 },
      { zone: "int_willow", x: 88, y: 140, from: 17, to: 26 },
    ],
    intro: "Careful where you step, those are chamomile! I'm Willa. Marisol and I share Willow Cottage on the east edge of town.",
    lines: [
      ["The forest gives a little every day if you don't take too much.", "Marisol fills our cottage with exotic spices whenever she returns from sea."],
      ["You walk softer in the forest now. The birds noticed.", "On Wednesdays I bring herb bundles to Rose Plaza for Iris and Julian."],
      ["I pressed a flower for you. Well, I meant to. It's still in my book. Soon!", "You make the valley feel warmer."],
    ],
  },
  {
    id: "marisol", name: "Marisol", ageGroup: "adult", home: "int_willow", household: "Willow Cottage",
    role: "Traveling Merchant", sheet: "town_npcs", prefix: "hana",
    recolor: { "#a34326": "#2e2420", "#e07748": "#54423a", "#612116": "#1a1412", "#5eb868": "#e0803a", "#367d46": "#a3481f" },
    birthday: [8, 24], hint: "Breezy Harbor (Fri–Sun daytime); Willow Cottage (Mon–Thu & nights)",
    loves: ["fish-gold", "strawberry", "melon", "berry-tart"],
    likes: ["flower-pink", "corn", "tomato", "grape-juice"],
    dislikes: ["turnip"],
    reward: { at: 4, text: "Corn seed from a farm three ports away. It loves the summer heat!", give: { seeds: { corn: 3 } } },
    schedule: [
      { zone: "harbor", x: 312, y: 220, from: 9, to: 17, days: [0, 5, 6] },
      { zone: "int_willow", x: 152, y: 156, from: 6, to: 26 },
    ],
    intro: "Welcome, friend! Marisol, traveling merchant. I trade down at Breezy Harbor Fri–Sun, and unpack my trunks with Willa at Willow Cottage the rest of the week!",
    lines: [
      ["Every port has a story. This one smells like turnips and fresh pine!", "Catch me at the harbor on weekends, or drop by Willow Cottage anytime."],
      ["Willa dries herbs over our hearth while I sort sea charts at the table.", "Next voyage I'll bring you something sweet from across the bay."],
      ["I've started planning my routes so I spend more days home in Brindlewick.", "Having you and Willa here makes docking feel like coming home."],
    ],
  },

  // === 13. int_stargazer — Starlight Cottage (2) ===
  {
    id: "sable", name: "Sable", ageGroup: "adult", home: "int_stargazer", household: "Starlight Cottage",
    role: "Stargazer & Almanac Keeper", sheet: "npcs", prefix: "mei",
    recolor: { "#523030": "#c9cfdc", "#361d22": "#8f97ad", "#7d4f49": "#eef1f7", "#f28598": "#6c5fc7", "#c44f6b": "#463a8f" },
    birthday: [11, 21], hint: "Starlight Cottage mornings; Pinewood Forest afternoons & evenings",
    loves: ["flower-blue", "radish", "apple-cider"],
    likes: ["fresh-milk", "strawberry", "kale", "honey-muffin"],
    dislikes: ["corn"],
    reward: { at: 4, text: "These grew on my rooftop, right under the stars. Plant them in spring.", give: { seeds: { strawberry: 3 } } },
    schedule: [
      { zone: "int_stargazer", x: 88, y: 140, from: 6, to: 14 },
      { zone: "forest", x: 424, y: 268, from: 14, to: 22 },
      { zone: "int_stargazer", x: 88, y: 140, from: 22, to: 26 },
    ],
    intro: "Mm? A visitor. I'm Sable. I watch the sky and keep the valley's almanac in Starlight Cottage with my Nana Agnes.",
    lines: [
      ["The stars are restless tonight. The season is listening.", "Most people only look down at their fields. Look up once in a while."],
      ["You've started watching the sky too, haven't you? I can tell.", "Nana Agnes taught me every plant and constellation name in this valley."],
      ["Some nights I find your farmhouse lantern in my telescope. It's comforting.", "If you ever want to name a star, I know a few without owners."],
    ],
  },
  {
    id: "agnes", name: "Nana Agnes", ageGroup: "elder", home: "int_stargazer", household: "Starlight Cottage",
    role: "Retired Botanist", sheet: "villagers_extra", prefix: "elder_f",
    recolor: { "#c8cdd8": "#d8d4e6", "#8e95a6": "#9b94b0", "#edf0f7": "#f5f2fc", "#4a78b8": "#557a55", "#2d4c7a": "#344f34", "#7ca8e0": "#82ab82", "#d86464": "#7b84c7", "#9c3a3a": "#4d5591", "#f29898": "#aab2eb", "#5a5248": "#464a46", "#38322c": "#2a2e2a" },
    birthday: [0, 8], hint: "Pinewood Forest daytime; Starlight Cottage mornings & nights",
    loves: ["apple-cider", "flower-blue", "kale"],
    likes: ["flower-pink", "radish", "country-bread", "turnip"],
    dislikes: ["vintage-wine"],
    reward: { at: 4, text: "Frost Radishes love crisp forest air—take these hardy seeds from my greenhouse!", give: { seeds: { radish: 5 } } },
    schedule: [
      { zone: "int_stargazer", x: 152, y: 156, from: 6, to: 10 },
      { zone: "forest", x: 200, y: 236, from: 10, to: 16 },
      { zone: "int_stargazer", x: 152, y: 156, from: 16, to: 26 },
    ],
    intro: "Step softly, child! I'm Agnes—Sable's grandmother. I studied wild roots in Pinewood Forest long before the observatory roof was built.",
    lines: [
      ["Sable watches the heavens; I prefer the moss beneath our boots. Between us we cover everything!", "Winter Kale grows sweeter after a cold night. Nature knows her timing."],
      ["Willa and I often compare leaf samples near the creek.", "Do make sure Sable eats properly when she stays up watching meteor showers."],
      ["Your fields have brought old magic back to Wickstead Hollow.", "Our cottage door is never locked to a friend of the woods."],
    ],
  },

  // === 14. int_boathouse — Harbor Boathouse (2) ===
  {
    id: "finn", name: "Captain Finn", ageGroup: "adult", home: "int_boathouse", household: "Harbor Boathouse",
    role: "Harbor Captain", sheet: "town_npcs", prefix: "finn",
    birthday: [7, 15], hint: "Breezy Harbor West Pier daytime; Inn evenings; Boathouse nights",
    loves: ["fish-bream", "fish-gold", "vintage-wine"],
    likes: ["fish-trout", "potato", "tomato"],
    dislikes: ["flower-pink", "flower-blue", "strawberry"],
    reward: { at: 4, text: "Found this old doubloon in a net years ago. Brings luck. Or at least gold!", give: { gold: 200 } },
    schedule: [
      { zone: "harbor", x: 168, y: 300, from: 6, to: 18 },
      { zone: "int_inn", x: 200, y: 156, from: 18, to: 22 },
      { zone: "int_boathouse", x: 88, y: 140, from: 22, to: 26 },
    ],
    intro: "Ahoy! Captain Finn. I run the harbor, teach my nephew Sammy the ropes, and buy any fish worth its scales.",
    lines: [
      ["Tide's good today. Fish are biting, if you've got the patience.", "The sea gives, the sea takes. Mostly it gives Creek Fish."],
      ["You've got sea legs for a landlubber. Har!", "Evenings I warm up at the inn. Hana's chowder is half the reason I stay."],
      ["I've sailed a dozen ports, but Brindlewick's the only one with you in it. Har!", "If I ever retire, I'll leave you my best rod. Maybe."],
    ],
  },
  {
    id: "sammy", name: "Sammy", ageGroup: "child", home: "int_boathouse", household: "Harbor Boathouse",
    role: "Cabin Boy & Angler", sheet: "villagers_extra", prefix: "kid_boy",
    recolor: { "#5a3828": "#b58b4c", "#362018": "#7a5929", "#8c5e42": "#deb573", "#4a78b8": "#30528a", "#2d4c7a": "#1c3259", "#7ca8e0": "#5880bf", "#d86464": "#d94343", "#9c3a3a": "#942424", "#f29898": "#fc7979", "#5a5248": "#e0dccf", "#38322c": "#a8a292" },
    birthday: [5, 28], hint: "Harbor promenade daytime; Boathouse mornings & nights",
    loves: ["berry-tart", "grape-juice", "fish-trout"],
    likes: ["fish-small", "melon", "honey-muffin", "corn"],
    dislikes: ["vintage-wine", "kale"],
    reward: { at: 4, text: "Uncle Finn gave me a spare silver lure—I mean, here's some coin I found at low tide!", give: { gold: 100 } },
    schedule: [
      { zone: "int_boathouse", x: 152, y: 156, from: 6, to: 9 },
      { zone: "harbor", x: 408, y: 220, from: 9, to: 17 },
      { zone: "int_boathouse", x: 152, y: 156, from: 17, to: 26 },
    ],
    intro: "Ahoy! I'm Sammy—Captain Finn's first mate and nephew! One day I'm sailing a schooner right past the lighthouse!",
    lines: [
      ["Uncle Finn lets me tie all the bowline knots on the harbor pilings!", "If you see ripples near the pier, cast your line right past 'em!"],
      ["Garrick tells me sea-monster stories when the fog rolls in.", "I raced Pippin all the way to the harbor bridge—we're tied for fastest kid in Brindlewick!"],
      ["You catch way cooler fish than I do. Teach me your secret sometime!", "Uncle Finn says farmers and sailors are cousins—both depend on the weather."],
    ],
  },

  // === 15. int_garrick — Garrick's Cabin (1) ===
  {
    id: "garrick", name: "Garrick", ageGroup: "elder", home: "int_garrick", household: "Garrick's Cabin",
    role: "Retired Miner", sheet: "town_npcs", prefix: "finn",
    recolor: { "#73462a": "#a8a8b0", "#8a4f28": "#d2d2d8", "#4a2a18": "#6e6e78", "#4969a8": "#8a6a3e", "#283c66": "#5e4526", "#1c2c4f": "#3b2a16", "#f2c44e": "#8a3b2e", "#c4842b": "#5e2219" },
    birthday: [0, 17], hint: "Harbor promenade daytime; Inn evenings; Garrick's Cabin nights",
    loves: ["fish-trout", "potato", "vintage-wine"],
    likes: ["egg", "corn", "radish", "country-bread"],
    dislikes: ["strawberry"],
    reward: { at: 4, text: "Kept this stone from my last day underground. No use to me now. Bram can make something of it.", give: { stone: 10 } },
    schedule: [
      { zone: "int_garrick", x: 120, y: 140, from: 6, to: 8 },
      { zone: "harbor", x: 440, y: 220, from: 8, to: 17 },
      { zone: "int_inn", x: 232, y: 156, from: 17, to: 21 },
      { zone: "int_garrick", x: 120, y: 140, from: 21, to: 26 },
    ],
    intro: "Heh, a young farmer. I'm Garrick. Spent forty years underground, mining. Now I keep a quiet cabin by the harbor and watch the boats.",
    lines: [
      ["The Old Mine's open again, up in the north wall of Pinewood Forest. Best ore in the valley.", "My knees tell me when the weather's turning. They're never wrong."],
      ["You've got good hands. Miner's hands. You'd do fine down below.", "Found a silver vein once, thick as my arm. Spent it all on a boat I can't sail."],
      ["Every floor down, the ore gets richer and the rocks get harder. Upgrade that hammer!", "You remind me of me, back when my back still worked."],
    ],
  },

  // === 16. New Love Interests (2 Female, 2 Male) ===
  {
    id: "poppy", name: "Poppy", ageGroup: "adult", gender: "female", romanceable: true,
    home: "int_willow", household: "Willow Cottage",
    role: "Florist & Beekeeper", sheet: "npcs", prefix: "mei",
    recolor: { "#523030": "#f072a8", "#361d22": "#b83b72", "#7d4f49": "#ffaad0", "#f28598": "#c7a4f2", "#c44f6b": "#8660bd" },
    birthday: [2, 16], hint: "Rose Plaza flowerbeds mornings; Pinewood Forest afternoons; Willow Cottage nights",
    loves: ["flower-pink", "honey-muffin", "strawberry", "berry-tart"],
    likes: ["flower-blue", "fresh-milk", "melon", "apple-cider"],
    dislikes: ["fish-small", "fish-trout"],
    reward: { at: 4, text: "I saved a packet of my sweetest strawberry seeds—my bees adore their blossoms!", give: { seeds: { strawberry: 4 } } },
    schedule: [
      { zone: "int_willow", x: 120, y: 172, from: 6, to: 8 },
      { zone: "town", x: 104, y: 172, from: 8, to: 13, days: [0, 1, 2, 3, 4, 6] },
      { zone: "int_bakery", x: 88, y: 156, from: 8, to: 13, days: [5] },
      { zone: "forest", x: 136, y: 172, from: 13, to: 18 },
      { zone: "int_willow", x: 120, y: 172, from: 18, to: 26 },
    ],
    intro: "Oh, hi there! I'm Poppy—I tend the plaza flowerbeds and keep honeybee hives near Pinewood Forest! Your farm already smells like fresh clover.",
    lines: [
      ["Bees love bright blossoms and gentle voices. Talk to your crops when you water them!", "Marta trades my wildflower honey for fresh muffins every Friday morning."],
      ["I braided a ribbon from dried cosmos just thinking of your farm.", "Whenever you walk through the square, even the sleepy bumblebees perk up!"],
      ["You make every season feel like spring to me, you know.", "I'd love to plant a whole row of pink cosmos beside your farmhouse someday."],
    ],
  },
  {
    id: "freya", name: "Freya", ageGroup: "adult", gender: "female", romanceable: true,
    home: "int_inn_2f", household: "Rosewood Innkeepers",
    role: "Wandering Bard & Explorer", sheet: "town_npcs", prefix: "hana",
    recolor: { "#a34326": "#d9a83e", "#e07748": "#f2cc6b", "#612116": "#9c6e1c", "#5eb868": "#a8344a", "#367d46": "#6b1b2d" },
    birthday: [6, 22], hint: "West Plaza fountain mornings; Pinewood Forest or Harbor afternoons; Rosewood Inn nights",
    loves: ["vintage-wine", "apple-cider", "truffle", "flower-blue"],
    likes: ["berry-tart", "grape-juice", "corn", "fish-gold"],
    dislikes: ["radish"],
    reward: { at: 4, text: "Picked up this pouch of coin playing ballads at three harbors. Invest it in your dreams!", give: { gold: 220 } },
    schedule: [
      { zone: "int_inn_2f", x: 136, y: 156, from: 6, to: 9 },
      { zone: "town", x: 232, y: 268, from: 9, to: 13, days: [0, 1, 2, 4, 6] },
      { zone: "harbor", x: 200, y: 268, from: 9, to: 14, days: [3, 5] },
      { zone: "forest", x: 280, y: 172, from: 14, to: 18 },
      { zone: "int_inn", x: 120, y: 188, from: 18, to: 22 },
      { zone: "int_inn_2f", x: 136, y: 156, from: 22, to: 26 },
    ],
    intro: "Well met, traveler of the soil! I'm Freya—bard, wanderer, and teller of tall valley tales. Renting a room upstairs at the Rosewood Inn while inspiration strikes.",
    lines: [
      ["Every town has a melody. Brindlewick's sounds like fountain water and distant hammers.", "Out in the forest trails I sketch constellations and tune my lute by the creek."],
      ["I started writing a ballad about the farmer who woke Wickstead Hollow back up!", "Stay for a verse at the Inn tonight if your boots aren't too muddy."],
      ["I've wandered ten valleys, and none of them made me want to unpack my boots until you.", "If you ever want a campfire duet under the stars, just name the hour."],
    ],
  },
  {
    id: "rowan", name: "Rowan", ageGroup: "adult", gender: "male", romanceable: true,
    home: "int_winery_2f", household: "Vineyard Vintners",
    role: "Orchardist & Vineyard Apprentice", sheet: "villagers_extra", prefix: "man_vest",
    recolor: { "#5a3828": "#8c4a2b", "#362018": "#572a14", "#8c5e42": "#ba6e49", "#4a78b8": "#3d8254", "#2d4c7a": "#235232", "#7ca8e0": "#69b582", "#d86464": "#d9a23b", "#9c3a3a": "#96691c", "#f29898": "#f7cb6a", "#5a5248": "#453d34", "#38322c": "#2b251f" },
    birthday: [8, 4], hint: "Winery Ave mornings; Rose Plaza & Library afternoons; Rosewood Inn evenings",
    loves: ["apple-cider", "country-bread", "melon", "pumpkin"],
    likes: ["grape-juice", "corn", "tomato", "fresh-milk"],
    dislikes: ["fish-small"],
    reward: { at: 4, text: "Pruned the sunniest vines this morning—take these plump melon seeds for your field!", give: { seeds: { melon: 3 } } },
    schedule: [
      { zone: "int_winery_2f", x: 136, y: 156, from: 6, to: 8 },
      { zone: "town_east", x: 520, y: 172, from: 8, to: 13 },
      { zone: "town", x: 200, y: 172, from: 13, to: 16, days: [0, 2, 4, 6] },
      { zone: "int_library", x: 104, y: 156, from: 13, to: 16, days: [1, 3, 5] },
      { zone: "int_inn", x: 264, y: 172, from: 16, to: 21 },
      { zone: "int_winery_2f", x: 136, y: 156, from: 21, to: 26 },
    ],
    intro: "Hey! I'm Rowan—I apprentice under Corwin and Delphine at Suncrest Winery and help prune the valley orchards. Good to meet a fellow grower!",
    lines: [
      ["Grapevines and apple trees teach you patience—you can't rush sunshine.", "Clara lets me borrow old grafting journals at the library whenever rain rolls in."],
      ["Corwin pretends not to notice when I sneak extra spiced cider onto the tasting bar.", "Watching your farm fields fill in has inspired half the east district."],
      ["Truth is, I look forward to crossing into Rose Plaza just hoping I'll bump into you.", "Someday I'd love to plant an apple tree right beside your meadow."],
    ],
  },
  {
    id: "kai", name: "Kai", ageGroup: "adult", gender: "male", romanceable: true,
    home: "int_boathouse", household: "Harbor Boathouse",
    role: "Seaside Chef & Boatwright", sheet: "npcs", prefix: "bram",
    recolor: { "#c99a44": "#242c3d", "#edd077": "#3f4c69", "#8f6528": "#161b26", "#628f42": "#2b8a82", "#3a5e29": "#1a5954", "#475978": "#d96f43" },
    birthday: [4, 15], hint: "Breezy Harbor promenade daytime; Rose Plaza late afternoons; Rosewood Inn evenings",
    loves: ["fish-gold", "fish-bream", "berry-tart", "melon"],
    likes: ["fish-trout", "tomato", "corn", "vintage-wine"],
    dislikes: ["kale"],
    reward: { at: 4, text: "Carved a few spare planks and saved extra timber from the dock repairs—take it!", give: { wood: 8 } },
    schedule: [
      { zone: "int_boathouse", x: 120, y: 172, from: 6, to: 8 },
      { zone: "harbor", x: 312, y: 268, from: 8, to: 15 },
      { zone: "town", x: 200, y: 236, from: 15, to: 18 },
      { zone: "int_inn", x: 72, y: 204, from: 18, to: 21 },
      { zone: "int_boathouse", x: 120, y: 172, from: 21, to: 26 },
    ],
    intro: "Yo! Name's Kai. I mend skiffs down at Breezy Harbor and grill fresh sea bream on the boardwalk. Pull up a bench anytime!",
    lines: [
      ["Salt air makes you hungry fast—thank goodness Sammy's always hauling in fresh trout.", "If the waves are calm at noon, you can spot Golden Carp near the east pier."],
      ["I walked up to Rose Plaza just for some fresh berries—ended up hoping I'd see you.", "You've got the kind of steady grin that makes a rough tide feel easy."],
      ["Every boat needs a home harbor, and lately mine feels a lot closer to Wickstead Hollow.", "Stick around after sunset sometime—I'll grill dinner just for the two of us."],
    ],
  },
];

// Cozy friendship & romance bond tiers from acquaintance to lifelong companion (0–10 tiers).
const HEART_TIERS = [
  { min: 0, name: "Sprout Bond", hex: "#5a5463", border: "#2a2430" },
  { min: 2, name: "Silver Bloom", hex: "#a855d8", border: "#5b2482" },
  { min: 3, name: "Sky Bloom", hex: "#4a90e2", border: "#1f4e8c" },
  { min: 4, name: "Meadow Bloom", hex: "#46b856", border: "#1e662b" },
  { min: 6, name: "Sunbeam Bloom", hex: "#f5c518", border: "#997008" },
  { min: 8, name: "Autumn Bloom", hex: "#f28024", border: "#8f3d0b" },
  { min: 10, name: "Starlight Bloom", hex: "#e62e3d", border: "#7d111b" },
];
const BOND_TIERS = HEART_TIERS;

function heartTierOf(pts) {
  const h = heartsOf(pts);
  let tier = HEART_TIERS[0];
  for (const t of HEART_TIERS) if (h >= t.min) tier = t;
  return { hearts: h, ...tier };
}
const bondTierOf = heartTierOf;

// Gender, romanceable status, and pixel-portrait appearance for every resident.
const CHARACTER_META = {
  mei: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f7cfb0", hairStyle: "bob", hairColor: "#4a2a28", hairShade: "#2c1718", eyeColor: "#3e2e5c", outfitStyle: "apron", outfitMain: "#e66e88", outfitAccent: "#fff6ee", accessory: "ribbon" },
    romance: {
      flirt: [
        "Oh! Haha, thank you—you always know how to make running the counter fun!",
        "Y-you think so? Careful, or I'll blush right in front of Grandpa Silas!",
        "Every time the store bell rings, I secretly hope it's you walking in.",
      ],
      datePrompt: "Mei twists her apron ribbon shyly. \"Wait—you want to spend some time together after the store closes?\"",
      dateOptions: [
        { label: "Stroll by the Rose Plaza fountain", reply: "The lantern light on the water is lovely... Walking beside you makes the whole square glow!", expr: "blush", pts: 35 },
        { label: "Share honey muffins on a bench", reply: "You remembered my favorite! Best evening break I've had all season.", expr: "happy", pts: 35 },
      ],
      confess: "Wait... you really feel the same way about me?! My heart is racing like crazy! Yes—I'd love to be yours!",
      propose: "A ring?! Oh my goodness... Yes! A thousand times yes! I can't wait for our life together at Wickstead Hollow!",
    },
  },
  taro: {
    gender: "male", romanceable: false,
    portrait: { skin: "#ecc09d", hairStyle: "elder_bald", hairColor: "#e6e8f0", hairShade: "#a2a8b8", eyeColor: "#382a24", outfitStyle: "robe", outfitMain: "#4d7850", outfitAccent: "#c98b44", accessory: "beard_long" },
  },
  leo: {
    gender: "male", romanceable: false,
    portrait: { skin: "#f7cfb0", hairStyle: "short_spiky", hairColor: "#a8522e", hairShade: "#6e3018", eyeColor: "#2f6b75", outfitStyle: "overalls", outfitMain: "#3e9ca6", outfitAccent: "#e0a938", accessory: "cap" },
  },
  johnny: {
    gender: "male", romanceable: false,
    portrait: { skin: "#eec3a0", hairStyle: "parted", hairColor: "#9c6238", hairShade: "#5e361c", eyeColor: "#2c4d32", outfitStyle: "suit", outfitMain: "#3b5998", outfitAccent: "#f2c44e", accessory: "hat_mayor" },
  },
  eleanor: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f2c8a8", hairStyle: "elder_bun", hairColor: "#eae4da", hairShade: "#b0a698", eyeColor: "#4a3842", outfitStyle: "collar", outfitMain: "#b85a78", outfitAccent: "#faf4e8" },
  },
  clara: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f5ccb0", hairStyle: "bun", hairColor: "#522f22", hairShade: "#301a12", eyeColor: "#2e4f3e", outfitStyle: "collar", outfitMain: "#356e57", outfitAccent: "#f0c678", accessory: "glasses" },
  },
  lily: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f8d4b8", hairStyle: "braids", hairColor: "#8a5f3c", hairShade: "#543720", eyeColor: "#4c396b", outfitStyle: "collar", outfitMain: "#8d6bb8", outfitAccent: "#ffc29e", accessory: "ribbon" },
  },
  bram: {
    gender: "male", romanceable: true,
    portrait: { skin: "#ecc09d", hairStyle: "parted", hairColor: "#c99a44", hairShade: "#8a6022", eyeColor: "#2e5434", outfitStyle: "vest", outfitMain: "#628f42", outfitAccent: "#c98b44", accessory: "scarf" },
    romance: {
      flirt: [
        "Heh. You've got an odd way of talking to a blacksmith. Not bad, though.",
        "Careful saying things like that near a hot forge—my ears are already red.",
        "I swing a hammer all day, yet somehow you're the one who leaves me tongue-tied.",
      ],
      datePrompt: "Bram wipes soot off his hands and looks at you sideways. \"Finished at the anvil early. Want to get out of the shop?\"",
      dateOptions: [
        { label: "Watch the sunset from Breezy Harbor", reply: "Quiet water, salty breeze, and good company. Beats staring into coal embers.", expr: "blush", pts: 35 },
        { label: "Grab hot stew at Rosewood Inn", reply: "Hah, now you speak my language. My treat—just sit next to me.", expr: "happy", pts: 35 },
      ],
      confess: "...You mean that? I'm not good with speeches, so listen once: you're the best thing in my life. Let's be together.",
      propose: "Wait—for real?! Look at my big clumsy hands... Let me put that ring on properly. I'll stand by you for life.",
    },
  },
  iris: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f7cfb0", hairStyle: "long_wavy", hairColor: "#e3b45a", hairShade: "#a87928", eyeColor: "#286e68", outfitStyle: "collar", outfitMain: "#4db0a4", outfitAccent: "#ffffff", accessory: "headband" },
    romance: {
      flirt: [
        "Oh my—is that a compliment for your town doctor? Careful, I might write a smile prescription.",
        "My pulse just jumped a little. Purely scientific observation, of course!",
        "Every checkup feels brighter when it's you stepping through the clinic door.",
      ],
      datePrompt: "Dr. Iris sets down her clipboard with a warm smile. \"Julian offered to cover the counter. Want to slip away for an hour?\"",
      dateOptions: [
        { label: "Walk the Breezy Harbor boardwalk", reply: "Hearing the waves with you clears away a whole week of paperwork. Stay close?", expr: "blush", pts: 35 },
        { label: "Pick herbs in Pinewood Forest", reply: "Fresh pine air and your laugh—best medicine in the valley!", expr: "happy", pts: 35 },
      ],
      confess: "Oh... I was hoping you'd say that! Off the record as a doctor—my heart has belonged to you for a while.",
      propose: "Is that a ring?! Oh, my hands are shaking—so much for steady clinic nerves! Yes, yes of course I'll marry you!",
    },
  },
  julian: {
    gender: "male", romanceable: true,
    portrait: { skin: "#f2c8a8", hairStyle: "parted", hairColor: "#2b334a", hairShade: "#181c2b", eyeColor: "#2e756b", outfitStyle: "collar", outfitMain: "#dce8e6", outfitAccent: "#3e9c8f", accessory: "glasses" },
    romance: {
      flirt: [
        "Haha, thank you! You're pretty charming yourself, farmer.",
        "Uh—did the clinic get warmer just now, or is that just you smiling at me?",
        "I brew calming tea all day, yet one look from you undoes all of it.",
      ],
      datePrompt: "Julian adjusts his glasses, smiling softly. \"I packed a thermos of chamomile tea. Care to join me?\"",
      dateOptions: [
        { label: "Explore the Pinewood herb trails", reply: "Show me your favorite meadow spot—anywhere is peaceful when I'm walking with you.", expr: "blush", pts: 35 },
        { label: "Relax by the plaza fountain", reply: "Watching the town wind down together feels wonderfully cozy.", expr: "happy", pts: 35 },
      ],
      confess: "You really mean it?! I thought I was just quietly crushing on you... I'm so happy to be with you!",
      propose: "For me?! Oh, wow... My heart's beating out of my chest! Yes—I want to take care of you for all our days.",
    },
  },
  lilah: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f2c6a6", hairStyle: "bun", hairColor: "#9c4a2e", hairShade: "#632a18", eyeColor: "#4a6332", outfitStyle: "apron", outfitMain: "#cc9139", outfitAccent: "#faf6ee" },
  },
  theo: {
    gender: "male", romanceable: false,
    portrait: { skin: "#ecc09d", hairStyle: "short_spiky", hairColor: "#785838", hairShade: "#4a341e", eyeColor: "#3b5228", outfitStyle: "vest", outfitMain: "#5f7a44", outfitAccent: "#b5693d" },
  },
  pippin: {
    gender: "male", romanceable: false,
    portrait: { skin: "#f6ceb0", hairStyle: "short_spiky", hairColor: "#ad8046", hairShade: "#6e4e24", eyeColor: "#366934", outfitStyle: "overalls", outfitMain: "#579e54", outfitAccent: "#e07058", accessory: "cap" },
  },
  hana: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f5ccb0", hairStyle: "bun", hairColor: "#a34326", hairShade: "#612116", eyeColor: "#365938", outfitStyle: "apron", outfitMain: "#5eb868", outfitAccent: "#f5ecd8" },
  },
  kenji: {
    gender: "male", romanceable: false,
    portrait: { skin: "#eec3a0", hairStyle: "parted", hairColor: "#28262b", hairShade: "#141216", eyeColor: "#2e2e36", outfitStyle: "collar", outfitMain: "#3f4b5e", outfitAccent: "#b83b3b", accessory: "scarf" },
  },
  marta: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f5ccb0", hairStyle: "ponytail", hairColor: "#8c3b2a", hairShade: "#542016", eyeColor: "#5c2e38", outfitStyle: "apron", outfitMain: "#b34d68", outfitAccent: "#fff8ee" },
  },
  toby: {
    gender: "male", romanceable: false,
    portrait: { skin: "#ecc09d", hairStyle: "short_spiky", hairColor: "#66442d", hairShade: "#3d2618", eyeColor: "#4f3a26", outfitStyle: "apron", outfitMain: "#d9c7a7", outfitAccent: "#b86b3d" },
  },
  duke: {
    gender: "male", romanceable: false,
    portrait: { skin: "#e8ba96", hairStyle: "parted", hairColor: "#3c2724", hairShade: "#211412", eyeColor: "#4f1627", outfitStyle: "vest", outfitMain: "#7d2942", outfitAccent: "#c99846", accessory: "mustache" },
  },
  manna: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f5ccb0", hairStyle: "long_wavy", hairColor: "#5e3650", hairShade: "#331b2b", eyeColor: "#4c2954", outfitStyle: "apron", outfitMain: "#784982", outfitAccent: "#faf0dc" },
  },
  oden: {
    gender: "male", romanceable: true,
    portrait: { skin: "#e8ba96", hairStyle: "short_spiky", hairColor: "#3b3030", hairShade: "#241c1c", eyeColor: "#4a3328", outfitStyle: "vest", outfitMain: "#c0463a", outfitAccent: "#9c7a4a" },
    romance: {
      flirt: [
        "Huh. Thanks. Didn't expect a compliment before noon.",
        "...You're staring. Not that I mind. Just—hard to measure timber straight like this.",
        "I'm quiet around most folks. With you, even silence feels solid as oak.",
      ],
      datePrompt: "Oden sets his plane down and looks over. \"Sun's dropping behind the pines. Walk with me for a bit?\"",
      dateOptions: [
        { label: "Walk the quiet Pinewood trail", reply: "Listen to that wind in the cedars. Glad it's you beside me.", expr: "blush", pts: 35 },
        { label: "Carve by the Rosewood Inn hearth", reply: "Here—I finished smoothing that little wooden bird for you. Keep it.", expr: "happy", pts: 35 },
      ],
      confess: "...Yeah. I'm glad you said it first, because I've been trying to find the words for weeks. You're mine, and I'm yours.",
      propose: "A ring... Handcrafted, too? Look—I already measured space for a bigger porch at your farmhouse. Yes. Always yes.",
    },
  },
  arthur: {
    gender: "male", romanceable: false,
    portrait: { skin: "#ecc09d", hairStyle: "elder_bald", hairColor: "#d8dce6", hairShade: "#949aa8", eyeColor: "#3c3228", outfitStyle: "vest", outfitMain: "#6e523a", outfitAccent: "#c99b3b", accessory: "glasses" },
  },
  evelyn: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f2c8a8", hairStyle: "elder_bun", hairColor: "#e8ebf2", hairShade: "#adb4c2", eyeColor: "#284f4f", outfitStyle: "collar", outfitMain: "#457d7d", outfitAccent: "#ffc9ad" },
  },
  rosie: {
    gender: "female", romanceable: false,
    portrait: { skin: "#f8d4b8", hairStyle: "ponytail", hairColor: "#422c26", hairShade: "#241612", eyeColor: "#852626", outfitStyle: "overalls", outfitMain: "#c44545", outfitAccent: "#ffe07d", accessory: "flower" },
  },
  willa: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f2c8a8", hairStyle: "braids", hairColor: "#6e4e8f", hairShade: "#3f2957", eyeColor: "#486b3a", outfitStyle: "collar", outfitMain: "#9a8f3e", outfitAccent: "#dfd4eb", accessory: "flower" },
    romance: {
      flirt: [
        "Careful, you're making me forget which herbs are in my basket!",
        "My cheeks feel warmer than chamomile tea... You're terribly sweet.",
        "I used to prefer the company of quiet ferns—until you came to the valley.",
      ],
      datePrompt: "Willa tucks a wildflower behind her ear, glancing up. \"The creek sparkles around this hour. Care to wander with me?\"",
      dateOptions: [
        { label: "Forage wildflowers by the creek", reply: "Every flower looks prettier when I get to tuck one into your hand.", expr: "blush", pts: 35 },
        { label: "Watch clouds in the forest clearing", reply: "I could stay right here listening to the breeze with you all evening.", expr: "happy", pts: 35 },
      ],
      confess: "Oh! My heart is fluttering like a moth in spring... Yes! I'd love nothing more than being with you.",
      propose: "A ring—for me?! Oh, look at how it catches the light... Yes! Let's grow a garden together for the rest of our lives!",
    },
  },
  marisol: {
    gender: "female", romanceable: true,
    portrait: { skin: "#e6b48e", hairStyle: "long_wavy", hairColor: "#342824", hairShade: "#1a1412", eyeColor: "#5e3322", outfitStyle: "vest", outfitMain: "#e0803a", outfitAccent: "#f5ecd8", accessory: "bandana" },
    romance: {
      flirt: [
        "Haha! Careful, farmer—sailors know flattery when we hear it! (I like it, though.)",
        "You're the only port in ten leagues that actually makes my heart skip!",
        "Every voyage feels twice as long now that I'm counting days back to you.",
      ],
      datePrompt: "Marisol leans on the harbor railing with a grin. \"My trunks are unpacked for the day. Want an adventure?\"",
      dateOptions: [
        { label: "Watch ships at the Breezy Harbor pier", reply: "A thousand horizons out there, and my favorite view is right next to me.", expr: "blush", pts: 35 },
        { label: "Swap travel stories at Rosewood Inn", reply: "One day I'll show you every port on my chart—if you'll come along!", expr: "happy", pts: 35 },
      ],
      confess: "Wait—you want to anchor down with a wanderer like me?! Haha, you've got a deal, sweetheart!",
      propose: "By the compass rose—a ring?! I'm trading my sea boots for farm boots—yes! Wherever you are is home!",
    },
  },
  sable: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f5d0b8", hairStyle: "long_wavy", hairColor: "#cdd4e2", hairShade: "#8b94ad", eyeColor: "#5246a8", outfitStyle: "robe", outfitMain: "#6c5fc7", outfitAccent: "#eef1f7", accessory: "headband" },
    romance: {
      flirt: [
        "Hmm... Was that flattery? My stars didn't forecast that today.",
        "Don't look at me so warmly. I lose track of my star charts.",
        "I used to spend every night looking only at the sky. Now I look for your lantern first.",
      ],
      datePrompt: "Sable closes her almanac gently. \"The evening sky is clear tonight. Will you stargaze with me?\"",
      dateOptions: [
        { label: "Stargaze outside Starlight Cottage", reply: "See that bright pair above the pines? Tonight I'm naming them after us.", expr: "blush", pts: 35 },
        { label: "Sip warm cider by the Hot Spring", reply: "Quiet steam, starry sky, and your hand near mine... It's magic.", expr: "happy", pts: 35 },
      ],
      confess: "...You really love me? I read every omen in the valley, and yet the best one walked right up to my door. Yes.",
      propose: "A star-bright ring... You don't need a telescope to see my answer. Yes—always yes.",
    },
  },
  agnes: {
    gender: "female", romanceable: false,
    portrait: { skin: "#eec3a0", hairStyle: "elder_bun", hairColor: "#d8d4e6", hairShade: "#9b94b0", eyeColor: "#344f34", outfitStyle: "collar", outfitMain: "#557a55", outfitAccent: "#aab2eb" },
  },
  finn: {
    gender: "male", romanceable: true,
    portrait: { skin: "#e8ba96", hairStyle: "parted", hairColor: "#78482c", hairShade: "#4a2a18", eyeColor: "#283c66", outfitStyle: "coat", outfitMain: "#38568f", outfitAccent: "#f2c44e", accessory: "hat_captain" },
    romance: {
      flirt: [
        "Har! Flattering an old sea dog like me? Careful—I might believe ya!",
        "Well blow me down... My face is redder than a boiled lobster, isn't it?",
        "I've chased tides across three oceans, yet you're the calmest harbor I've ever known.",
      ],
      datePrompt: "Captain Finn tips his cap with a grin. \"Tide's slack and the gulls are turning in. Care to walk the pier with me?\"",
      dateOptions: [
        { label: "Watch the tide off West Pier", reply: "Ain't no sunset at sea finer than sharing this dock with you. Har!", expr: "blush", pts: 35 },
        { label: "Share chowder at Rosewood Inn", reply: "Best catch of the day wasn't a Golden Carp—it was getting dinner with you!", expr: "happy", pts: 35 },
      ],
      confess: "Hold on—you're serious about this old captain?! Har! You just made me the luckiest soul on land or sea!",
      propose: "By Davy Jones—a ring?! Put 'er right there, mate! I'm dropping anchor in Wickstead Hollow for good!",
    },
  },
  sammy: {
    gender: "male", romanceable: false,
    portrait: { skin: "#f5ccb0", hairStyle: "short_spiky", hairColor: "#c49652", hairShade: "#85602c", eyeColor: "#294c82", outfitStyle: "sailor", outfitMain: "#30528a", outfitAccent: "#d94343", accessory: "cap" },
  },
  garrick: {
    gender: "male", romanceable: false,
    portrait: { skin: "#e6b692", hairStyle: "parted", hairColor: "#c4c4cc", hairShade: "#757580", eyeColor: "#403028", outfitStyle: "vest", outfitMain: "#8a6a3e", outfitAccent: "#8a3b2e", accessory: "beard_short" },
  },
  poppy: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f7d0b5", hairStyle: "long_wavy", hairColor: "#f078ad", hairShade: "#b83b72", eyeColor: "#752c56", outfitStyle: "apron", outfitMain: "#c7a4f2", outfitAccent: "#fff8fc", accessory: "flower" },
    romance: {
      flirt: [
        "Eep! You're sweeter than wildflower honey! Keep talking like that and I'll drop my watering can!",
        "My face is totally matching the pink cosmos right now, isn't it?!",
        "Even my busiest honeybees slow down when you stop by to say hello to me.",
      ],
      datePrompt: "Poppy holds up a tiny jar of clover honey, smiling brightly. \"Want to sneak away to a sunny spot together?\"",
      dateOptions: [
        { label: "Picnic in Rose Orchard Park", reply: "Fresh air, sweet honey, and you sitting right beside me—best day ever!", expr: "blush", pts: 35 },
        { label: "Spot butterflies in Pinewood Forest", reply: "Look, one landed near your shoulder! Even the forest critters adore you!", expr: "happy", pts: 35 },
      ],
      confess: "Wait, really?! Yay!! Oh, I'm so happy I could twirl right into a flowerbed! Let's be together!",
      propose: "A ring!! Oh, it sparkles like morning dew on petals! Yes, yes, a million times yes!",
    },
  },
  freya: {
    gender: "female", romanceable: true,
    portrait: { skin: "#f7cfb0", hairStyle: "long_wavy", hairColor: "#f0c854", hairShade: "#ad8022", eyeColor: "#6e3ca6", outfitStyle: "vest", outfitMain: "#382e38", outfitAccent: "#c93b4b", accessory: "checkered_bandana" },
    romance: {
      flirt: [
        "Hmph—smooth words for a farmer. Careful, I might actually write a verse about you.",
        "Don't look at me like that... even a bard forgets her lyrics when her heart races.",
        "You know, every ballad I play lately seems to end up sounding like your name.",
      ],
      datePrompt: "Freya slings her lute over one shoulder with a knowing smile. \"Got an hour free before dusk. Walk with me?\"",
      dateOptions: [
        { label: "Listen to a quiet song by the fountain", reply: "That tune wasn't from any tavern—I wrote it thinking of you on your farm.", expr: "blush", pts: 35 },
        { label: "Watch the sea mist at Breezy Harbor", reply: "Usually I never stay in one town long... yet with you, I don't want to leave.", expr: "happy", pts: 35 },
      ],
      confess: "Heh... looks like you finally caught this wanderer's heart. Fine—I'm yours, farmer. Don't lose me!",
      propose: "Whoa—a ring?! Guess my wandering days just found their favorite destination. Yes! Let's make our own story!",
    },
  },
  rowan: {
    gender: "male", romanceable: true,
    portrait: { skin: "#f2c6a6", hairStyle: "parted", hairColor: "#9c5230", hairShade: "#5e2d18", eyeColor: "#2e6b44", outfitStyle: "vest", outfitMain: "#3d8254", outfitAccent: "#e6b84c", accessory: "scarf" },
    romance: {
      flirt: [
        "Whoa, thanks! Haha, you always catch me off guard when you smile like that.",
        "I was just pruning the vines, and suddenly my hands forgot what they were doing!",
        "Every time I cross the bridge toward town, I catch myself looking for you first.",
      ],
      datePrompt: "Rowan brushes a leaf off his vest, grinning warmly. \"Just wrapped up in the orchard. Want to hang out?\"",
      dateOptions: [
        { label: "Sample sweet cider in Suncrest Vineyard", reply: "Best vintage in the valley—and even sweeter sharing a bench with you.", expr: "blush", pts: 35 },
        { label: "Explore the Pinewood woods together", reply: "I could walk these trails with you from sunrise to starlight!", expr: "happy", pts: 35 },
      ],
      confess: "Wait—you feel that way too?! I've been hoping all season! Yes—let's be together!",
      propose: "Is that... a ring?! My knees just went softer than ripe melon! Yes! Let's grow old side by side!",
    },
  },
  kai: {
    gender: "male", romanceable: true,
    portrait: { skin: "#e6b48c", hairStyle: "short_spiky", hairColor: "#263044", hairShade: "#141a26", eyeColor: "#297a78", outfitStyle: "vest", outfitMain: "#2b8a82", outfitAccent: "#e87e4d", accessory: "bandana" },
    romance: {
      flirt: [
        "Haha, smooth! Good thing I know how to stay cool around a hot grill!",
        "Whoa—okay, you win. My face is officially warmer than summer sand.",
        "Most folks come to the harbor for fish. Lately I'm just waiting for you.",
      ],
      datePrompt: "Kai grins, tossing a wooden ladle onto the counter. \"Boats are tied down for the afternoon. Wanna hang out?\"",
      dateOptions: [
        { label: "Walk along the sunlit ocean pier", reply: "Hear those waves? Still doesn't beat the sound of you laughing next to me.", expr: "blush", pts: 35 },
        { label: "Grab treats at Hearthstone Bakery", reply: "Sweet tarts and sweeter company—you always make my day, farmer!", expr: "happy", pts: 35 },
      ],
      confess: "Wait, serious?! Aw man, you just made my whole year! Come here—I'm so glad you told me!",
      propose: "A ring?! For me?! Haha, I'm grinning from ear to ear—YES! Let's build our life together right here in the Hollow!",
    },
  },
};

const VOICE_PITCHES = {
  // Children (1.36–1.44)
  leo: 1.36, pippin: 1.38, sammy: 1.40, lily: 1.42, rosie: 1.44,
  // Female adults (1.12–1.24)
  marisol: 1.12, clara: 1.13, willa: 1.14, lilah: 1.15, hana: 1.16, iris: 1.17,
  marta: 1.18, manna: 1.19, mei: 1.20, sable: 1.21, freya: 1.22, poppy: 1.24,
  // Elder females (1.00–1.08)
  agnes: 1.00, evelyn: 1.03, eleanor: 1.06,
  // Male adults (0.82–0.92)
  bram: 0.82, oden: 0.83, duke: 0.84, finn: 0.85, theo: 0.86, kenji: 0.87,
  kai: 0.89, toby: 0.90, rowan: 0.91, julian: 0.92,
  // Elder males (0.70–0.78)
  garrick: 0.70, arthur: 0.74, taro: 0.76, johnny: 0.78,
};

for (const c of CHARACTERS) {
  const m = CHARACTER_META[c.id];
  if (m) {
    c.gender = m.gender;
    c.romanceable = m.romanceable;
    c.portrait = m.portrait;
    if (m.romance) c.romance = m.romance;
  }
  if (VOICE_PITCHES[c.id] !== undefined) c.voicePitch = VOICE_PITCHES[c.id];
}

// Interactive multi-choice chat topics for every villager (2 custom topics x 3 options each).
const CUSTOM_CHAT_TOPICS = {
  mei: [
    {
      prompt: "I'm rearranging the General Store seed shelves today! Which Wickstead Hollow crop makes you proudest to grow?",
      options: [
        { label: "Crisp turnips & radishes!", playerExpr: "happy", reply: "Classic and reliable! Grandpa Silas says root crops show a farmer's true patience.", expr: "happy", pts: 20 },
        { label: "Sweet strawberries for tarts!", playerExpr: "blush", reply: "Ooh, me too!! Wait—did you see me sneaking a strawberry tart behind the counter?!", expr: "blush", pts: 25 },
        { label: "Whichever fetches the most coin!", playerExpr: "laughing", reply: "Haha, spoken like a shrewd grocer! Just remember to leave room for a flowerbed too.", expr: "laughing", pts: 15 },
      ],
    },
    {
      prompt: "Between us... sometimes I worry I'll never run the shop as smoothly as Grandpa Silas did.",
      options: [
        { label: "You're already the heart of Market St!", playerExpr: "blush", reply: "Really? Hearing that from you makes my shoulders drop an inch... Thank you.", expr: "blush", pts: 25 },
        { label: "Let's walk by the fountain after closing", playerExpr: "happy", reply: "A breather by the water sounds wonderful! Wait—was that an invitation?!", expr: "surprised", pts: 25 },
        { label: "Did Leo scramble the seed bins again?", playerExpr: "thinking", reply: "Ugh, YES! He hid two frogs behind the turnip packets this morning!", expr: "angry", pts: 20 },
      ],
    },
  ],
  taro: [
    {
      prompt: "My left knee's tingling like a tuning fork—mark my words, cool rain's rolling in before midnight!",
      options: [
        { label: "Better than Sable's almanac?", playerExpr: "laughing", reply: "Hoh! Don't tell Sable, but my knees beat her star charts three storms out of five!", expr: "laughing", pts: 25 },
        { label: "Should I cover my tender sprouts?", playerExpr: "worried", reply: "No need to fret, sprout—a gentle valley rain saves your watering can some work!", expr: "happy", pts: 20 },
        { label: "Maybe you stood too long in the plaza", playerExpr: "thinking", reply: "Nonsense! A retired grocer's joints are civic weather instruments, thank you kindly!", expr: "angry", pts: 15 },
      ],
    },
    {
      prompt: "Shh—don't tell Mei, I slipped Leo an extra honey muffin before he ran off to the fountain.",
      options: [
        { label: "Your secret's safe with me, Grandpa!", playerExpr: "happy", reply: "Haha, good lad! What's a grandfather for if not spoiling his grandkids a little?", expr: "happy", pts: 25 },
        { label: "He already traded half to Lily for a beetle!", playerExpr: "surprised", reply: "Wait—he did WHAT?! Hahaha! That boy's got merchant blood after all!", expr: "surprised", pts: 20 },
        { label: "Make sure you save a cup of tea for yourself", playerExpr: "worried", reply: "Aww, look at you fussing over an old fellow. Come share a pot at the store soon.", expr: "blush", pts: 25 },
      ],
    },
  ],
  leo: [
    {
      prompt: "Psst! Wanna see my top-secret frog-catching jar? I named the green spotted one Sir Croaks!",
      options: [
        { label: "Whoa, does Sir Croaks jump super high?", playerExpr: "surprised", reply: "Higher than Mayor Johnny's hat!! Wait—don't tell Mei he's under the seed counter!", expr: "laughing", pts: 25 },
        { label: "Does Lily have him in her notebook?", playerExpr: "thinking", reply: "Yeah! She drew him wearing a tiny crown while we hid behind the library shelves!", expr: "happy", pts: 20 },
        { label: "Ew, put him back by the creek!", playerExpr: "worried", reply: "Hey! He's a distinguished gentleman! ...Okay, fine, he does smell a little swampy.", expr: "sad", pts: 15 },
      ],
    },
    {
      prompt: "Toby always sneaks me the crispy warm heel off the first loaf when Mei sends me for flour!",
      options: [
        { label: "Warm bread heels are the best part!", playerExpr: "happy", reply: "Right?! Marta pretends not to see, then puts extra strawberry jam right next to it!", expr: "happy", pts: 25 },
        { label: "Wait till Captain Finn hears you're eating bait!", playerExpr: "laughing", reply: "Hey!! I'm STILL gonna catch a Golden Carp bigger than his hat one day!", expr: "angry", pts: 20 },
        { label: "Do you ever share a bite with Grandpa Silas?", playerExpr: "neutral", reply: "Always! Well... mostly! He likes the crust and I like the squishy middle!", expr: "blush", pts: 20 },
      ],
    },
  ],
  johnny: [
    {
      prompt: "Bless my soul, have you seen my brass pocketwatch? I had it right before my harbor budget speech!",
      options: [
        { label: "Check your coat pocket—under the ribbon!", playerExpr: "thinking", reply: "Aha!! Right under the festival ribbon! Eleanor warned me I'd lose my own collar next.", expr: "surprised", pts: 25 },
        { label: "Were your speeches running a bit long again?", playerExpr: "laughing", reply: "Hmph! Forty-two minutes on cobblestone drainage is riveting civic theater!", expr: "angry", pts: 15 },
        { label: "I'll help you retrace your steps to the Inn", playerExpr: "worried", reply: "Now that's true Brindlewick neighborliness. You're a credit to Wickstead Hollow!", expr: "happy", pts: 25 },
      ],
    },
    {
      prompt: "Eleanor locked my Town Hall ledger in a drawer and ordered me to take fresh air on the plaza.",
      options: [
        { label: "Smart lady—even mayors need a breather!", playerExpr: "happy", reply: "Haha, don't let her hear you agree—she'll double my evening strolls!", expr: "laughing", pts: 20 },
        { label: "Come check out how green the Hollow looks!", playerExpr: "happy", reply: "Seeing your fields thrive puts more pride in me than any balanced budget ever could.", expr: "blush", pts: 25 },
        { label: "Wait—who's watching the tax receipts?!", playerExpr: "surprised", reply: "Oh dear... don't remind me! Wait—no, Eleanor has the key anyway.", expr: "worried", pts: 15 },
      ],
    },
  ],
  eleanor: [
    {
      prompt: "Come sit a moment, dear—Marta just poured rosehip tea, and I'm catching up on the plaza news!",
      options: [
        { label: "Wait—what's the latest town gossip?", playerExpr: "surprised", reply: "Oh, nothing scandalous! Just Bram and Oden arguing over porch hinges while pretending not to be best friends!", expr: "laughing", pts: 25 },
        { label: "Did Johnny remember to eat lunch today?", playerExpr: "worried", reply: "Only because I tucked a cheese roll straight into his speech folder! Bless that man.", expr: "sad", pts: 20 },
        { label: "I love the ribbons you sewed on the lamps!", playerExpr: "happy", reply: "Oh, aren't you sweet! I stitched a spare set just in case spring wind frays them.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "I'm updating the Town Hall archive with every crop Wickstead Hollow has shipped this season!",
      options: [
        { label: "You're keeping a record of my farm?!", playerExpr: "surprised", reply: "Of course! Fifty years from now, folks will read how you woke the whole Hollow back up.", expr: "happy", pts: 25 },
        { label: "Write down that my turnips won't quit!", playerExpr: "laughing", reply: "Haha, noted in neat ink: 'Turnips—relentless and delicious!'", expr: "laughing", pts: 20 },
        { label: "Just don't list the weeds I forgot to pull...", playerExpr: "blush", reply: "My lips are sealed, dear. Every great garden starts with a few stubborn dandelions.", expr: "happy", pts: 20 },
      ],
    },
  ],
  clara: [
    {
      prompt: "Oh dear... someone checked out 'Botanical Lore of the Eastern Ridge' three weeks ago and never signed the slip!",
      options: [
        { label: "Check Rowan's satchel or Freya's lute case!", playerExpr: "thinking", reply: "Aha! Rowan was sketching apple grafts yesterday—I'll ask him gently at lunch!", expr: "surprised", pts: 25 },
        { label: "Wait—was it Leo using it to press leaves?", playerExpr: "laughing", reply: "Oh goodness, I hope not—my dictionary spine is still recovering from Lily's wildflowers!", expr: "worried", pts: 20 },
        { label: "A missing book is awful—want help searching?", playerExpr: "sad", reply: "Thank you, that's awfully kind. It's nice having someone who cares about quiet old pages.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "I've been cataloging Sable's handwritten almanacs—her handwriting turns sideways whenever a comet passes!",
      options: [
        { label: "Are her weather forecasts actually accurate?", playerExpr: "thinking", reply: "Uncannily so! Though Grandpa Silas insists his knees beat her by half a day.", expr: "happy", pts: 20 },
        { label: "Does she ever borrow books on poetry?", playerExpr: "happy", reply: "Only when she thinks nobody is looking. Please keep that between us.", expr: "blush", pts: 25 },
        { label: "That sounds like a headache to transcribe!", playerExpr: "worried", reply: "Truthfully, my eyes ache by five—a warm cup of cider fixes it right up.", expr: "neutral", pts: 15 },
      ],
    },
  ],
  lily: [
    {
      prompt: "Shhh! Look at my Detective Notebook—Case #14: Who keeps leaving muddy footprints outside the Bakery?!",
      options: [
        { label: "Could it be Pippin or a runaway truffle pig?", playerExpr: "thinking", reply: "Ooh!! Adding 'suspiciously small hoofprints' under Clue Three right now!", expr: "surprised", pts: 25 },
        { label: "Wait... are those MY farm boot prints?!", playerExpr: "blush", reply: "Gasp!! Caught red-handed—er, mud-footed! Case closed!!", expr: "laughing", pts: 25 },
        { label: "Shouldn't you be finishing your reading?", playerExpr: "neutral", reply: "Hey! Every great detective needs field research before dictionary time!", expr: "angry", pts: 15 },
      ],
    },
    {
      prompt: "Mama lets me press pretty petals between the big heavy encyclopedias upstairs!",
      options: [
        { label: "I'll bring you pink cosmos next bloom!", playerExpr: "happy", reply: "Yay!! I'll save the prettiest blank page in my notebook just for your flowers!", expr: "happy", pts: 25 },
        { label: "Careful not to squish any honeybees inside!", playerExpr: "worried", reply: "Oh! Poppy taught me to shake each blossom gently first so nobody gets dizzy!", expr: "blush", pts: 20 },
        { label: "Do encyclopedias ever get petal stains?", playerExpr: "thinking", reply: "Shhh... only on page four hundred, and Mama hasn't checked the 'P' volume yet!", expr: "laughing", pts: 20 },
      ],
    },
  ],
  bram: [
    {
      prompt: "Oden and I have been arguing all week—does forged iron or seasoned oak hold Brindlewick together?",
      options: [
        { label: "Solid forged steel—nothing outlasts your anvil!", playerExpr: "happy", reply: "Hah! Finally someone in this valley has a working pair of eyes.", expr: "happy", pts: 25 },
        { label: "You two need each other's craft—admit it!", playerExpr: "laughing", reply: "...Tch. Don't say that where Oden can hear, or he'll carve a smug bird about it.", expr: "blush", pts: 25 },
        { label: "Oak! Iron just rusts in harbor salt!", playerExpr: "thinking", reply: "Rusts?! If you oil a blade properly it outlives three oaks! Hmph!", expr: "angry", pts: 15 },
      ],
    },
    {
      prompt: "I'm testing new quenching oil down in the forge basement. How's your hammer holding up in the Old Mine?",
      options: [
        { label: "Slices through ore like warm butter!", playerExpr: "happy", reply: "Good. Bring me Silver or Gold ore anytime and I'll make it sing louder.", expr: "happy", pts: 25 },
        { label: "Honestly, the deeper rocks wear me out...", playerExpr: "sad", reply: "Don't swing blind when your arms shake. Rest at the Hot Spring and come back steady.", expr: "worried", pts: 20 },
        { label: "Ever catch anything on Thursdays at the pier?", playerExpr: "laughing", reply: "Keep your voice down! ...Two boots and a tiny Creek Fish. Don't tell Finn.", expr: "blush", pts: 20 },
      ],
    },
  ],
  iris: [
    {
      prompt: "I heard Garrick telling folks you stayed down in the Old Mine past ten last night. Is that true?!",
      options: [
        { label: "Guilty... I lost track of the ore veins!", playerExpr: "blush", reply: "Promise me you'll pack a Bodigizer XL and leave before dark next time—I worry!", expr: "worried", pts: 25 },
        { label: "Don't lecture me, Doc—I feel great!", playerExpr: "laughing", reply: "Hah! That's what every stubborn miner says five minutes before fainting on my rug!", expr: "angry", pts: 15 },
        { label: "Only until my lantern flickered, I promise", playerExpr: "neutral", reply: "Good. Look after yourself—Brindlewick needs its farmer in one piece. I do too.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "Wednesdays are my only quiet walk along Breezy Harbor while Julian guards the clinic desk.",
      options: [
        { label: "You deserve a real break—no clipboards!", playerExpr: "happy", reply: "Hearing the gulls instead of coughs? Best prescription I've filled all month!", expr: "happy", pts: 25 },
        { label: "Wait, does Julian sneak peppermint tea on you?", playerExpr: "surprised", reply: "Wait—you noticed that too?! Haha, he thinks I don't spot the mug hiding behind my chart!", expr: "laughing", pts: 20 },
        { label: "Walk with me down the pier next Wednesday?", playerExpr: "blush", reply: "I... I'd really like that. Just don't bring any scraped knees along as an excuse!", expr: "blush", pts: 25 },
      ],
    },
  ],
  julian: [
    {
      prompt: "Shh—I'm perfecting a secret chamomile-and-mint tea blend to sneak onto Dr. Iris's desk before noon.",
      options: [
        { label: "That's so thoughtful—she works nonstop!", playerExpr: "happy", reply: "Right? She lectures the whole valley about rest and forgets to take five minutes herself!", expr: "happy", pts: 25 },
        { label: "What's the secret ingredient—Willa's honey?", playerExpr: "thinking", reply: "Whoa, sharp guess! Just one drop of Poppy's clover honey and dried lemon balm.", expr: "surprised", pts: 20 },
        { label: "Does she ever catch you swapping her mug?", playerExpr: "laughing", reply: "Sometimes! And then she pretends to scold me while drinking every single drop.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "Sundays I hike up Pinewood Forest to check on the wild herb patches—want to join sometime?",
      options: [
        { label: "Yes! Show me which leaves make good tea!", playerExpr: "happy", reply: "Deal! Walking those trails with someone who notices the little blooms sounds wonderful.", expr: "blush", pts: 25 },
        { label: "Watch out for sleepy bears—or Garrick!", playerExpr: "laughing", reply: "Haha, only bears I've seen are Pippin's truffle pigs snuffling under oak roots!", expr: "laughing", pts: 20 },
        { label: "I usually spend Sundays catching up on chores...", playerExpr: "sad", reply: "Hey, don't burn out. Even one quiet hour under the pines restores half your stamina.", expr: "worried", pts: 20 },
      ],
    },
  ],
  lilah: [
    {
      prompt: "You would NOT believe my morning—one of our plumpest Truffle Pigs bolted straight down Ranch Ave!",
      options: [
        { label: "No way! Did you catch him before the plaza?!", playerExpr: "surprised", reply: "Barely! He stopped dead in front of Toby's bakery window sniffing warm sourdough!", expr: "laughing", pts: 25 },
        { label: "Was Pippin trying to ride him again?", playerExpr: "thinking", reply: "Don't even joke—he had a little rope bridle ready and everything!", expr: "angry", pts: 15 },
        { label: "Glad nobody got hurt—pigs are fast!", playerExpr: "worried", reply: "Fast as greased lightning! Good thing Theo blocked the alley with a fodder bale.", expr: "happy", pts: 20 },
      ],
    },
    {
      prompt: "Every chick, calf, piglet, and foal at Meadowbrook already has three nicknames thanks to Pippin.",
      options: [
        { label: "What did he name the spotted calf?", playerExpr: "happy", reply: "'Sir Moo-a-Lot'! And honestly, the calf answers to it faster than my whistle!", expr: "laughing", pts: 25 },
        { label: "Your animals look happier than anywhere else", playerExpr: "blush", reply: "Aww, bless you! Happy critters give golden eggs and rich milk—it's worth every chore.", expr: "blush", pts: 25 },
        { label: "Don't let them wander into my turnip patch!", playerExpr: "neutral", reply: "Cross my heart, I double-latched the south paddock gate this morning!", expr: "worried", pts: 15 },
      ],
    },
  ],
  theo: [
    {
      prompt: "After that Truffle Pig jailbreak down Ranch Ave, my boots are still half-buried in mud!",
      options: [
        { label: "Heard you dove into a haystack to catch him!", playerExpr: "laughing", reply: "Haha, graceful as a fallen fencepost—but hey, we saved Marta's flowerpots!", expr: "laughing", pts: 25 },
        { label: "Seriously though, are Truffle Pigs worth raising?", playerExpr: "thinking", reply: "Worth every coin! Turn one loose outside and it'll root up Forest Truffles right quick.", expr: "happy", pts: 20 },
        { label: "Hope you didn't tweak your back hauling bales", playerExpr: "worried", reply: "Ah, just sore shoulders—nothing a mug of spiced cider won't patch up tonight.", expr: "neutral", pts: 20 },
      ],
    },
    {
      prompt: "Nothing beats watching a good Ranch Horse stretch its legs along the road back to Wickstead Hollow.",
      options: [
        { label: "Chestnut's already spoiled me—walking feels slow!", playerExpr: "happy", reply: "Hah! Once you ride, you never go back. Cuts the trip to town in half!", expr: "happy", pts: 25 },
        { label: "Pippin swears he's ready to ride solo!", playerExpr: "surprised", reply: "Over Henrietta's dead apron! That boy's feet barely reach the stirrup leather!", expr: "angry", pts: 20 },
        { label: "Let me know if you ever run short on fodder", playerExpr: "blush", reply: "Mighty neighborly of you—Meadowbrook always looks out for fellow muddy boots.", expr: "blush", pts: 25 },
      ],
    },
  ],
  pippin: [
    {
      prompt: "Shhh! When Dad isn't looking, I practice sitting on Chestnut's saddle—I almost touched the stirrups!",
      options: [
        { label: "Whoa! Hold onto his mane if he trots!", playerExpr: "surprised", reply: "He just snorted and licked my cap! I think he wants me to be his captain!", expr: "laughing", pts: 25 },
        { label: "Wait till Henrietta catches you climbing the fence!", playerExpr: "worried", reply: "Aw man, she's got hawk eyes... Okay, I'll stick to brushing his tail for now.", expr: "sad", pts: 15 },
        { label: "Practice on a hay bale first, cowboy!", playerExpr: "thinking", reply: "Hey—that's actually genius! Hay bales never buck when hens squawk!", expr: "happy", pts: 25 },
      ],
    },
    {
      prompt: "I'm Chief Barn & Coop Inspector! Wanna hear my official report on Brindlewick's fastest animals?",
      options: [
        { label: "Yes! Who wins—truffle pigs or Sammy?", playerExpr: "laughing", reply: "Truffle pigs on mud, Sammy on dry cobblestones—though I beat BOTH down to the bridge!", expr: "laughing", pts: 25 },
        { label: "How's grumpy Old Cluck doing today?", playerExpr: "happy", reply: "She only pecked my boot ONCE! That means she likes me!", expr: "happy", pts: 20 },
        { label: "Did you remember to refill the water troughs?", playerExpr: "neutral", reply: "Ugh... wait... lemme go double-check right now before Mom asks!!", expr: "surprised", pts: 20 },
      ],
    },
  ],
  hana: [
    {
      prompt: "Evening crowd at Rosewood Inn gets lively fast—Bram and Captain Finn already claimed the corner table!",
      options: [
        { label: "Are they arguing over the last berry tart again?", playerExpr: "laughing", reply: "Every single night! Last Tuesday Kenji split one with a ruler so nobody sulked!", expr: "laughing", pts: 25 },
        { label: "I love how warm the hearth feels after dark", playerExpr: "happy", reply: "Whenever I spot your lantern down the road, I put the kettle right back on for you.", expr: "blush", pts: 25 },
        { label: "Any travelers passing through lately?", playerExpr: "thinking", reply: "Mostly Freya strumming new verses and Marisol bringing spice tales from the coast.", expr: "happy", pts: 20 },
      ],
    },
    {
      prompt: "Guests keep asking what farm grows the crisp carrots in Kenji's evening stew!",
      options: [
        { label: "Tell 'em Wickstead Hollow sends its finest!", playerExpr: "happy", reply: "Oh, I brag about your fields to every stranger who steps off the harbor boat!", expr: "happy", pts: 25 },
        { label: "Wait—did Kenji actually let someone taste early?!", playerExpr: "surprised", reply: "Only after his 'burnt broth incident' last week—he's been extra careful since!", expr: "worried", pts: 20 },
        { label: "Hope I'm not keeping your pantry too full!", playerExpr: "blush", reply: "Never! Fresh produce from a friend is the secret heart of this whole inn.", expr: "blush", pts: 25 },
      ],
    },
  ],
  kenji: [
    {
      prompt: "Okay, promise not to laugh—I turned my back to chop garlic and scorched an entire pot of clam chowder!",
      options: [
        { label: "Haha, even master chefs smoke the ceiling once!", playerExpr: "laughing", reply: "Don't remind Captain Finn—he offered to rename it 'Blackened Harbor Surprise'!", expr: "angry", pts: 20 },
        { label: "Oh no! Need fresh milk or potatoes to restart?", playerExpr: "worried", reply: "You're a lifesaver! Crisp farm produce fixes half the disasters a hot stove causes.", expr: "happy", pts: 25 },
        { label: "Tell Hana it's 'smoky roasted style'!", playerExpr: "thinking", reply: "Hah! Hana knows my face too well—she smelled the burnt pot from the front desk!", expr: "laughing", pts: 20 },
      ],
    },
    {
      prompt: "Every sunrise I walk North Market St for Toby's flour and Mei's greens before firing the range.",
      options: [
        { label: "What's your favorite dish to cook with my crops?", playerExpr: "happy", reply: "Ripe summer tomatoes simmered slow with sea bream—makes the whole dining room hum.", expr: "happy", pts: 25 },
        { label: "Do you ever get to sit down and eat, Chef?", playerExpr: "sad", reply: "Wait... you sound just like Hana. Yeah, she forces me onto a stool after nine.", expr: "blush", pts: 25 },
        { label: "Skip the flowers on the plate garnish, right?", playerExpr: "neutral", reply: "Ugh, yes—leave pink cosmos in Poppy's vase, not on my stew ladle!", expr: "neutral", pts: 15 },
      ],
    },
  ],
  marta: [
    {
      prompt: "Oh, disaster! My strawberry glaze crystallized on the cooling rack before the plaza bells even rang!",
      options: [
        { label: "Crunchy berry caramel sounds delicious actually!", playerExpr: "happy", reply: "Wait—really?! Haha, maybe I'll call them 'Sunburst Tarts' and pretend it was planned!", expr: "surprised", pts: 25 },
        { label: "Did Toby turn the bread oven up too high again?", playerExpr: "thinking", reply: "You know it! That man heats the whole street like a blacksmith forge!", expr: "angry", pts: 20 },
        { label: "Don't stress—Eleanor & Lily will eat every crumb!", playerExpr: "laughing", reply: "True! Those two could clear a cooling tray before the icing even sets.", expr: "laughing", pts: 20 },
      ],
    },
    {
      prompt: "Every Tuesday Toby and I lock the ovens and finally sit down in East Plaza with zero flour in our hair.",
      options: [
        { label: "You two earn every minute of Tuesday rest!", playerExpr: "happy", reply: "Bless you! Though I still catch myself sniffing the breeze for cinnamon.", expr: "blush", pts: 25 },
        { label: "Next harvest I'll bring plump strawberries!", playerExpr: "happy", reply: "Ooh, your berries practically melt into jam by themselves—save me a whole basket!", expr: "happy", pts: 25 },
        { label: "Wait—where do folks get muffins on Tuesdays?!", playerExpr: "surprised", reply: "Haha! They stock up on Monday night—Leo buys two just in case!", expr: "laughing", pts: 15 },
      ],
    },
  ],
  toby: [
    {
      prompt: "Shh—I always slice off the warm crusty heels of the dawn loaf before Leo runs past the bakery door.",
      options: [
        { label: "He told me it's his favorite breakfast!", playerExpr: "happy", reply: "Haha, brightens my whole morning seeing that kid sprint off grinning with butter on his chin!", expr: "happy", pts: 25 },
        { label: "Wait—doesn't Mei scold him for spoiling dinner?", playerExpr: "worried", reply: "What Mei doesn't see at seven in the morning counts as baker's charity!", expr: "laughing", pts: 20 },
        { label: "Save a warm heel for a hungry farmer too?", playerExpr: "blush", reply: "Anytime you pass our door, friend—there's always a crusty slice waiting on the rack.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "Evenings at Rosewood Inn, Bram and I trade tall tales over a plate of Kenji's roasted potatoes.",
      options: [
        { label: "Who tells taller tales—you or Captain Finn?", playerExpr: "laughing", reply: "Finn, by ten fathoms! Though my story about the six-pound pumpkin comes close!", expr: "laughing", pts: 20 },
        { label: "What's the trick to golden Country Bread?", playerExpr: "thinking", reply: "Patience and a hot hearth—same steady rhythm as tending good soil, honestly.", expr: "happy", pts: 25 },
        { label: "Just don't tell Marta about the glaze incident!", playerExpr: "neutral", reply: "Hah! Too late, I already wore the sticky apron—best not to poke the pastry chef.", expr: "worried", pts: 15 },
      ],
    },
  ],
  duke: [
    {
      prompt: "Delphine and I have been at it since dawn—she wants sweeter dessert grapes, while I swear by dry oak!",
      options: [
        { label: "Dry oak vintage has true cellar character!", playerExpr: "happy", reply: "Hah! Finally a soul with a proper palate! Wait till Delphine hears you agree with me!", expr: "happy", pts: 25 },
        { label: "Why not press both—dry casks and sweet juice?", playerExpr: "thinking", reply: "...Hmph. That's what Rowan keeps saying too. Fine, maybe there's room on the south trellis.", expr: "blush", pts: 25 },
        { label: "I prefer sweet grape juice myself, Corwin", playerExpr: "laughing", reply: "Et tu, farmer?! Hmph... fine, I'll pour you a sweet glass anyway.", expr: "angry", pts: 15 },
      ],
    },
    {
      prompt: "Twenty harvests in Brindlewick Winery, and I still check every barrel hoop myself before turning in.",
      options: [
        { label: "Your patience shows in every bottle", playerExpr: "happy", reply: "A good field and a good cellar both hate being rushed. You've got the right touch.", expr: "happy", pts: 25 },
        { label: "Glad Rowan's lending a hand on the vines!", playerExpr: "neutral", reply: "Good lad, Rowan. Sneaks extra cider to the tasting bar when he thinks I'm blind—heh.", expr: "laughing", pts: 20 },
        { label: "Saturdays out on Winery Ave look peaceful", playerExpr: "blush", reply: "Best day of the week—walking the rows with Delphine while the cellar rests quiet.", expr: "blush", pts: 25 },
      ],
    },
  ],
  manna: [
    {
      prompt: "Corwin insists folks want bone-dry wine, while everyone at my tasting bar begs for sweet grape juice!",
      options: [
        { label: "Sweet Wild Grape Juice wins every heart!", playerExpr: "happy", reply: "Right?! Refreshing, sunny, and even Pippin and Rosie can raise a glass!", expr: "laughing", pts: 25 },
        { label: "He's secretly proud when people love your bar", playerExpr: "blush", reply: "Oh, I know that old bear's bark! Watch him grin whenever the tasting room fills up.", expr: "blush", pts: 25 },
        { label: "Rowan's orchard cider is pretty tempting too", playerExpr: "thinking", reply: "Oh, don't get me started—Rowan and I have been plotting a honey-apple press!", expr: "surprised", pts: 20 },
      ],
    },
    {
      prompt: "I keep fresh spring flowers on the winery counter—makes the stone cellar feel twice as welcoming!",
      options: [
        { label: "Pink cosmos look gorgeous in there!", playerExpr: "happy", reply: "You noticed! Poppy drops off a fresh stem whenever she walks past Winery Ave.", expr: "happy", pts: 25 },
        { label: "Careful Corwin doesn't stack crates over them!", playerExpr: "worried", reply: "He tried once! I moved his favorite oak stool out onto the porch until he apologized!", expr: "laughing", pts: 20 },
        { label: "Any chance you're sharing melon-growing secrets?", playerExpr: "thinking", reply: "Sunny south wall, gentle water—drop by anytime for a tip and a cool pour!", expr: "happy", pts: 20 },
      ],
    },
  ],
  oden: [
    {
      prompt: "Bram claims forged steel outlasts everything. Yet every forge handle in his shop is carved from my oak.",
      options: [
        { label: "Haha! Can't swing a hammer without wood!", playerExpr: "laughing", reply: "...Exactly. Don't tell him I smirked when you said that.", expr: "laughing", pts: 25 },
        { label: "Good oak and good iron make a strong valley", playerExpr: "happy", reply: "Yeah. Just like Timber & Iron Lodge... though Bram snores louder than a bandsaw.", expr: "blush", pts: 25 },
        { label: "Steel still lasts longer in damp mine shafts", playerExpr: "thinking", reply: "Hmph. Pine resin seals oak fine if you treat it right. Measure twice.", expr: "neutral", pts: 15 },
      ],
    },
    {
      prompt: "Carved a small cedar wren on my workbench after chopping timber in Pinewood Forest this morning.",
      options: [
        { label: "Wait—you carve little birds in your spare time?!", playerExpr: "surprised", reply: "...Quiet work clears the head. That one's actually meant for your windowsill. Soon.", expr: "blush", pts: 25 },
        { label: "Can you teach me how to sand smooth joints?", playerExpr: "happy", reply: "Anytime. Steady hands on a chisel feel a lot like steady hands on a hoe.", expr: "happy", pts: 20 },
        { label: "Don't cut too many trees near Sable's clearing!", playerExpr: "worried", reply: "I only take storm-falls and marked pines. Forest gives back when you respect it.", expr: "neutral", pts: 20 },
      ],
    },
  ],
  arthur: [
    {
      prompt: "Listen closely—the antique chime clock in Hawthorne Cottage loses two seconds every time storm pressure drops!",
      options: [
        { label: "Wait, your clock predicts storms too?!", playerExpr: "surprised", reply: "Between my chimes and Silas's knees, Brindlewick never needs a weathervane! Tick-tock!", expr: "laughing", pts: 25 },
        { label: "Forty years of clockmaking—that's incredible", playerExpr: "happy", reply: "Tiny brass gears teach you patience. Just like waiting for turnips to sprout, eh?", expr: "happy", pts: 25 },
        { label: "Is that the clock where you hide spare coins?", playerExpr: "thinking", reply: "Shhh! Evelyn thinks it's just pendulum weights—mind you keep that quiet!", expr: "blush", pts: 20 },
      ],
    },
    {
      prompt: "Evelyn's knitting needles click faster than my fastest pocketwatch—and Rosie keeps stealing the bright yarn!",
      options: [
        { label: "Sounds like the coziest house in town!", playerExpr: "happy", reply: "Not a quiet minute, and I wouldn't trade a single gear of it for gold.", expr: "blush", pts: 25 },
        { label: "Does she still catch you sneaking Berry Tarts?", playerExpr: "laughing", reply: "Every time! Though she always cuts the first slice extra wide for me anyway.", expr: "laughing", pts: 20 },
        { label: "Hope the Town Hall clock gears are behaving!", playerExpr: "neutral", reply: "Oiled 'em last Tuesday—Mayor Johnny's speeches still run longer than the chimes, though!", expr: "happy", pts: 20 },
      ],
    },
  ],
  evelyn: [
    {
      prompt: "I started knitting an extra-long winter scarf for Arthur... and somehow it's already longer than our sofa!",
      options: [
        { label: "Haha! He can wrap it around twice in winter!", playerExpr: "laughing", reply: "True! Or Rosie and Lily can wear both ends at once walking to the library!", expr: "laughing", pts: 25 },
        { label: "Your mittens kept the town kids so warm!", playerExpr: "happy", reply: "Oh, bless you, sweetheart. Knowing small hands stay toasty makes every stitch fly.", expr: "blush", pts: 25 },
        { label: "Make sure you rest your wrists sometimes!", playerExpr: "worried", reply: "Aww, look at you fussing like Dr. Iris! Come warm up by our kettle later, dear.", expr: "happy", pts: 20 },
      ],
    },
    {
      prompt: "Arthur swears he doesn't have a sweet tooth, then half a Berry Tart vanishes whenever I step into the garden!",
      options: [
        { label: "Could it be a tiny clockwork mouse?", playerExpr: "thinking", reply: "Hoho! A mouse with gray whiskers and jam on his collar, maybe!", expr: "laughing", pts: 25 },
        { label: "I'll bring fresh berries so you can bake two!", playerExpr: "happy", reply: "Oh, you're a treasure! Tell Marta I'm stealing half her cinnamon trick next batch.", expr: "blush", pts: 25 },
        { label: "Just don't blame poor Rosie for the crumbs!", playerExpr: "neutral", reply: "Never—Rosie always leaves a tiny polite note if she borrows a honey muffin!", expr: "happy", pts: 20 },
      ],
    },
  ],
  rosie: [
    {
      prompt: "Shhh! Poppy and I gave secret names to all the bumblebees in Rose Plaza—my favorite is Fuzzy-Boots!",
      options: [
        { label: "Fuzzy-Boots! Does he like pink cosmos best?", playerExpr: "happy", reply: "YES!! He sits right in the middle and gets yellow pollen all over his tiny nose!", expr: "happy", pts: 25 },
        { label: "I promise I'll never swat bees on my farm!", playerExpr: "blush", reply: "Yay!! Grandma Evelyn says bees are our tiniest farmhands, and now you're their friend too!", expr: "blush", pts: 25 },
        { label: "What happens if Fuzzy-Boots gets grumpy?", playerExpr: "worried", reply: "Oh, he never stings if you wave politely and step slow around the flowerbeds!", expr: "neutral", pts: 20 },
      ],
    },
    {
      prompt: "Grandpa Arthur taught me how to tell lunchtime just by watching our cottage shadow stretch across Maple Lane!",
      options: [
        { label: "Whoa, you're practically a sundial!", playerExpr: "surprised", reply: "Heehee! Except on cloudy days—then I just smell Marta's bakery across town!", expr: "laughing", pts: 25 },
        { label: "How's your windowsill cup sunflower growing?", playerExpr: "happy", reply: "It sprouted two giant leaves! One day I'm gonna plant a whole golden row like you!", expr: "happy", pts: 25 },
        { label: "Don't forget to grab a scarf before evening!", playerExpr: "worried", reply: "Grandma already knitted me one with extra pom-poms! Wanna see?", expr: "blush", pts: 20 },
      ],
    },
  ],
  willa: [
    {
      prompt: "Marisol brought home spice pods from across the sea, and I traded her three packets of rare forest seeds!",
      options: [
        { label: "Willow Cottage must smell like magic right now!", playerExpr: "happy", reply: "Cinnamon, dried chamomile, and pine needles—it's the coziest chaos in Brindlewick.", expr: "happy", pts: 25 },
        { label: "Think any of those rare seeds like Hollow soil?", playerExpr: "thinking", reply: "I saved a few stubborn potato starts just for you—they thrive wherever you plant kindly.", expr: "blush", pts: 25 },
        { label: "Careful Poppy's bees don't follow the sweet spices!", playerExpr: "laughing", reply: "Haha, too late—three bumblebees already moved onto our front porch!", expr: "laughing", pts: 20 },
      ],
    },
    {
      prompt: "Every Wednesday I haul chamomile bundles into Rose Plaza so Julian and Dr. Iris never run out of tonic.",
      options: [
        { label: "The whole town heals better because of you", playerExpr: "blush", reply: "Oh... I only gather what the forest offers freely. You're making my cheeks warm.", expr: "blush", pts: 25 },
        { label: "Ever notice how quiet the creek gets at dusk?", playerExpr: "sad", reply: "Yes... when the valley feels heavy, listening to water over moss puts everything back in place.", expr: "happy", pts: 25 },
        { label: "Did you finally press that flower in your book?", playerExpr: "surprised", reply: "Eep—I forgot it in my coat pocket again! Wait till next week, I promise!", expr: "worried", pts: 20 },
      ],
    },
  ],
  marisol: [
    {
      prompt: "Unpacked my sea trunk at Willow Cottage—I've got rare melon seeds from three ports away and spiced sea salt!",
      options: [
        { label: "Save me a pouch of those port-side seeds!", playerExpr: "surprised", reply: "Already tucked three aside with your name on 'em—they love warm summer sun!", expr: "happy", pts: 25 },
        { label: "Wait—did Willa try to barter herbs for your maps?", playerExpr: "laughing", reply: "Haha, she traded me chamomile pillows so I sleep like a stone on land! Smart trade.", expr: "laughing", pts: 25 },
        { label: "Are you sailing back out again soon...?", playerExpr: "sad", reply: "Hey, don't look like that! Truth is, I'm trimming my routes shorter just to stay near Brindlewick.", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "Trading at Breezy Harbor weekends beats hauling heavy trunks up mountain passes any day of the week!",
      options: [
        { label: "Plus Captain Finn always tells wild pier stories!", playerExpr: "laughing", reply: "Haha, half his sea-monster tales actually happened—just with way smaller crabs!", expr: "laughing", pts: 20 },
        { label: "We're lucky your ship keeps choosing this cove", playerExpr: "blush", reply: "I've seen twenty harbors, sweetheart—none of 'em ever felt like home till here.", expr: "blush", pts: 25 },
        { label: "Watch out for Sammy tying knots on your crates!", playerExpr: "worried", reply: "Oh, I let him! Kids practicing bowlines today become tomorrow's finest skippers.", expr: "happy", pts: 20 },
      ],
    },
  ],
  sable: [
    {
      prompt: "My charts predict a silver meteor shower above Pinewood Forest tonight—right around midnight.",
      options: [
        { label: "I'll stay up and watch from my farmhouse porch!", playerExpr: "happy", reply: "Good. Sometimes I spot your little lantern glowing down in the valley through my lens.", expr: "blush", pts: 25 },
        { label: "Wait—does Nana Agnes let you stay on the roof?!", playerExpr: "surprised", reply: "Only if I wear two shawls and eat a bowl of turnip soup before ten!", expr: "laughing", pts: 20 },
        { label: "Will it bring frost to my crops?", playerExpr: "worried", reply: "No frost—only clear cold starlight. The Hollow is safe tonight.", expr: "neutral", pts: 20 },
      ],
    },
    {
      prompt: "Most villagers look down at cobblestones or crops. When was the last time you traced a constellation?",
      options: [
        { label: "Teach me which stars belong to Brindlewick!", playerExpr: "thinking", reply: "Come to Starlight Cottage after dark. There's a quiet twin star still waiting for a name.", expr: "blush", pts: 25 },
        { label: "I'm usually too wiped out after mining...", playerExpr: "sad", reply: "I know the fields take your strength. Just glance up once before your door latches.", expr: "worried", pts: 20 },
        { label: "Grandpa Silas says his knees out-predict the sky!", playerExpr: "laughing", reply: "Hmph. Silas's knees only predict rain—stars whisper the rest of the season.", expr: "angry", pts: 15 },
      ],
    },
  ],
  agnes: [
    {
      prompt: "Look at this prize frost-fern from my greenhouse—cold nights only made its fronds curl greener!",
      options: [
        { label: "Whoa, it looks like emerald lace!", playerExpr: "surprised", reply: "Isn't nature clever? Just like winter kale and radishes—patience toughens the sweetest roots.", expr: "happy", pts: 25 },
        { label: "Do you and Willa swap forest cuttings?", playerExpr: "thinking", reply: "Every week by the creek! She knows healing leaves; I know stubborn highland roots.", expr: "happy", pts: 20 },
        { label: "My turnips would shiver in that frost!", playerExpr: "laughing", reply: "Hoho, each seed has its proper season, child. Don't rush the calendar!", expr: "laughing", pts: 20 },
      ],
    },
    {
      prompt: "Sable stays out past moonset sketching meteors—half my job is making sure that girl eats proper supper!",
      options: [
        { label: "She's lucky to have you watching over her", playerExpr: "blush", reply: "And I'm lucky she's started smiling more since a certain young farmer moved into the Hollow.", expr: "blush", pts: 25 },
        { label: "I'll drop off warm baked potatoes for you both!", playerExpr: "happy", reply: "Bless your thoughtful heart! A warm potato beats starlight when the mountain wind bites.", expr: "happy", pts: 25 },
        { label: "Tell her to wrap up warm on the roof!", playerExpr: "worried", reply: "Oh, I threaten to lock the observatory ladder if she skips her wool shawl!", expr: "worried", pts: 20 },
      ],
    },
  ],
  finn: [
    {
      prompt: "Har! Swear on my cap—a forty-foot sea serpent winked at me off West Pier before dawn!",
      options: [
        { label: "A forty-foot serpent?! Or a mossy driftwood log?!", playerExpr: "laughing", reply: "Now listen here, landlubber—that log had WHISKERS! ...Might've been two otters, har!", expr: "laughing", pts: 25 },
        { label: "Whoa! Is it safe to cast a line off the pier?!", playerExpr: "surprised", reply: "Safe as soup, mate! Just keep your bait shiny and your knees steady!", expr: "happy", pts: 20 },
        { label: "Quit scaring Sammy with tall sea tales!", playerExpr: "angry", reply: "Aw, the boy eats 'em up! Best crewman on the coast, that nephew o' mine.", expr: "blush", pts: 15 },
      ],
    },
    {
      prompt: "Truth is, I only wander up to Rosewood Inn evenings for Hana's chowder—don't tell Kenji I praised him!",
      options: [
        { label: "And to fight Bram for the last Berry Tart!", playerExpr: "laughing", reply: "Har!! That blacksmith swings a fork faster than his hammer! Never let him win!", expr: "angry", pts: 20 },
        { label: "Want me to drop off fresh sea bream sometime?", playerExpr: "happy", reply: "Now you're talkin'! You've got real sea legs for a farmer, you know that?", expr: "blush", pts: 25 },
        { label: "Ever miss sailing out past the lighthouse?", playerExpr: "sad", reply: "...Some nights when the foghorn blows. Then I look back at Brindlewick's lights and stay put.", expr: "sad", pts: 25 },
      ],
    },
  ],
  sammy: [
    {
      prompt: "Look! I tied a double bowline, a clove hitch, and a square knot on every piling down the harbor!",
      options: [
        { label: "Whoa! Show me how to tie a bowline!", playerExpr: "surprised", reply: "The rabbit comes out of the hole, 'round the tree, and back down! Easy-peasy!", expr: "happy", pts: 25 },
        { label: "Just don't accidentally tie Uncle Finn's boots!", playerExpr: "laughing", reply: "Heehee... I only did that ONCE, and he hopped half the boardwalk!", expr: "laughing", pts: 25 },
        { label: "Make sure you don't block Marisol's mooring ropes", playerExpr: "neutral", reply: "Aye-aye! Marisol checks my knots every Friday and gives me peppermints when they hold!", expr: "blush", pts: 20 },
      ],
    },
    {
      prompt: "When fog rolls over Breezy Harbor, Garrick whispers ghost-ship stories while we watch the buoys!",
      options: [
        { label: "Aren't you scared out there in the mist?!", playerExpr: "worried", reply: "N-no way!! Okay, maybe a tiny bit—until Kai yells that dinner's ready on the grill!", expr: "worried", pts: 20 },
        { label: "One day you'll captain your own schooner!", playerExpr: "happy", reply: "For real?! And I'll paint your farm's turnip crest right on the mainsail!", expr: "happy", pts: 25 },
        { label: "Wait—did Leo say his carp beats your trout?", playerExpr: "thinking", reply: "WHAT?! Tell Leo my silver lure could haul up TWO Golden Carps before lunch!", expr: "angry", pts: 20 },
      ],
    },
  ],
  garrick: [
    {
      prompt: "Down past the deepest floor of the Old Mine, when your lantern dims, you still hear phantom pickaxes ringing...",
      options: [
        { label: "G-ghost miners?! Wait, are you messing with me?!", playerExpr: "surprised", reply: "Heh... could be haunted echoes, or just water dripping through silver veins. Keeps you sharp!", expr: "laughing", pts: 25 },
        { label: "Sounds lonely down there in the dark...", playerExpr: "sad", reply: "Aye, forty years underground makes a man appreciate warm sunlight and harbor breeze now.", expr: "sad", pts: 25 },
        { label: "I'm not scared—just give me rich ore!", playerExpr: "happy", reply: "Ha! Miner's grit in farmer's boots. Just upgrade your hammer with Bram first, kid.", expr: "happy", pts: 20 },
      ],
    },
    {
      prompt: "Found a silver vein thick as my forearm once... blew every coin on a sleek little sailboat I never learned to sail.",
      options: [
        { label: "Haha! Maybe Kai or Finn can teach you!", playerExpr: "laughing", reply: "Too stiff in the knees now! Better to watch Sammy climb the rigging from shore.", expr: "laughing", pts: 20 },
        { label: "At least you still love the sea air!", playerExpr: "happy", reply: "Nothing cleaner after a lifetime of coal dust. Drop by my cabin anytime, friend.", expr: "blush", pts: 25 },
        { label: "What's the hardest rock in the Old Mine?", playerExpr: "thinking", reply: "Deep amethyst quartz—hits back like iron if your swing's tired. Watch your stamina!", expr: "worried", pts: 20 },
      ],
    },
  ],
  poppy: [
    {
      prompt: "I named every queen bee in Pinewood Forest after pastries—Queen Honey-Bun just hatched a brand new hive!",
      options: [
        { label: "Queen Honey-Bun?! That's adorable!!", playerExpr: "laughing", reply: "Right?! Rosie helped name the drones 'Crumb' and 'Sprinkle'! Even bees deserve cute names!", expr: "laughing", pts: 25 },
        { label: "Do they love visiting my farm flowers?", playerExpr: "blush", reply: "Ooh, YES! Every time you plant pink cosmos, my bees fly straight toward Wickstead Hollow!", expr: "blush", pts: 25 },
        { label: "Wait—don't get stung checking the hives!", playerExpr: "worried", reply: "Aww, you worry about me? Don't fret—just move slowly and hum a little tune!", expr: "happy", pts: 20 },
      ],
    },
    {
      prompt: "Every Friday morning I trade jars of wildflower honey at Hearthstone Bakery for Marta's warm honey muffins!",
      options: [
        { label: "Best trade deal in all of Brindlewick!", playerExpr: "happy", reply: "Hands down! Though sometimes I sneak an extra muffin for Leo on my walk back.", expr: "happy", pts: 25 },
        { label: "Which blooms make the sweetest honey?", playerExpr: "thinking", reply: "Pink Spring Cosmos and strawberry blossoms! Hint, hint, favorite farmer!", expr: "blush", pts: 25 },
        { label: "Try not to spill sticky honey on your apron!", playerExpr: "neutral", reply: "Too late—half my pockets smell like clover sugar permanently!", expr: "surprised", pts: 15 },
      ],
    },
  ],
  freya: [
    {
      prompt: "I'm debuting a brand-new tavern ballad at Rosewood Inn tonight—what's Brindlewick's boldest hero tale?",
      options: [
        { label: "The farmer who woke Wickstead Hollow!", playerExpr: "blush", reply: "Heh... funny, I already wrote three verses about mud-stained boots and golden fields.", expr: "blush", pts: 25 },
        { label: "Captain Finn battling a giant harbor crab!", playerExpr: "laughing", reply: "Haha! Give me two rhymes for 'pincher' and Hana will pour free cider all night!", expr: "laughing", pts: 25 },
        { label: "Sable's lonely vigils beneath the stars", playerExpr: "sad", reply: "Ooh, haunting and sweet... Wait till the hearth dies low before I play that chord.", expr: "thinking", pts: 20 },
      ],
    },
    {
      prompt: "People ask why a wandering bard hasn't packed her boots for the next valley port yet.",
      options: [
        { label: "Maybe Brindlewick finally felt like home?", playerExpr: "blush", reply: "...Careful, farmer. Keep looking at me like that and I might hang my lute up for good.", expr: "blush", pts: 25 },
        { label: "Because Kenji's stew beats trail rations!", playerExpr: "happy", reply: "Haha, valid point! Try beating warm bread and cozy hearth songs on a rainy trail!", expr: "happy", pts: 20 },
        { label: "Wait—you're thinking of leaving soon?!", playerExpr: "worried", reply: "Whoa, slow down! Not anytime soon—not while you're still giving me reasons to stay.", expr: "surprised", pts: 25 },
      ],
    },
  ],
  rowan: [
    {
      prompt: "Corwin finally let me prune the east orchard row myself! Think I overdid it, or do crisp apples win out?",
      options: [
        { label: "Sharp autumn apples—best cider in the valley!", playerExpr: "happy", reply: "YES! Wait till harvest—I'll press you the very first pitcher straight off the tree!", expr: "happy", pts: 25 },
        { label: "Wait—did you accidentally clip Delphine's sweet vines?!", playerExpr: "surprised", reply: "Ack, NO! ...Okay, maybe one tiny runner, and I'm praying she doesn't count buds!", expr: "worried", pts: 20 },
        { label: "Honestly, I'd love an apple tree on my farm!", playerExpr: "blush", reply: "For real?! Say the word and I'll bring my pruning shears over to your meadow anytime!", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "Between us, Clara lets me borrow old grafting journals whenever rain keeps me out of Suncrest Vineyard.",
      options: [
        { label: "Just don't forget to return 'em on time!", playerExpr: "laughing", reply: "Haha, busted!! Wait—did Clara tell you I still have Volume Three in my satchel?!", expr: "surprised", pts: 20 },
        { label: "Love seeing how much pride you take in orchards", playerExpr: "happy", reply: "Means a lot coming from you. Watching your farm bloom made me step up my game too!", expr: "blush", pts: 25 },
        { label: "Sounds a little dry compared to tasting wine...", playerExpr: "neutral", reply: "Hey, good grafting is practically magic—two branches becoming stronger together!", expr: "thinking", pts: 15 },
      ],
    },
  ],
  kai: [
    {
      prompt: "Sammy swears Kenji's tavern stew beats my harbor boardwalk crab-grill. Back me up here, farmer!",
      options: [
        { label: "Nothing beats fresh char-grilled sea bream!", playerExpr: "happy", reply: "BOOM! Next crisp catch off the boardwalk grate has your name carved on the plate!", expr: "happy", pts: 25 },
        { label: "Wait—Kenji DOES make killer winter chowder...", playerExpr: "thinking", reply: "Et tu, Wickstead Hollow?! Fine—tomorrow I'm adding herb-butter corn to win you over!", expr: "angry", pts: 15 },
        { label: "Host a cook-off and let the whole plaza judge!", playerExpr: "laughing", reply: "Hah, now you're talking! Just promise you'll stay by my grill cheering!", expr: "blush", pts: 25 },
      ],
    },
    {
      prompt: "I walk all the way up to Rose Plaza at three most afternoons—ostensibly for fresh berries.",
      options: [
        { label: "Just berries? Sure, boatwright!", playerExpr: "laughing", reply: "Okay, okay—busted! Truth is I'm always hoping I'll bump into you before evening!", expr: "blush", pts: 25 },
        { label: "Careful—Poppy guards those berry bushes closely!", playerExpr: "worried", reply: "Haha, I always pay in grilled trout or spare dock planks! Never cross the town florist.", expr: "laughing", pts: 20 },
        { label: "Did the harbor skiffs give you trouble today?", playerExpr: "neutral", reply: "Nah, smooth sailing—though mending hulls feels way better knowing who's waiting up the road.", expr: "happy", pts: 20 },
      ],
    },
  ],
};

function getChatTopics(c) {
  if (CUSTOM_CHAT_TOPICS[c.id]) return CUSTOM_CHAT_TOPICS[c.id];
  const loveName = c.loves?.[0] ? c.loves[0].replace(/-/g, " ") : "fresh produce";
  if (c.ageGroup === "child") {
    return [
      {
        prompt: `Hey! Guess what I found near ${c.household || "town"} today?!`,
        options: [
          { label: "A shiny beetle or cool rock?", playerExpr: "surprised", reply: "Close!! It was a super lucky clover! Wanna see?", expr: "happy", pts: 20 },
          { label: "Something yummy to eat?", playerExpr: "happy", reply: `Ooh, if it's ${loveName}, I'd share half with you!`, expr: "happy", pts: 20 },
        ],
      },
      {
        prompt: "When I grow up, do you think farming is hard work?",
        options: [
          { label: "It's hard, but super rewarding!", playerExpr: "happy", reply: "Whoa, you make it sound like a real adventure!", expr: "happy", pts: 20 },
          { label: "Come visit my animals anytime!", playerExpr: "happy", reply: "Yay!! I'll bring snacks for the cows and hens!", expr: "happy", pts: 20 },
        ],
      },
    ];
  }
  if (c.ageGroup === "elder") {
    return [
      {
        prompt: "Pull up a moment, dear. How are the fields treating you this week?",
        options: [
          { label: "Growing strong every day!", playerExpr: "happy", reply: "That warms my old bones to hear. Keep tending the soil gently.", expr: "happy", pts: 20 },
          { label: "A bit tiring, honestly!", playerExpr: "worried", reply: "Remember the Pinewood Hot Spring and get plenty of rest—no need to rush!", expr: "happy", pts: 20 },
        ],
      },
      {
        prompt: "Brindlewick has changed so gracefully over the years. What do you like most about town?",
        options: [
          { label: "The kind neighbors here", playerExpr: "happy", reply: "Bless you. Folks like you are the heart of this valley.", expr: "happy", pts: 20 },
          { label: "The peaceful shops & plaza", playerExpr: "neutral", reply: "Quiet mornings by the fountain never lose their charm.", expr: "happy", pts: 15 },
        ],
      },
    ];
  }
  return [
    {
      prompt: `Always nice catching you out and about! What keeps you busiest today?`,
      options: [
        { label: "Watering crops & tending animals", playerExpr: "happy", reply: "Respect! Fresh farm goods keep all of Brindlewick smiling.", expr: "happy", pts: 20 },
        { label: "Exploring the Forest & Harbor", playerExpr: "happy", reply: "Smart to take in the valley breeze—look out for wildflowers and fish!", expr: c.romanceable ? "blush" : "happy", pts: 20 },
        { label: "Chatting with folks in town", playerExpr: "happy", reply: "Haha, I'm always glad when your route brings you my way!", expr: c.romanceable ? "blush" : "happy", pts: 25 },
      ],
    },
    {
      prompt: `Have you discovered anyone's favorite treats around town yet?`,
      options: [
        { label: "I love surprising friends with gifts!", playerExpr: "happy", reply: "That's the spirit! Every little kindness comes right back around here.", expr: "happy", pts: 20 },
        { label: "I'm still learning everyone's favorites", playerExpr: "thinking", reply: `Hint for me: I never say no to ${loveName}!`, expr: c.romanceable ? "blush" : "happy", pts: 20 },
      ],
    },
  ];
}

function scheduleSlot(c, weekday, hour) {
  return c.schedule.find((s) => (!s.days || s.days.includes(weekday)) && hour >= s.from && hour < s.to) || null;
}

function heartsOf(pts) {
  return Math.min(MAX_HEARTS, Math.floor(pts / PTS_PER_HEART));
}
const bondsOf = heartsOf;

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
  module.exports = {
    CHARACTERS, HEART_TIERS, BOND_TIERS, scheduleSlot, heartsOf, bondsOf, heartTierOf, bondTierOf,
    giftReaction, giftPoints, getChatTopics, TALK_PTS, PTS_PER_HEART,
  };
}
