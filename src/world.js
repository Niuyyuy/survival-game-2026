// Emberwild's world: everything that is true about the game at one moment,
// and the rules that move it forward one fixed step at a time.
//
// The world holds the player, the things they can gather (trees, rocks,
// berry bushes), the things they can build (campfires, shelters, torches),
// the wolves that come at night, and the clock. The update function takes
// the player's intent for this step — where to walk, what to work on — and
// returns the events that happened, so the renderer and the sound player can
// react without knowing the rules.
import { WORLD, PLAYER, GATHER, CRAFT, WOLF, SCORE, STEP } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FIRE = 'fire';
export const KIND_SHELTER = 'shelter';
export const KIND_WOLF = 'wolf';

export const EVENT_GATHER = 'gather';
export const EVENT_CRAFT = 'craft';
export const EVENT_BITE = 'bite';
export const EVENT_WOLF_DOWN = 'wolf-down';
export const EVENT_EAT = 'eat';
export const EVENT_DAY = 'day';
export const EVENT_OVER = 'over';

/** A fresh world from a seeded generator. */
export function createWorld(random) {
  const trees = [];
  const rocks = [];
  const bushes = [];
  const placed = [];
  // Scatter the gatherables, keeping the pond and the spawn clearing free.
  const pond = { x: WORLD.width * 0.72, y: WORLD.height * 0.3, rx: 260, ry: 150 };
  const clearOf = (x, y, margin) => {
    if (Math.hypot(x - pond.x, y - pond.y) < 330 + margin) return false;
    if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 170 + margin) return false;
    for (const p of placed) if (Math.hypot(x - p.x, y - p.y) < 90) return false;
    return true;
  };
  const scatter = (count, maker) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 40) {
      guard += 1;
      const x = random.range(90, WORLD.width - 90);
      const y = random.range(90, WORLD.height - 90);
      if (!clearOf(x, y, 0)) continue;
      const item = maker(x, y);
      placed.push(item);
      out.push(item);
    }
    return out;
  };
  scatter(42, (x, y) => trees.push({ kind: KIND_TREE, x, y, r: 22, hp: 3, sway: random.range(0, Math.PI * 2) }));
  scatter(18, (x, y) => rocks.push({ kind: KIND_ROCK, x, y, r: 20, hp: 3 }));
  scatter(14, (x, y) => bushes.push({ kind: KIND_BUSH, x, y, r: 18, hp: 1, berries: 3 }));
  return {
    random,
    pond,
    trees,
    rocks,
    bushes,
    fires: [],
    shelters: [],
    wolves: [],
    torches: 0,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      vx: 0,
      vy: 0,
      facing: 1,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      wood: 0,
      stone: 0,
      berry: 0,
      stew: 0,
      workTarget: null,
      workProgress: 0,
      attackTimer: 0,
      hurtTimer: 0,
      starving: false,
      torchLit: false,
    },
    // Time of day, 0 = dawn, 1 = next dawn.
    time: 0.08,
    day: 1,
    nightSpawned: 0,
    score: 0,
    gathered: 0,
    built: 0,
    wolvesDown: 0,
    over: false,
    overReason: '',
    // Toasts the HUD shows for a few seconds.
    toasts: [],
  };
}

/** True while the sun is down. */
export function isNight(world) {
  return world.time >= WORLD.nightStart && world.time < WORLD.nightEnd;
}

/** 0 = noon brightness, 1 = deep night. */
export function darkness(world) {
  const t = world.time;
  if (t < 0.5) return 0.08;
  if (t < WORLD.nightStart) return 0.08 + ((t - 0.5) / (WORLD.nightStart - 0.5)) * 0.5;
  if (t < WORLD.nightEnd) return 0.92;
  return 0.92 - ((t - WORLD.nightEnd) / (1 - WORLD.nightEnd)) * 0.84;
}

function toast(world, text) {
  world.toasts.push({ text, left: 3.2 });
  if (world.toasts.length > 3) world.toasts.shift();
}

function nearestGatherable(world) {
  const p = world.player;
  let best = null;
  let bestD = PLAYER.reach + 40;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const item of list) {
      const d = Math.hypot(item.x - p.x, item.y - p.y) - item.r;
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
  }
  return best;
}

function nearestWolf(world) {
  const p = world.player;
  let best = null;
  let bestD = PLAYER.attackRange;
  for (const wolf of world.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}

function nearFire(world) {
  const p = world.player;
  for (const fire of world.fires) {
    if (Math.hypot(fire.x - p.x, fire.y - p.y) < CRAFT.fireWarm) return true;
  }
  return false;
}

function tryCraft(world, key) {
  const p = world.player;
  // Only the four craft recipes have keys; the light and warmth numbers in
  // CRAFT are not recipes and never match.
  const recipe = Object.values(CRAFT).find((r) => r && typeof r === 'object' && r.key === key);
  if (!recipe) return null;
  // Stew is cooked, not placed: it goes straight into the pack.
  if (recipe.label === 'Berry stew') {
    if (p.berry < 2) {
      toast(world, 'Need 2 berries for stew');
      return null;
    }
    p.berry -= 2;
    p.stew += 1;
    world.built += 1;
    world.score += SCORE.perBuild;
    return { type: EVENT_CRAFT, label: 'Berry stew' };
  }
  if (recipe.label === 'Torch') {
    if (p.wood < recipe.wood) {
      toast(world, 'Need 2 wood for a torch');
      return null;
    }
    p.wood -= recipe.wood;
    p.torchLit = true;
    world.torches += 1;
    world.built += 1;
    world.score += SCORE.perBuild;
    return { type: EVENT_CRAFT, label: 'Torch' };
  }
  if (p.wood < recipe.wood || p.stone < recipe.stone) {
    toast(world, `Need ${recipe.wood} wood + ${recipe.stone} stone`);
    return null;
  }
  p.wood -= recipe.wood;
  p.stone -= recipe.stone;
  const spot = { x: p.x + p.facing * 52, y: p.y + 26 };
  if (recipe.label === 'Campfire') world.fires.push({ kind: KIND_FIRE, x: spot.x, y: spot.y, r: 24, lit: true });
  else world.shelters.push({ kind: KIND_SHELTER, x: spot.x, y: spot.y, r: 34 });
  world.built += 1;
  world.score += SCORE.perBuild;
  return { type: EVENT_CRAFT, label: recipe.label };
}

function spawnWolves(world) {
  const count = WOLF.perNight + Math.max(0, world.day - 1);
  for (let i = 0; i < count; i += 1) {
    const angle = world.random.range(0, Math.PI * 2);
    const dist = world.random.range(520, 700);
    const x = Math.max(60, Math.min(WORLD.width - 60, world.player.x + Math.cos(angle) * dist));
    const y = Math.max(60, Math.min(WORLD.height - 60, world.player.y + Math.sin(angle) * dist));
    world.wolves.push({ kind: KIND_WOLF, x, y, r: WOLF.radius, hp: WOLF.maxHealth, biteTimer: 0, fleeing: false });
  }
  world.nightSpawned = count;
  toast(world, `${count} wolves are coming…`);
}

/**
 * Advance the world one fixed step.
 * `input` is { mx, my (move -1..1), work (bool), attack (bool), craft (key or null), eat (bool) }.
 * Returns the events that happened this step.
 */
export function updateWorld(world, input) {
  const events = [];
  if (world.over) return events;
  const p = world.player;

  // --- clock ---
  const before = world.time;
  world.time += STEP / WORLD.dayLength;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    world.nightSpawned = 0;
    world.score += SCORE.perDay;
    events.push({ type: EVENT_DAY, day: world.day });
    toast(world, `Day ${world.day} — you survived the night`);
  }
  if (before < WORLD.nightStart && world.time >= WORLD.nightStart && world.nightSpawned === 0) {
    spawnWolves(world);
  }
  const night = isNight(world);
  if (!night && world.wolves.length > 0 && WOLF.fleeAtDawn) {
    for (const wolf of world.wolves) wolf.fleeing = true;
  }

  // --- movement ---
  const len = Math.hypot(input.mx, input.my) || 1;
  const moving = Math.hypot(input.mx, input.my) > 0.1;
  p.vx = (input.mx / len) * PLAYER.speed * (moving ? 1 : 0);
  p.vy = (input.my / len) * PLAYER.speed * (moving ? 1 : 0);
  p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + p.vx * STEP));
  p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + p.vy * STEP));
  if (Math.abs(input.mx) > 0.1) p.facing = input.mx > 0 ? 1 : -1;

  // --- hunger, warmth, health ---
  const drain = night ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
  p.hunger = Math.max(0, p.hunger - drain * STEP);
  if (p.hunger <= 0 && !p.starving) {
    p.starving = true;
    toast(world, 'Starving! Press Q to eat');
  } else if (p.hunger > 0) {
    p.starving = false;
  }
  const warm = nearFire(world) || p.torchLit;
  if (p.hunger <= 0) p.health -= PLAYER.starveDamage * STEP;
  else if (p.hunger > 40 && (warm || !night)) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regenRate * STEP);
  if (input.eat && p.berry > 0) {
    p.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + GATHER.berryFood);
    events.push({ type: EVENT_EAT, label: 'berry' });
  }
  if (input.eat && p.berry <= 0 && p.stew > 0) {
    p.stew -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + GATHER.stewFood);
    events.push({ type: EVENT_EAT, label: 'stew' });
  }
  p.attackTimer = Math.max(0, p.attackTimer - STEP);
  p.hurtTimer = Math.max(0, p.hurtTimer - STEP);

  // --- crafting ---
  if (input.craft) {
    const made = tryCraft(world, input.craft);
    if (made) events.push(made);
  }

  // --- gathering / working ---
  if (input.work) {
    const target = nearestGatherable(world);
    if (target) {
      if (p.workTarget !== target) {
        p.workTarget = target;
        p.workProgress = 0;
      }
      const need = target.kind === KIND_TREE ? GATHER.chopSeconds : target.kind === KIND_ROCK ? GATHER.mineSeconds : 0.15;
      p.workProgress += STEP / need;
      if (p.workProgress >= 1) {
        if (target.kind === KIND_TREE) {
          p.wood += GATHER.woodPerTree;
          world.trees.splice(world.trees.indexOf(target), 1);
          events.push({ type: EVENT_GATHER, label: `+${GATHER.woodPerTree} wood` });
        } else if (target.kind === KIND_ROCK) {
          p.stone += GATHER.stonePerRock;
          world.rocks.splice(world.rocks.indexOf(target), 1);
          events.push({ type: EVENT_GATHER, label: `+${GATHER.stonePerRock} stone` });
        } else {
          p.berry += GATHER.berriesPerBush;
          target.berries -= 1;
          if (target.berries <= 0) world.bushes.splice(world.bushes.indexOf(target), 1);
          events.push({ type: EVENT_GATHER, label: `+${GATHER.berriesPerBush} berries` });
        }
        world.gathered += 1;
        world.score += SCORE.perGather;
        p.workTarget = null;
        p.workProgress = 0;
      }
    } else {
      p.workTarget = null;
      p.workProgress = 0;
    }
  } else {
    p.workTarget = null;
    p.workProgress = 0;
  }

  // --- fighting ---
  if (input.attack && p.attackTimer <= 0) {
    p.attackTimer = PLAYER.attackCooldown;
    const wolf = nearestWolf(world);
    if (wolf) {
      wolf.hp -= PLAYER.attackDamage;
      if (wolf.hp <= 0) {
        world.wolves.splice(world.wolves.indexOf(wolf), 1);
        world.wolvesDown += 1;
        world.score += SCORE.perWolf;
        events.push({ type: EVENT_WOLF_DOWN });
      }
    }
  }

  // --- wolves ---
  for (const wolf of world.wolves) {
    wolf.biteTimer = Math.max(0, wolf.biteTimer - STEP);
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const d = Math.hypot(dx, dy) || 1;
    let speed = WOLF.speed;
    if (wolf.fleeing) {
      // Dawn: run away from the player.
      wolf.x -= (dx / d) * speed * STEP;
      wolf.y -= (dy / d) * speed * STEP;
      continue;
    }
    let inLight = false;
    for (const fire of world.fires) {
      if (Math.hypot(fire.x - wolf.x, fire.y - wolf.y) < CRAFT.fireLight) inLight = true;
    }
    if (inLight) speed *= CRAFT.wolfSlowInLight;
    if (d > WOLF.radius + PLAYER.radius + 2) {
      wolf.x += (dx / d) * speed * STEP;
      wolf.y += (dy / d) * speed * STEP;
    } else if (wolf.biteTimer <= 0) {
      wolf.biteTimer = WOLF.biteCooldown;
      p.health -= WOLF.biteDamage;
      p.hurtTimer = 0.5;
      events.push({ type: EVENT_BITE, damage: WOLF.biteDamage });
    }
  }
  // Wolves that fled far enough are gone.
  world.wolves = world.wolves.filter((w) => !w.fleeing || Math.hypot(w.x - p.x, w.y - p.y) < 900);

  // --- toasts fade ---
  for (const t of world.toasts) t.left -= STEP;
  world.toasts = world.toasts.filter((t) => t.left > 0);

  // --- death ---
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    world.overReason = p.hunger <= 0 ? 'Starved on day ' + world.day : 'Taken by wolves on day ' + world.day;
    events.push({ type: EVENT_OVER, reason: world.overReason });
  }
  return events;
}

/** The nearest thing the player could work on, for the HUD hint. */
export function workHint(world) {
  if (world.over) return '';
  const target = nearestGatherable(world);
  if (!target) return '';
  if (target.kind === KIND_TREE) return 'Hold CLICK to chop this pine';
  if (target.kind === KIND_ROCK) return 'Hold CLICK to mine this rock';
  return 'Hold CLICK to pick berries';
}
