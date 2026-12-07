/**
 * FTUE, mission, achievement, pacing, and local retention state.
 * The state is deliberately self-contained so saves keep working offline.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EVENTS = 500;
const MAX_SESSIONS = 100;

export const RETENTION_ANALYTICS_EVENT_NAMES = Object.freeze([
  'session_start', 'session_end', 'retention_d1_return', 'retention_d7_return', 'retention_d30_return',
  'gather', 'first_gather', 'craft', 'first_craft', 'fire_lit', 'first_fire',
  'landmark_discovered', 'first_landmark', 'mystery_clue_found', 'first_clue',
  'settler_met', 'shelter_built', 'first_night_survived', 'day_reached', 'ending_reached',
  'mission_completed', 'achievement_unlocked', 'funnel_completed'
]);

export const ONBOARDING_MISSIONS = Object.freeze([
  Object.freeze({
    id: 'first-gather',
    title: 'Take what the tide left',
    estimate: '3–5 min',
    hint: 'Move close to a loose resource and use the on-screen action button (E on keyboard) to gather. A stick, palm leaf, or fiber is a useful start.',
    reward: Object.freeze({ id: 'note-shoreline', title: 'Shoreline notes', text: 'What the tide leaves is enough to begin.' })
  }),
  Object.freeze({
    id: 'first-craft',
    title: 'Make something useful',
    estimate: '3–5 min',
    hint: 'Gather fiber and sticks, then open Craft. A tinder bundle, cord, or simple tool all count as a first craft.',
    reward: Object.freeze({ id: 'note-handmade', title: 'Handmade', text: 'A useful edge is a promise to tomorrow.' })
  }),
  Object.freeze({
    id: 'first-fire',
    title: 'Give the dark a boundary',
    estimate: '3–5 min',
    hint: 'Two palm leaves + fiber make tinder; flint + stone + fiber make flint and steel. Keep one stick for kindling, then light on dry ground in Craft → Fire.',
    reward: Object.freeze({ id: 'note-first-spark', title: 'A first spark', text: 'Warmth is something you can make.' })
  }),
  Object.freeze({
    id: 'first-landmark',
    title: 'Find a place with a past',
    estimate: '3–5 min',
    hint: 'Walk beyond the beach and look for a distinct ruin, ridge, or shoreline feature. The journal records discoveries.',
    reward: Object.freeze({ id: 'note-map-mark', title: 'A mark on the map', text: 'The island has a shape beyond this beach.' })
  }),
  Object.freeze({
    id: 'first-clue',
    title: 'Read what remains',
    estimate: '3–5 min',
    hint: 'A landmark or a local conversation can reveal evidence. Open Journal → Mystery to compare clues at your pace.',
    reward: Object.freeze({ id: 'note-first-reading', title: 'First reading', text: 'A mark can mean more than one thing.' })
  }),
  Object.freeze({
    id: 'first-night',
    title: 'See first light again',
    estimate: 'By first dawn',
    hint: 'Keep an eye on the clock. Water, a dry fire, and shelter make the first night safer; there is no need to rush.',
    reward: Object.freeze({ id: 'note-night-kept', title: 'Night kept', text: 'Morning is proof, not luck.' })
  })
]);

export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({ id: 'shorefinder', title: 'Shorefinder', description: 'Gather your first resource.' }),
  Object.freeze({ id: 'handmade', title: 'Handmade', description: 'Craft something for the first time.' }),
  Object.freeze({ id: 'first-flame', title: 'A first flame', description: 'Light a fire.' }),
  Object.freeze({ id: 'dry-ground', title: 'A place to rest', description: 'Build a shelter.' }),
  Object.freeze({ id: 'night-keeper', title: 'Night keeper', description: 'Survive the first night.' }),
  Object.freeze({ id: 'third-morning', title: 'Third morning', description: 'Reach day 3.' }),
  Object.freeze({ id: 'seven-suns', title: 'Seven suns', description: 'Reach day 7.' }),
  Object.freeze({ id: 'fourteen-dawns', title: 'Fourteen dawns', description: 'Reach day 14.' }),
  Object.freeze({ id: 'long-haul', title: 'The long haul', description: 'Reach day 30.' }),
  Object.freeze({ id: 'first-bearing', title: 'First bearing', description: 'Discover a landmark.' }),
  Object.freeze({ id: 'four-wayfinder', title: 'Wayfinder', description: 'Discover four landmarks.' }),
  Object.freeze({ id: 'full-chart', title: 'Island cartographer', description: 'Discover all eight landmarks.' }),
  Object.freeze({ id: 'margin-note', title: 'A note in the margin', description: 'Find your first mystery clue.' }),
  Object.freeze({ id: 'thread-finder', title: 'Thread finder', description: 'Find three mystery clues.' }),
  Object.freeze({ id: 'evidence-board', title: 'Evidence board', description: 'Find eight mystery clues.' }),
  Object.freeze({ id: 'reef-warning', title: 'Read the warning', description: 'Find the lighthouse shutter clue.' }),
  Object.freeze({ id: 'shared-water', title: 'Shared water', description: 'Find evidence of the shared freshwater watch.' }),
  Object.freeze({ id: 'three-witnesses', title: 'Three witnesses', description: 'Meet three island settlers.' }),
  Object.freeze({ id: 'answering-echo', title: 'An answer in the sky', description: 'Reach the rescue-signal ending.' }),
  Object.freeze({ id: 'open-water', title: 'Open water', description: 'Reach the raft-voyage ending.' }),
  Object.freeze({ id: 'two-ways-home', title: 'Two ways home', description: 'See both escape endings.', secret: true }),
  Object.freeze({ id: 'read-the-spectrum', title: 'Read the spectrum', description: 'Decode the hidden spectrogram.', secret: true }),
  Object.freeze({ id: 'voice-on-the-band', title: 'A voice on the band', description: 'Find the radio waveform clue.' }),
  Object.freeze({ id: 'next-hand', title: 'For the next hand', description: 'Find the promise left for another survivor.', secret: true })
]);

export const FUNNEL_STEPS = Object.freeze([
  Object.freeze({ id: 'gather', label: 'First gather', timestamp: 'firstGatherAt' }),
  Object.freeze({ id: 'craft', label: 'First craft', timestamp: 'firstCraftAt' }),
  Object.freeze({ id: 'fire', label: 'First fire', timestamp: 'firstFireAt' }),
  Object.freeze({ id: 'landmark', label: 'First landmark', timestamp: 'firstLandmarkAt' }),
  Object.freeze({ id: 'clue', label: 'First clue', timestamp: 'firstClueAt' }),
  Object.freeze({ id: 'first-night', label: 'First night survived', timestamp: 'firstNightAt' })
]);

/** Pacing targets are content guidance only; existing clue triggers are never delayed. */
export const NARRATIVE_PACING = Object.freeze([
  Object.freeze({
    id: 'day-three-beacon', title: 'Day 3 · The lighthouse shutter', targetDay: 3, targetActiveMinutes: 150,
    requiredClues: Object.freeze(['signal-physical-lighthouse']), minimumClues: 1,
    hook: 'The first full beacon reveal reframes the distant light as a warning. Let the player reach it when curiosity and survival allow; do not add a wait gate.'
  }),
  Object.freeze({
    id: 'shared-watch', title: 'The shared watch', targetDay: 4, targetActiveMinutes: 195,
    requiredClues: Object.freeze(['watch-physical-lagoon', 'watch-system-waterfall', 'watch-social-bahati', 'watch-social-pendo']), minimumClues: 2,
    hook: 'Water, shelter, and the three clans begin to read as one safety network. Use a new conversation or journal comparison as the next hook.'
  }),
  Object.freeze({
    id: 'wreck-order', title: 'The order of the signals', targetDay: 5, targetActiveMinutes: 240,
    requiredClues: Object.freeze(['wreck-physical-reef', 'wreck-system-radio-log', 'signal-system-radio']), minimumClues: 2,
    hook: 'The wreck and radio evidence distinguish a human SOS from the old reef-warning loop.'
  }),
  Object.freeze({
    id: 'next-hand', title: 'A mark for the next survivor', targetDay: 7, targetActiveMinutes: 300,
    requiredClues: Object.freeze(['promise-physical-satellite', 'promise-social-juma']), minimumClues: 1,
    hook: 'A final mark turns the island’s history toward the person who arrives after you.'
  })
]);

function emptyFunnel() {
  return {
    firstGatherAt: null, firstCraftAt: null, firstFireAt: null,
    firstLandmarkAt: null, firstClueAt: null, firstNightAt: null, completedAt: null
  };
}

export function createRetentionState() {
  return {
    version: 1,
    anonymousId: null,
    firstSeenAt: null,
    lastSeenAt: null,
    currentSession: null,
    sessions: [],
    metrics: {
      sessionCount: 0, totalActiveSeconds: 0, gatherCount: 0, craftCount: 0,
      landmarkCount: 0, clueCount: 0, settlerCount: 0, highestDay: 1,
      endingCounts: { signal: 0, voyage: 0, death: 0 }
    },
    funnel: emptyFunnel(),
    missionCompletions: [],
    fieldNotes: [],
    achievementUnlocks: [],
    cohortReturns: { d1: false, d7: false, d30: false },
    eventSequence: 0,
    events: []
  };
}

function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function timestampOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'string' ? Date.parse(value) : Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function positiveInteger(value, fallback = 0) {
  return Math.max(0, Math.floor(finiteNumber(value, fallback)));
}

function uniqueStrings(values) {
  return [...new Set((Array.isArray(values) ? values : []).filter((item) => typeof item === 'string'))];
}

function normalizeCompletionList(values, definitions) {
  const known = new Set(definitions.map((item) => item.id));
  const result = new Map();
  for (const entry of Array.isArray(values) ? values : []) {
    if (typeof entry === 'string' && known.has(entry)) {
      if (!result.has(entry)) result.set(entry, { id: entry, completedAt: null });
      continue;
    }
    if (!entry || typeof entry !== 'object' || !known.has(entry.id)) continue;
    result.set(entry.id, { id: entry.id, completedAt: timestampOrNull(entry.completedAt) });
  }
  return [...result.values()];
}

function normalizeSession(value) {
  if (!value || typeof value !== 'object' || typeof value.id !== 'string') return null;
  const startedAt = timestampOrNull(value.startedAt);
  if (startedAt === null) return null;
  return { id: value.id.slice(0, 100), startedAt };
}

function normalizeSessionHistory(values) {
  return (Array.isArray(values) ? values : []).slice(-MAX_SESSIONS).flatMap((value) => {
    if (!value || typeof value !== 'object' || typeof value.id !== 'string') return [];
    const startedAt = timestampOrNull(value.startedAt);
    if (startedAt === null) return [];
    const endedAt = timestampOrNull(value.endedAt);
    return [{
      id: value.id.slice(0, 100), startedAt, endedAt,
      durationSeconds: Math.max(0, finiteNumber(value.durationSeconds, 0))
    }];
  });
}

function safeProperties(properties = {}) {
  const allowed = new Set([
    'resourceType', 'recipeId', 'landmarkId', 'clueId', 'fireMethod', 'ending', 'day',
    'durationSeconds', 'reason', 'missionId', 'achievementId', 'settlerId', 'cohort', 'activeMinutes'
  ]);
  const result = {};
  for (const [key, value] of Object.entries(properties || {})) {
    if (!allowed.has(key)) continue;
    if (typeof value === 'string') result[key] = value.slice(0, 80);
    else if (typeof value === 'number' && Number.isFinite(value)) result[key] = value;
    else if (typeof value === 'boolean') result[key] = value;
  }
  return result;
}

export function normalizeRetentionState(value = {}) {
  const input = value && typeof value === 'object' ? value : {};
  const defaults = createRetentionState();
  const metrics = input.metrics && typeof input.metrics === 'object' ? input.metrics : {};
  const endingCounts = metrics.endingCounts && typeof metrics.endingCounts === 'object' ? metrics.endingCounts : {};
  const rawFunnel = input.funnel && typeof input.funnel === 'object' ? input.funnel : {};
  const rawCohorts = input.cohortReturns && typeof input.cohortReturns === 'object' ? input.cohortReturns : {};
  const events = (Array.isArray(input.events) ? input.events : []).slice(-MAX_EVENTS).flatMap((event) => {
    if (!event || typeof event !== 'object' || typeof event.name !== 'string') return [];
    const at = timestampOrNull(event.at);
    if (at === null) return [];
    return [{
      id: typeof event.id === 'string' ? event.id.slice(0, 140) : `local:${at}`,
      name: event.name.slice(0, 80), at,
      sessionId: typeof event.sessionId === 'string' ? event.sessionId.slice(0, 100) : null,
      properties: safeProperties(event.properties),
      sentAt: timestampOrNull(event.sentAt)
    }];
  });
  const funnel = emptyFunnel();
  for (const step of FUNNEL_STEPS) funnel[step.timestamp] = timestampOrNull(rawFunnel[step.timestamp]);
  funnel.completedAt = timestampOrNull(rawFunnel.completedAt);

  return {
    ...defaults,
    version: 1,
    anonymousId: typeof input.anonymousId === 'string' ? input.anonymousId.slice(0, 100) : null,
    firstSeenAt: timestampOrNull(input.firstSeenAt),
    lastSeenAt: timestampOrNull(input.lastSeenAt),
    currentSession: normalizeSession(input.currentSession),
    sessions: normalizeSessionHistory(input.sessions),
    metrics: {
      sessionCount: positiveInteger(metrics.sessionCount),
      totalActiveSeconds: Math.max(0, finiteNumber(metrics.totalActiveSeconds, 0)),
      gatherCount: positiveInteger(metrics.gatherCount),
      craftCount: positiveInteger(metrics.craftCount),
      landmarkCount: positiveInteger(metrics.landmarkCount),
      clueCount: positiveInteger(metrics.clueCount),
      settlerCount: positiveInteger(metrics.settlerCount),
      highestDay: Math.max(1, positiveInteger(metrics.highestDay, 1)),
      endingCounts: {
        signal: positiveInteger(endingCounts.signal),
        voyage: positiveInteger(endingCounts.voyage),
        death: positiveInteger(endingCounts.death)
      }
    },
    funnel,
    missionCompletions: normalizeCompletionList(input.missionCompletions, ONBOARDING_MISSIONS),
    fieldNotes: uniqueStrings(input.fieldNotes).filter((id) => ONBOARDING_MISSIONS.some((mission) => mission.reward.id === id)),
    achievementUnlocks: normalizeCompletionList(input.achievementUnlocks, ACHIEVEMENTS),
    cohortReturns: { d1: Boolean(rawCohorts.d1), d7: Boolean(rawCohorts.d7), d30: Boolean(rawCohorts.d30) },
    eventSequence: positiveInteger(input.eventSequence),
    events
  };
}

function inventoryShowsGathering(state) {
  return Object.values(state?.inventory || {}).some((amount) => finiteNumber(amount, 0) > 0);
}

function isMissionComplete(state, progress, id) {
  const clues = state?.journal?.clueIds || [];
  switch (id) {
    case 'first-gather': return progress.metrics.gatherCount > 0 || (state?.crafted || []).length > 0 || inventoryShowsGathering(state);
    case 'first-craft': return progress.metrics.craftCount > 0 || (state?.crafted || []).length > 0;
    case 'first-fire': return Boolean(state?.goals?.fire || state?.fire?.lit || progress.funnel.firstFireAt);
    case 'first-landmark': return (state?.discovered || []).length > 0 || progress.metrics.landmarkCount > 0;
    case 'first-clue': return clues.length > 0 || progress.metrics.clueCount > 0;
    case 'first-night': return Boolean(state?.goals?.firstNight || progress.funnel.firstNightAt);
    default: return false;
  }
}

function hasClue(state, ids) {
  const clues = new Set(state?.journal?.clueIds || []);
  return ids.some((id) => clues.has(id));
}

function achievementCondition(state, progress, id) {
  const discovered = Math.max((state?.discovered || []).length, progress.metrics.landmarkCount);
  const clueCount = Math.max((state?.journal?.clueIds || []).length, progress.metrics.clueCount);
  const day = Math.max(positiveInteger(state?.day, 1), progress.metrics.highestDay);
  const endings = progress.metrics.endingCounts;
  const hasSignalEnding = endings.signal > 0 || state?.ending === 'signal' || state?.journal?.lastEnding === 'signal';
  const hasVoyageEnding = endings.voyage > 0 || state?.ending === 'voyage' || state?.journal?.lastEnding === 'voyage';
  switch (id) {
    case 'shorefinder': return progress.metrics.gatherCount > 0 || inventoryShowsGathering(state) || (state?.crafted || []).length > 0;
    case 'handmade': return progress.metrics.craftCount > 0 || (state?.crafted || []).length > 0;
    case 'first-flame': return Boolean(state?.goals?.fire || state?.fire?.lit || progress.funnel.firstFireAt);
    case 'dry-ground': return Boolean(state?.goals?.shelter || (state?.built || []).some((item) => ['leanTo', 'aframe', 'lean-to'].includes(item?.type)));
    case 'night-keeper': return Boolean(state?.goals?.firstNight || progress.funnel.firstNightAt);
    case 'third-morning': return day >= 3;
    case 'seven-suns': return day >= 7;
    case 'fourteen-dawns': return day >= 14;
    case 'long-haul': return day >= 30;
    case 'first-bearing': return discovered >= 1;
    case 'four-wayfinder': return discovered >= 4;
    case 'full-chart': return discovered >= 8;
    case 'margin-note': return clueCount >= 1;
    case 'thread-finder': return clueCount >= 3;
    case 'evidence-board': return clueCount >= 8;
    case 'reef-warning': return hasClue(state, ['signal-physical-lighthouse']);
    case 'shared-water': return hasClue(state, ['watch-physical-lagoon', 'watch-system-waterfall']);
    case 'three-witnesses': return Math.max((state?.metSettlers || []).length, progress.metrics.settlerCount) >= 3;
    case 'answering-echo': return hasSignalEnding;
    case 'open-water': return hasVoyageEnding;
    case 'two-ways-home': return hasSignalEnding && hasVoyageEnding;
    case 'read-the-spectrum': return Boolean(state?.journal?.argDecoded);
    case 'voice-on-the-band': return hasClue(state, ['radio-waveform', 'signal-system-radio', 'wreck-system-radio-log']);
    case 'next-hand': return hasClue(state, ['promise-physical-satellite', 'promise-social-juma']);
    default: return false;
  }
}

/** Reconcile save data on load/import, including older saves without Track 5 fields. */
export function reconcileRetentionProgress(state = {}, now = Date.now()) {
  const game = state && typeof state === 'object' ? state : {};
  let progress = normalizeRetentionState(game.retention);
  progress.metrics.highestDay = Math.max(progress.metrics.highestDay, positiveInteger(game.day, 1));
  progress.metrics.landmarkCount = Math.max(progress.metrics.landmarkCount, (game.discovered || []).length);
  progress.metrics.clueCount = Math.max(progress.metrics.clueCount, (game.journal?.clueIds || []).length);
  progress.metrics.settlerCount = Math.max(progress.metrics.settlerCount, (game.metSettlers || []).length);
  for (const ending of ['signal', 'voyage']) {
    if (game.journal?.lastEnding === ending || game.ending === ending) progress.metrics.endingCounts[ending] = Math.max(1, progress.metrics.endingCounts[ending]);
  }
  if (game.ending === 'death') progress.metrics.endingCounts.death = Math.max(1, progress.metrics.endingCounts.death);

  const completed = new Set(progress.missionCompletions.map((item) => item.id));
  const fieldNotes = new Set(progress.fieldNotes);
  for (const mission of ONBOARDING_MISSIONS) {
    if (completed.has(mission.id)) {
      fieldNotes.add(mission.reward.id);
      continue;
    }
    if (!isMissionComplete(game, progress, mission.id)) continue;
    progress.missionCompletions.push({ id: mission.id, completedAt: now });
    fieldNotes.add(mission.reward.id);
  }
  progress.fieldNotes = [...fieldNotes];

  const unlocked = new Set(progress.achievementUnlocks.map((item) => item.id));
  for (const achievement of ACHIEVEMENTS) {
    if (unlocked.has(achievement.id) || !achievementCondition(game, progress, achievement.id)) continue;
    progress.achievementUnlocks.push({ id: achievement.id, completedAt: now });
  }
  return { ...game, retention: progress };
}

function appendEvent(progress, name, properties, at, sessionId = progress.currentSession?.id || null, outgoing = []) {
  const eventSequence = progress.eventSequence + 1;
  const event = {
    id: `${progress.anonymousId || 'local'}:${eventSequence}`,
    name, at, sessionId, properties: safeProperties(properties), sentAt: null
  };
  progress.eventSequence = eventSequence;
  progress.events = [...progress.events, event].slice(-MAX_EVENTS);
  outgoing.push(event);
}

function completeStaleSession(progress, at, outgoing) {
  if (!progress.currentSession) return;
  const stale = progress.currentSession;
  const durationSeconds = Math.min(30 * 60, Math.max(0, (at - stale.startedAt) / 1000));
  progress.metrics.totalActiveSeconds += durationSeconds;
  const index = progress.sessions.findLastIndex((session) => session.id === stale.id && session.endedAt === null);
  if (index >= 0) progress.sessions[index] = { ...progress.sessions[index], endedAt: at, durationSeconds };
  progress.currentSession = null;
  appendEvent(progress, 'session_end', { durationSeconds, reason: 'recovered' }, at, stale.id, outgoing);
}

function awardNewMissionsAndAchievements(state, progress, at, previousMissionIds, previousAchievementIds, outgoing) {
  const reconciled = reconcileRetentionProgress({ ...state, retention: progress }, at);
  progress = reconciled.retention;
  const completedMissions = progress.missionCompletions.filter((item) => !previousMissionIds.has(item.id));
  const unlockedAchievements = progress.achievementUnlocks.filter((item) => !previousAchievementIds.has(item.id));
  for (const item of completedMissions) appendEvent(progress, 'mission_completed', { missionId: item.id }, item.completedAt || at, undefined, outgoing);
  for (const item of unlockedAchievements) appendEvent(progress, 'achievement_unlocked', { achievementId: item.id }, item.completedAt || at, undefined, outgoing);
  return { state: { ...reconciled, retention: progress }, progress, completedMissions, unlockedAchievements };
}

/** Apply one gameplay or lifecycle event and return the updated save plus newly earned items. */
export function applyRetentionEvent(state, name, details = {}, now = Date.now()) {
  const accepted = new Set(['gather', 'craft', 'fire', 'landmark', 'clue', 'settler', 'shelter', 'first_night', 'day_reached', 'ending', 'session_start', 'session_end']);
  if (!accepted.has(name)) return { state, completedMissions: [], unlockedAchievements: [], events: [] };

  const at = timestampOrNull(now) ?? Date.now();
  // Preserve the pre-event Track 5 ledger; the supplied game fields may already
  // contain the action that this event represents.
  const before = { ...(state || {}), retention: normalizeRetentionState(state?.retention) };
  let progress = normalizeRetentionState(before.retention);
  const previousMissionIds = new Set(progress.missionCompletions.map((item) => item.id));
  const previousAchievementIds = new Set(progress.achievementUnlocks.map((item) => item.id));
  const outgoing = [];
  const properties = safeProperties(details);

  if (name === 'session_start') {
    completeStaleSession(progress, at, outgoing);
    if (!progress.anonymousId) {
      const uuid = globalThis.crypto?.randomUUID?.();
      progress.anonymousId = typeof uuid === 'string' ? uuid : `ci-${at.toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }
    progress.firstSeenAt ??= at;
    progress.lastSeenAt = at;
    const sessionId = typeof details.sessionId === 'string' && details.sessionId.length
      ? details.sessionId.slice(0, 100)
      : `${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    progress.currentSession = { id: sessionId, startedAt: at };
    progress.sessions.push({ id: sessionId, startedAt: at, endedAt: null, durationSeconds: 0 });
    progress.sessions = progress.sessions.slice(-MAX_SESSIONS);
    progress.metrics.sessionCount += 1;
    appendEvent(progress, 'session_start', {}, at, sessionId, outgoing);

    for (const cohortDay of [1, 7, 30]) {
      const cohort = `d${cohortDay}`;
      if (progress.cohortReturns[cohort] || at - progress.firstSeenAt < cohortDay * DAY_MS) continue;
      progress.cohortReturns[cohort] = true;
      appendEvent(progress, `retention_${cohort}_return`, { cohort, activeMinutes: Math.round(progress.metrics.totalActiveSeconds / 60) }, at, sessionId, outgoing);
    }
  } else if (name === 'session_end') {
    if (progress.currentSession) {
      const current = progress.currentSession;
      const durationSeconds = Math.max(0, (at - current.startedAt) / 1000);
      progress.metrics.totalActiveSeconds += durationSeconds;
      const index = progress.sessions.findLastIndex((session) => session.id === current.id && session.endedAt === null);
      if (index >= 0) progress.sessions[index] = { ...progress.sessions[index], endedAt: at, durationSeconds };
      progress.currentSession = null;
      progress.lastSeenAt = at;
      appendEvent(progress, 'session_end', { durationSeconds, reason: properties.reason || 'hidden' }, at, current.id, outgoing);
    }
  } else {
    const eventNames = {
      gather: ['gather', 'first_gather'], craft: ['craft', 'first_craft'], fire: ['fire_lit', 'first_fire'],
      landmark: ['landmark_discovered', 'first_landmark'], clue: ['mystery_clue_found', 'first_clue'],
      settler: ['settler_met'], shelter: ['shelter_built'], first_night: ['first_night_survived']
    };
    const funnelKey = {
      gather: 'firstGatherAt', craft: 'firstCraftAt', fire: 'firstFireAt',
      landmark: 'firstLandmarkAt', clue: 'firstClueAt', first_night: 'firstNightAt'
    }[name];
    const wasFirst = funnelKey ? progress.funnel[funnelKey] === null : false;

    if (name === 'gather') progress.metrics.gatherCount += 1;
    if (name === 'craft') progress.metrics.craftCount += 1;
    if (name === 'landmark') progress.metrics.landmarkCount = Math.max(progress.metrics.landmarkCount, (before.discovered || []).length);
    if (name === 'clue') progress.metrics.clueCount = Math.max(progress.metrics.clueCount, (before.journal?.clueIds || []).length);
    if (name === 'settler') progress.metrics.settlerCount = Math.max(progress.metrics.settlerCount, (before.metSettlers || []).length);
    if (name === 'day_reached') progress.metrics.highestDay = Math.max(progress.metrics.highestDay, positiveInteger(details.day, 1));
    if (name === 'ending' && ['signal', 'voyage', 'death'].includes(details.ending)) {
      progress.metrics.endingCounts[details.ending] += 1;
    }
    if (funnelKey && wasFirst) progress.funnel[funnelKey] = at;

    const names = eventNames[name];
    if (names) {
      appendEvent(progress, names[0], properties, at, undefined, outgoing);
      if (wasFirst) appendEvent(progress, names[1], properties, at, undefined, outgoing);
    } else if (name === 'day_reached') {
      appendEvent(progress, 'day_reached', { day: positiveInteger(details.day, 1) }, at, undefined, outgoing);
    } else if (name === 'ending') {
      appendEvent(progress, 'ending_reached', { ending: details.ending }, at, undefined, outgoing);
    }

    if (!progress.funnel.completedAt && FUNNEL_STEPS.every((step) => progress.funnel[step.timestamp] !== null)) {
      progress.funnel.completedAt = at;
      appendEvent(progress, 'funnel_completed', {}, at, undefined, outgoing);
    }
  }

  const awarded = awardNewMissionsAndAchievements({ ...before, ...state }, progress, at, previousMissionIds, previousAchievementIds, outgoing);
  return {
    state: awarded.state,
    completedMissions: awarded.completedMissions,
    unlockedAchievements: awarded.unlockedAchievements,
    events: outgoing
  };
}

export function getOnboardingSnapshot(state = {}) {
  const progress = normalizeRetentionState(state?.retention);
  const completed = new Set(progress.missionCompletions.map((item) => item.id));
  const nextMission = ONBOARDING_MISSIONS.find((mission) => !completed.has(mission.id)) || null;
  return {
    completedCount: completed.size,
    totalCount: ONBOARDING_MISSIONS.length,
    nextMission,
    missions: ONBOARDING_MISSIONS.map((mission) => ({ ...mission, completed: completed.has(mission.id) }))
  };
}

/** Keep travel prompts secondary until the player has completed onboarding steps one and two. */
export function travelPromptUnlocked(state = {}) {
  const completed = new Set(getOnboardingSnapshot(state).missions.filter((mission) => mission.completed).map((mission) => mission.id));
  return completed.has('first-gather') && completed.has('first-craft');
}

export function getActivePlaySeconds(state = {}, now = Date.now()) {
  const progress = normalizeRetentionState(state?.retention);
  const running = progress.currentSession ? Math.max(0, (now - progress.currentSession.startedAt) / 1000) : 0;
  return progress.metrics.totalActiveSeconds + running;
}

function narrativeBeatComplete(beat, clueIds) {
  const clues = new Set(clueIds);
  return beat.requiredClues.filter((id) => clues.has(id)).length >= beat.minimumClues;
}

export function getNarrativePacing(state = {}, now = Date.now()) {
  const activeMinutes = Math.floor(getActivePlaySeconds(state, now) / 60);
  const clues = state?.journal?.clueIds || [];
  const completed = NARRATIVE_PACING.filter((beat) => narrativeBeatComplete(beat, clues));
  const next = NARRATIVE_PACING.find((beat) => !narrativeBeatComplete(beat, clues)) || null;
  if (!next) return { activeMinutes, completedCount: completed.length, totalCount: NARRATIVE_PACING.length, next: null };
  return {
    activeMinutes,
    completedCount: completed.length,
    totalCount: NARRATIVE_PACING.length,
    next: {
      ...next,
      elapsedProgress: Math.min(1, activeMinutes / next.targetActiveMinutes),
      targetReached: activeMinutes >= next.targetActiveMinutes && (Number(state?.day) || 1) >= next.targetDay
    }
  };
}

export function getCohortStatus(state = {}, now = Date.now()) {
  const progress = normalizeRetentionState(state?.retention);
  return [1, 7, 30].map((day) => {
    const id = `d${day}`;
    const reached = progress.cohortReturns[id];
    const elapsed = progress.firstSeenAt === null ? 0 : Math.max(0, now - progress.firstSeenAt);
    return {
      id, label: `D${day}`, reached,
      status: reached ? 'returned' : elapsed >= day * DAY_MS ? 'eligible' : 'pending'
    };
  });
}
