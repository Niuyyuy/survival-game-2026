// Boot and the one loop for Emberwild: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between three
// screens: title, play and game over.
//
// ?seed=N fixes the world's random pattern. ?shot=day|night|craft|dawn
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, updateWorld, EVENT_BITE, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_GATHER, EVENT_OVER, EVENT_WOLF_DOWN } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);

let world;
let screen = SCREEN_TITLE;
let started = false;
// When the run ended, so a click held from the fatal fight cannot restart instantly.
let overAt = 0;

if (shot) {
  // A staged scene: no loop, no input, just the frozen frame.
  world = stageShot(shot, seed);
  screen = SCREEN_PLAY;
  renderer.render(world, screen, 0);
  renderer.render(world, screen, 0.5);
  window.__shotReady = true;
} else {
  world = createWorld(createRandom(seed));
  let last = performance.now();
  let lag = 0;

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === EVENT_GATHER) audio.pickup();
      else if (event.type === EVENT_CRAFT) audio.craft();
      else if (event.type === EVENT_EAT) audio.eat();
      else if (event.type === EVENT_BITE) audio.hurt();
      else if (event.type === EVENT_WOLF_DOWN) audio.wolfDown();
      else if (event.type === EVENT_DAY) audio.dawn();
      else if (event.type === EVENT_OVER) {
        screen = SCREEN_OVER;
        overAt = performance.now();
      }
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    lag += elapsed;
    const state = input.state;
    if (!started) {
      // Any key or click begins: the title screen waits for the player.
      if (state.mx !== 0 || state.my !== 0 || state.work || state.attack || input.takeCraft()) {
        started = true;
        screen = SCREEN_PLAY;
        audio.unlock();
      }
    } else if (screen === SCREEN_PLAY && !world.frozen) {
      while (lag >= STEP) {
        lag -= STEP;
        const events = updateWorld(world, {
          mx: state.mx,
          my: state.my,
          work: state.work,
          attack: state.attack,
          craft: input.takeCraft(),
          eat: input.takeEat(),
        });
        handleEvents(events);
      }
    }
    if (screen === SCREEN_OVER && performance.now() - overAt > 800 && (state.work || input.takeCraft())) {
      // R restarts, but any click does too — a dead player wants back in fast.
      if (world.over) {
        world = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
        screen = SCREEN_PLAY;
        started = true;
      }
    }
    renderer.render(world, screen, now / 1000);
    // The status line names the game state for screen readers.
    const p = world.player;
    status.textContent = `Day ${world.day}, health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}, wood ${p.wood}, stone ${p.stone}, berries ${p.berry}, score ${world.score}`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER) {
      world = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
      screen = SCREEN_PLAY;
      started = true;
    }
    if (event.code === 'KeyM') audio.toggleMute();
  });
}
