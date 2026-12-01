// The screenshot scenes behind ?shot=day|night|craft|dawn. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (walk to the nearest tree and chop it, pick
// the nearest berries, stand by the fire at night), so the frame is what a
// short game really looks like — and the same seed always gives the same
// frame. The parent captures these from the live page; the wait time does
// not change the frame, because the scene is staged at load and then frozen.
import { WORLD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, updateWorld, isNight } from './world.js';

const DAY_SECONDS = 26;
// Short on purpose: the wolves have spawned and are closing in on the
// fire, but the pilot has not had time to kill them yet — the frame must
// show the threat on screen.
const NIGHT_SECONDS = 13;
const CRAFT_SECONDS = 18;
const DAWN_SECONDS = 40;

/** Walk toward (x, y); hold work when close enough to gather. */
function autopilot(world) {
  const p = world.player;
  let target = null;
  let best = Infinity;
  for (const list of [world.trees, world.bushes, world.rocks]) {
    for (const item of list) {
      const d = Math.hypot(item.x - p.x, item.y - p.y);
      if (d < best) {
        best = d;
        target = item;
      }
    }
  }
  // At night the pilot stays by the fire instead of wandering.
  if (isNight(world) && world.fires.length > 0) {
    const fire = world.fires[0];
    const dx = fire.x - p.x;
    const dy = fire.y - 40 - p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { mx: d > 12 ? dx / d : 0, my: d > 12 ? dy / d : 0, work: false, attack: true, craft: null, eat: false };
  }
  if (!target) return { mx: 0, my: 0, work: false, attack: false, craft: null, eat: false };
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const close = d < 62;
  return {
    mx: close ? 0 : dx / d,
    my: close ? 0 : dy / d,
    work: close,
    attack: true,
    craft: null,
    eat: p.hunger < 55 && p.berry > 0,
  };
}

/** Run the world forward `seconds` with the autopilot steering. */
function playForward(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    updateWorld(world, autopilot(world));
    if (world.over) break;
  }
}

function give(world, wood, stone, berry) {
  world.player.wood += wood;
  world.player.stone += stone;
  world.player.berry += berry;
}

function buildCamp(world) {
  const p = world.player;
  world.fires.push({ kind: 'fire', x: p.x + 70, y: p.y + 30, r: 24, lit: true });
}

function buildShelter(world) {
  const p = world.player;
  world.shelters.push({ kind: 'shelter', x: p.x - 90, y: p.y - 40, r: 34 });
}

/**
 * Stage one named scene on a fresh world and return it, frozen.
 * `name` is day | night | craft | dawn. The world is returned with its
 * clock and entities exactly where the scene left them.
 */
export function stageShot(name, seed) {
  const world = createWorld(createRandom(seed));
  const p = world.player;
  if (name === 'day') {
    // Mid-morning: the pilot gathers wood and berries for 26 seconds.
    world.time = 0.18;
    playForward(world, DAY_SECONDS);
  } else if (name === 'night') {
    // Dusk camp: a fire is built, then night falls and the wolves come.
    world.time = 0.55;
    give(world, 6, 4, 3);
    buildCamp(world);
    playForward(world, NIGHT_SECONDS);
  } else if (name === 'craft') {
    // Afternoon camp: fire and shelter built, the pilot crafts a torch
    // and eats, with the inventory full of the day's gathering.
    world.time = 0.3;
    give(world, 14, 8, 6);
    buildCamp(world);
    buildShelter(world);
    updateWorld(world, { mx: 0, my: 0, work: false, attack: false, craft: '3', eat: false });
    playForward(world, CRAFT_SECONDS);
  } else if (name === 'dawn') {
    // Day two at dawn: the pilot survived the first night, camp built,
    // wolves fled, morning light over the clearing.
    world.time = 0.55;
    give(world, 10, 6, 4);
    buildCamp(world);
    buildShelter(world);
    playForward(world, DAWN_SECONDS + 62);
  }
  // Freeze the clock where the scene ended: the frame must not drift
  // while the browser waits to take the screenshot.
  world.frozen = true;
  return world;
}
