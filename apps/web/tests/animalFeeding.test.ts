import assert from "node:assert/strict";
import test from "node:test";
import {
  FEEDER_MAX_STOCK,
  HUNGER_DAYS_DEATH,
  advanceAnimalDayRollover,
  daysUntilDeath,
  defaultFeederStocks,
  depositFodderIntoFeeder,
  getAnimalHungerStage,
  indoorHabitatForAnimal,
  normalizeFarmAnimal,
  normalizeFeederStocks,
  penForInteriorZone,
  summarizeLivestockHunger,
  type FeedableAnimalLike,
} from "../src/engine/animalFeeding.js";

function makeAnimal(
  id: string,
  kind: FeedableAnimalLike["kind"],
  overrides: Partial<FeedableAnimalLike> = {}
): FeedableAnimalLike {
  return {
    id,
    name: id[0]!.toUpperCase() + id.slice(1),
    kind,
    petted: false,
    brushed: false,
    produceReady: false,
    affection: 2,
    fedToday: false,
    daysUnfed: 1,
    ...overrides,
  };
}

test("hunger stage thresholds progress cleanly from fed to hungry, sick, starving, and dead", () => {
  assert.equal(getAnimalHungerStage({ fedToday: true, daysUnfed: 0 }), "fed");
  assert.equal(getAnimalHungerStage({ fedToday: false, daysUnfed: 1 }), "hungry");
  assert.equal(getAnimalHungerStage({ fedToday: false, daysUnfed: 2 }), "hungry");
  assert.equal(getAnimalHungerStage({ fedToday: false, daysUnfed: 3 }), "sick");
  assert.equal(getAnimalHungerStage({ fedToday: false, daysUnfed: 4 }), "starving");
  assert.equal(getAnimalHungerStage({ fedToday: false, daysUnfed: 5 }), "dead");

  assert.equal(daysUntilDeath({ fedToday: true, daysUnfed: 0 }), HUNGER_DAYS_DEATH);
  assert.equal(daysUntilDeath({ fedToday: false, daysUnfed: 1 }), 4);
  assert.equal(daysUntilDeath({ fedToday: false, daysUnfed: 4 }), 1);
  assert.equal(daysUntilDeath({ fedToday: false, daysUnfed: 5 }), 0);
});

test("depositFodderIntoFeeder feeds most urgent hungry animal first inside barn, then stocks trough up to cap", () => {
  const feeders = defaultFeederStocks();
  const animals = [
    makeAnimal("daisy", "cow", { fedToday: false, daysUnfed: 1 }),
    makeAnimal("maple", "cow", { fedToday: false, daysUnfed: 4 }),
    makeAnimal("pip", "chicken", { fedToday: false, daysUnfed: 2 }),
    makeAnimal("truffles", "pig", { fedToday: false, daysUnfed: 3 }),
  ];

  // Empty stash refuses deposit
  const emptyRes = depositFodderIntoFeeder("barn", feeders, animals, 0);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.reason, "no_fodder");

  // First deposit feeds Maple (daysUnfed: 4) before Daisy (daysUnfed: 1)
  const r1 = depositFodderIntoFeeder("barn", feeders, animals, 5);
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.fedAnimal?.id, "maple");
    assert.equal(r1.remainingHungryInPen, 1);
  }
  assert.equal(animals[1]!.fedToday, true);
  assert.equal(animals[1]!.daysUnfed, 0);

  // Second deposit feeds Daisy
  const r2 = depositFodderIntoFeeder("barn", feeders, animals, 4);
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.fedAnimal?.id, "daisy");
    assert.equal(r2.remainingHungryInPen, 0);
  }

  // Third deposit stocks barn feeder reserve for tomorrow (coop chicken & pig remain untouched)
  const r3 = depositFodderIntoFeeder("barn", feeders, animals, 3);
  assert.equal(r3.ok, true);
  if (r3.ok) {
    assert.equal(r3.fedAnimal, null);
    assert.equal(r3.feederStock, 1);
  }
  assert.equal(animals[2]!.fedToday, false);
  assert.equal(animals[3]!.fedToday, false);

  // Full feeder refuses excess stock
  feeders.barn = FEEDER_MAX_STOCK;
  const fullRes = depositFodderIntoFeeder("barn", feeders, animals, 3);
  assert.equal(fullRes.ok, false);
  if (!fullRes.ok) assert.equal(fullRes.reason, "feeder_full");
});

test("advanceAnimalDayRollover feeds from stocked troughs, produces next-day goods, and starves unfed animals after 5 days", () => {
  const feeders = { barn: 1, coop: 0, pigpen: 0, ranch: 0 };
  const animals = [
    makeAnimal("daisy", "cow", { fedToday: true, daysUnfed: 0 }),
    makeAnimal("truffles", "pig", { fedToday: false, daysUnfed: 4 }),
    makeAnimal("chestnut", "horse", { fedToday: false, daysUnfed: 4 }),
  ];

  const out = advanceAnimalDayRollover(animals, feeders, 1);
  assert.equal(out.effectiveDays, 1);
  assert.equal(out.graceApplied, false);

  // Both Truffles and Chestnut hit daysUnfed = 5 and pass away
  assert.deepEqual(
    out.diedAnimals.map((a) => a.id).sort(),
    ["chestnut", "truffles"]
  );
  // Daisy survives, gets produceReady from yesterday's meal, and eats 1 stocked barn fodder for today
  assert.equal(out.survivors.length, 1);
  assert.equal(out.survivors[0]!.id, "daisy");
  assert.equal(out.survivors[0]!.produceReady, true);
  assert.equal(out.survivors[0]!.fedToday, true);
  assert.equal(out.survivors[0]!.daysUnfed, 0);
  assert.equal(out.feeders.barn, 0);
});

test("advanceAnimalDayRollover applies 1-day offline grace for multi-day absences", () => {
  const feeders = defaultFeederStocks();
  const animals = [makeAnimal("daisy", "cow", { fedToday: false, daysUnfed: 3 })];

  // Raw gap = 2 days -> grace reduces to 1 effective elapsed day -> daysUnfed = 4 (starving, not dead)
  const out = advanceAnimalDayRollover(animals, feeders, 2);
  assert.equal(out.graceApplied, true);
  assert.equal(out.effectiveDays, 1);
  assert.equal(out.diedAnimals.length, 0);
  assert.equal(out.survivors[0]!.daysUnfed, 4);
  assert.equal(getAnimalHungerStage(out.survivors[0]!), "starving");
});

test("indoor habitats, interior zone mapping, and feeder migration assign all 4 livestock species indoors", () => {
  assert.equal(indoorHabitatForAnimal("cow", 0).zone, "int_barn");
  assert.equal(indoorHabitatForAnimal("chicken", 0).zone, "int_coop");
  assert.equal(indoorHabitatForAnimal("pig", 0).zone, "int_pigpen");
  assert.equal(indoorHabitatForAnimal("horse", 0).zone, "int_stable");

  assert.equal(penForInteriorZone("int_barn"), "barn");
  assert.equal(penForInteriorZone("int_coop"), "coop");
  assert.equal(penForInteriorZone("int_pigpen"), "pigpen");
  assert.equal(penForInteriorZone("int_stable"), "ranch");

  const migrated = normalizeFeederStocks({ pasture: 3, pigpen: 2, ranch: 1 });
  assert.deepEqual(migrated, { barn: 3, coop: 0, pigpen: 2, ranch: 1 });

  const legacyCow = normalizeFarmAnimal(makeAnimal("daisy", "cow", { fedToday: undefined, daysUnfed: undefined }));
  assert.equal(legacyCow.fedToday, false);
  assert.equal(legacyCow.daysUnfed, 1);

  const summary = summarizeLivestockHunger([
    legacyCow,
    makeAnimal("pip", "chicken", { fedToday: false, daysUnfed: 1 }),
    makeAnimal("truffles", "pig", { fedToday: false, daysUnfed: 3 }),
    makeAnimal("chestnut", "horse", { fedToday: false, daysUnfed: 4 }),
  ]);

  assert.equal(summary.total, 4);
  assert.equal(summary.fedCount, 0);
  assert.equal(summary.hungryCount, 4);
  assert.equal(summary.sickCount, 1);
  assert.equal(summary.starvingCount, 1);
  assert.equal(summary.worstStage, "starving");
  assert.deepEqual(summary.hungryByPen, { barn: 1, coop: 1, pigpen: 1, ranch: 1 });
});
