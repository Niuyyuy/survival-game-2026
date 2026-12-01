// Emberwild — tuning numbers for one survival game. Every value here is a
// design choice for this game alone: how long a day lasts, how fast hunger
// drains, what each craft costs. Nothing is copied from another game.
export const WORLD = {
  width: 2400,
  height: 1800,
  // One full day (dawn to dawn) in seconds of play.
  dayLength: 150,
  // Time-of-day fractions: 0 = dawn, 0.5 = noon, 0.62 = dusk, 0.95 = night end.
  nightStart: 0.62,
  nightEnd: 0.97,
};

export const PLAYER = {
  radius: 16,
  speed: 178,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger lost per second; faster at night (cold burns calories).
  hungerDrainDay: 0.45,
  hungerDrainNight: 0.8,
  // Health lost per second while starving.
  starveDamage: 2.5,
  // Reach for gathering, chopping and fighting, in world units.
  reach: 78,
  attackRange: 96,
  attackDamage: 26,
  attackCooldown: 0.45,
  // Health regained per second while fed and warm.
  regenRate: 1.6,
};

export const GATHER = {
  // Seconds of work to fell one tree / crack one rock.
  chopSeconds: 0.9,
  mineSeconds: 1.3,
  woodPerTree: 3,
  stonePerRock: 2,
  berriesPerBush: 2,
  // A raw berry is a snack; cooking two into a stew is the real meal.
  berryFood: 16,
  stewFood: 46,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  shelter: { wood: 8, stone: 2, label: 'Shelter', key: '2' },
  torch: { wood: 2, stone: 0, label: 'Torch', key: '3' },
  stew: { berry: 2, wood: 0, stone: 0, label: 'Berry stew', key: '4' },
  // Light radius of a lit campfire; wolves slow down inside it.
  fireLight: 210,
  fireWarm: 130,
  // Wolves inside a fire's light move this much slower.
  wolfSlowInLight: 0.45,
};

export const WOLF = {
  radius: 15,
  speed: 128,
  maxHealth: 50,
  biteDamage: 9,
  biteCooldown: 1.1,
  // How many wolves arrive each night, plus one per day survived.
  perNight: 3,
  // Wolves give up and lope off once dawn breaks.
  fleeAtDawn: true,
};

export const SCORE = {
  perDay: 100,
  perGather: 2,
  perBuild: 15,
  perWolf: 20,
};

// Fixed step for the simulation, in seconds.
export const STEP = 1 / 60;
