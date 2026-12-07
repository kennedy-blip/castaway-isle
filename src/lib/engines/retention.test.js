import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  applyRetentionEvent,
  createRetentionState,
  getActivePlaySeconds,
  getCohortStatus,
  getNarrativePacing,
  getOnboardingSnapshot,
  normalizeRetentionState,
  ONBOARDING_MISSIONS,
  reconcileRetentionProgress,
  travelPromptUnlocked
} from './retention.js';

const DAY = 24 * 60 * 60 * 1000;

function makeGame(overrides = {}) {
  return {
    day: 1,
    inventory: {},
    crafted: [],
    built: [],
    discovered: [],
    metSettlers: [],
    fire: { lit: false },
    goals: { fire: false, shelter: false, firstNight: false },
    journal: { clueIds: [], argDecoded: false, lastEnding: null },
    retention: createRetentionState(),
    ...overrides
  };
}

function event(game, name, properties = {}, at = 1000) {
  return applyRetentionEvent(game, name, properties, at);
}

test('travel prompts stay secondary until the first gather and craft missions are complete', () => {
  let game = makeGame();
  assert.equal(travelPromptUnlocked(game), false);
  game = event({ ...game, fire: { lit: true }, goals: { ...game.goals, fire: true } }, 'fire', { fireMethod: 'bow-drill' }, 500).state;
  game = event({ ...game, discovered: ['reef'] }, 'landmark', { landmarkId: 'reef' }, 700).state;
  assert.equal(travelPromptUnlocked(game), false, 'other completed milestones do not bypass the ordered onboarding steps');
  game = event({ ...game, inventory: { stick: 1 } }, 'gather', { resourceType: 'stick' }, 1000).state;
  assert.equal(travelPromptUnlocked(game), false, 'the ferry tease does not replace the craft mission');
  game = event({ ...game, crafted: ['cord'] }, 'craft', { recipeId: 'cord' }, 2000).state;
  assert.equal(travelPromptUnlocked(game), true, 'travel prompts appear as onboarding advances to the first-fire mission');
});

test('first-hour events complete missions once and fill the persisted funnel in order-independent steps', () => {
  let game = makeGame();
  const firstGather = event({ ...game, inventory: { stick: 1 } }, 'gather', { resourceType: 'stick' }, 1000);
  game = firstGather.state;
  assert.deepEqual(firstGather.completedMissions.map((item) => item.id), ['first-gather']);
  assert.ok(game.retention.fieldNotes.includes('note-shoreline'));
  assert.ok(game.retention.achievementUnlocks.some((item) => item.id === 'shorefinder'));

  game = event({ ...game, crafted: ['cord'] }, 'craft', { recipeId: 'cord' }, 2000).state;
  game = event({ ...game, fire: { lit: true }, goals: { ...game.goals, fire: true } }, 'fire', { fireMethod: 'bow-drill' }, 3000).state;
  game = event({
    ...game,
    discovered: ['reef'],
    journal: { ...game.journal, clueIds: ['wreck-physical-reef'] }
  }, 'landmark', { landmarkId: 'reef' }, 4000).state;
  const clue = event(game, 'clue', { clueId: 'wreck-physical-reef' }, 5000);
  game = clue.state;
  game = event({ ...game, goals: { ...game.goals, firstNight: true } }, 'first_night', {}, 6000).state;

  assert.equal(game.retention.missionCompletions.length, ONBOARDING_MISSIONS.length);
  assert.equal(game.retention.fieldNotes.length, ONBOARDING_MISSIONS.length);
  assert.equal(new Set(game.retention.fieldNotes).size, ONBOARDING_MISSIONS.length);
  assert.equal(game.retention.funnel.completedAt, 6000);
  assert.deepEqual(getOnboardingSnapshot(game).nextMission, null);
  assert.ok(game.retention.events.some((item) => item.name === 'first_gather'));
  assert.ok(game.retention.events.some((item) => item.name === 'first_craft'));
  assert.ok(game.retention.events.some((item) => item.name === 'first_fire'));
  assert.ok(game.retention.events.some((item) => item.name === 'first_landmark'));
  assert.ok(game.retention.events.some((item) => item.name === 'first_clue'));
  assert.ok(game.retention.events.some((item) => item.name === 'funnel_completed'));

  const repeated = event(game, 'gather', { resourceType: 'fiber' }, 7000);
  assert.equal(repeated.completedMissions.length, 0);
  assert.equal(repeated.state.retention.fieldNotes.length, ONBOARDING_MISSIONS.length);
});

test('shelter and settler milestones refresh achievement checks immediately', () => {
  let sheltered = event(makeGame({ goals: { fire: false, shelter: true, firstNight: false } }), 'shelter', {}, 1000).state;
  assert.ok(sheltered.retention.achievementUnlocks.some((item) => item.id === 'dry-ground'));

  const met = event({ ...sheltered, metSettlers: ['kito-ashwake', 'bahati-tideglass', 'pendo-rainwood'] }, 'settler', { settlerId: 'pendo-rainwood' }, 2000);
  sheltered = met.state;
  assert.equal(sheltered.retention.metrics.settlerCount, 3);
  assert.ok(sheltered.retention.achievementUnlocks.some((item) => item.id === 'three-witnesses'));
  assert.ok(sheltered.retention.events.some((item) => item.name === 'settler_met'));
});

test('old saves reconcile recognizable milestones without inventing historical analytics timestamps', () => {
  const migrated = reconcileRetentionProgress(makeGame({
    day: 8,
    inventory: { stick: 2 },
    crafted: ['cord'],
    discovered: ['reef'],
    fire: { lit: true },
    goals: { fire: true, shelter: false, firstNight: true },
    journal: { clueIds: ['wreck-physical-reef'], argDecoded: false, lastEnding: null }
  }), 12345);

  assert.deepEqual(new Set(migrated.retention.missionCompletions.map((item) => item.id)), new Set([
    'first-gather', 'first-craft', 'first-fire', 'first-landmark', 'first-clue', 'first-night'
  ]));
  assert.equal(migrated.retention.fieldNotes.length, 6);
  assert.equal(migrated.retention.funnel.firstGatherAt, null);
  assert.equal(migrated.retention.metrics.highestDay, 8);
  assert.ok(migrated.retention.achievementUnlocks.some((item) => item.id === 'seven-suns'));
});

test('session duration and D1, D7, and D30 returns persist without a server', () => {
  let game = makeGame();
  const first = event(game, 'session_start', { sessionId: 'session-1' }, 10_000);
  game = first.state;
  assert.equal(game.retention.metrics.sessionCount, 1);
  assert.ok(game.retention.anonymousId);
  assert.equal(getActivePlaySeconds(game, 70_000), 60);

  game = event(game, 'session_end', { reason: 'hidden' }, 70_000).state;
  assert.equal(game.retention.metrics.totalActiveSeconds, 60);
  assert.equal(game.retention.currentSession, null);

  game = event(game, 'session_start', { sessionId: 'session-2' }, 10_000 + DAY + 1).state;
  assert.equal(game.retention.cohortReturns.d1, true);
  game = event(game, 'session_end', {}, 10_000 + DAY + 20_000).state;
  game = event(game, 'session_start', { sessionId: 'session-3' }, 10_000 + 7 * DAY + 1).state;
  assert.equal(game.retention.cohortReturns.d7, true);
  game = event(game, 'session_end', {}, 10_000 + 7 * DAY + 10_000).state;
  game = event(game, 'session_start', { sessionId: 'session-4' }, 10_000 + 30 * DAY + 1).state;
  assert.equal(game.retention.cohortReturns.d30, true);
  assert.deepEqual(getCohortStatus(game, 10_000 + 30 * DAY + 2).map((item) => item.status), ['returned', 'returned', 'returned']);
  assert.ok(game.retention.events.some((item) => item.name === 'retention_d1_return'));
  assert.ok(game.retention.events.some((item) => item.name === 'retention_d7_return'));
  assert.ok(game.retention.events.some((item) => item.name === 'retention_d30_return'));
});

test('achievement set covers incremental survival, exploration, evidence, and replayable endings', () => {
  assert.equal(ACHIEVEMENTS.length, 24);
  let game = makeGame({ day: 3 });
  game = event(game, 'day_reached', { day: 3 }, 1000).state;
  game = event({ ...game, day: 7 }, 'day_reached', { day: 7 }, 2000).state;
  assert.ok(game.retention.achievementUnlocks.some((item) => item.id === 'third-morning'));
  assert.ok(game.retention.achievementUnlocks.some((item) => item.id === 'seven-suns'));

  game = event({ ...game, ending: 'signal', journal: { ...game.journal, lastEnding: 'signal' } }, 'ending', { ending: 'signal' }, 3000).state;
  game = event({ ...game, ending: 'voyage', journal: { ...game.journal, lastEnding: 'voyage' } }, 'ending', { ending: 'voyage' }, 4000).state;
  assert.deepEqual(game.retention.metrics.endingCounts, { signal: 1, voyage: 1, death: 0 });
  assert.ok(game.retention.achievementUnlocks.some((item) => item.id === 'two-ways-home'));
  assert.equal(game.retention.events.filter((item) => item.name === 'ending_reached').length, 2);
});

test('narrative pacing is a recommendation and reports progress without gating existing clues', () => {
  let game = makeGame({
    day: 1,
    retention: {
      ...createRetentionState(),
      metrics: { ...createRetentionState().metrics, totalActiveSeconds: 120 * 60 }
    }
  });
  let pacing = getNarrativePacing(game, 1_000_000);
  assert.equal(pacing.next.id, 'day-three-beacon');
  assert.equal(pacing.next.targetReached, false);
  assert.equal(pacing.next.elapsedProgress, 0.8);

  game = { ...game, day: 3 };
  pacing = getNarrativePacing(game, 1_000_000);
  assert.equal(pacing.next.targetReached, false, 'the playtime target remains advisory even when game day advances');
  game = { ...game, retention: { ...game.retention, metrics: { ...game.retention.metrics, totalActiveSeconds: 150 * 60 } } };
  pacing = getNarrativePacing(game, 1_000_000);
  assert.equal(pacing.next.targetReached, true);

  game = { ...game, journal: { ...game.journal, clueIds: ['signal-physical-lighthouse'] } };
  pacing = getNarrativePacing(game, 1_000_000);
  assert.equal(pacing.next.id, 'shared-watch');
  assert.equal(pacing.completedCount, 1);
});

test('retention normalization bounds event history and rejects unknown reward identifiers', () => {
  const noisy = normalizeRetentionState({
    fieldNotes: ['note-shoreline', 'made-up-reward'],
    events: Array.from({ length: 600 }, (_, index) => ({ name: 'gather', at: index + 1, properties: { secret: 'discard me', resourceType: 'stick' } }))
  });
  assert.deepEqual(noisy.fieldNotes, ['note-shoreline']);
  assert.equal(noisy.events.length, 500);
  assert.deepEqual(noisy.events.at(-1).properties, { resourceType: 'stick' });
});
