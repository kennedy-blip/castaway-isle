/** @typedef {'social' | 'physical' | 'systemic'} MysteryClueKind */
/** @typedef {'place' | 'person' | 'event' | 'object'} MysteryNodeType */
/** @typedef {{ from: string, predicate: string, to: string }} MysteryEvidenceRelation */
/** @typedef {{ id: string, title: string, prompt: string, tier: 1 | 2, mandatory: boolean, correctChoiceId: string, choices: Array<{ id: string, label: string }>, truth: string, endingLayer: string }} MysteryFact */
/** @typedef {{ id: string, title: string, kind: MysteryClueKind, tier: 1 | 2, sourceId: string, trigger: { type: 'landmark' | 'settler' | 'arg' | 'milestone', id: string }, factIds: string[], nodeIds: string[], text: string, relations: MysteryEvidenceRelation[] }} MysteryClue */
/** @typedef {{ id: string, type: MysteryNodeType, name: string }} MysteryNode */

export const MYSTERY_CLUE_KINDS = Object.freeze(['social', 'physical', 'systemic']);
export const MYSTERY_NODE_TYPES = Object.freeze(['place', 'person', 'event', 'object']);
export const MYSTERY_MIN_BATCH_SIZE = 3;

export const DEFAULT_MYSTERY_JOURNAL = Object.freeze({
  clueIds: [],
  connections: [],
  attachments: [],
  conclusions: [],
  deductionResults: [],
  argDecoded: false,
  lastEnding: null
});

export const MYSTERY_FACTS = Object.freeze([
  Object.freeze({
    id: 'beacon-warning',
    title: 'The two-pulse beacon',
    prompt: 'What does the old two-pulse signal mean, and why does it point toward the trade-wind channel?',
    tier: 1,
    mandatory: true,
    correctChoiceId: 'reef-warning',
    choices: Object.freeze([
      Object.freeze({ id: 'reef-warning', label: 'It warns ships away from the reef and marks a tide-timed route; it is not an SOS or a welcome.' }),
      Object.freeze({ id: 'ghost-sos', label: 'It is a distress call from a vessel still waiting somewhere offshore.' }),
      Object.freeze({ id: 'welcome-light', label: 'It is an invitation for ships to enter the lagoon and trade.' })
    ]),
    truth: 'The two-pulse loop is a reef warning synchronized to the tide. A real SOS is a separate, deliberate call; the old beacon was never meant to lure a ship into the channel.',
    endingLayer: 'warning'
  }),
  Object.freeze({
    id: 'shared-watch',
    title: 'Three clans, one watch',
    prompt: 'Why do the Tideglass Kin, Rainwood Circle, and Ashwake Wardens keep separate pieces of the same old map?',
    tier: 1,
    mandatory: true,
    correctChoiceId: 'shared-aid',
    choices: Object.freeze([
      Object.freeze({ id: 'shared-aid', label: 'They share a safety network: one clan reads the reef, one keeps water, and one tends the beacon.' }),
      Object.freeze({ id: 'hide-the-route', label: 'They divide the map so no outsider can find the island’s freshwater or leave.' }),
      Object.freeze({ id: 'clan-rivalry', label: 'Each clan is guarding a rival route and the marks are warnings to stay out of its territory.' })
    ]),
    truth: 'The three clans divide the work, not the island. Reef knowledge, freshwater, and the beacon form a shared safety watch for anyone who washes ashore.',
    endingLayer: 'watch'
  }),
  Object.freeze({
    id: 'mwezi-loss',
    title: 'The wreck beyond the reef',
    prompt: 'Why does the old ship lie beyond the reef, and what changed after it was lost?',
    tier: 2,
    mandatory: true,
    correctChoiceId: 'rescue-loss',
    choices: Object.freeze([
      Object.freeze({ id: 'rescue-loss', label: 'The Mwezi was a rescue launch answering an earlier distress call. Its loss taught the clans to make the beacon an unmistakable reef warning.' }),
      Object.freeze({ id: 'deliberate-lure', label: 'The clans deliberately lured the Mwezi onto the reef to keep visitors away.' }),
      Object.freeze({ id: 'ordinary-wreck', label: 'The Mwezi was an unrelated trading ship lost in a storm; the beacon code predates it.' })
    ]),
    truth: 'The Mwezi was a rescue launch that answered an earlier castaway’s distress. A squall hid the old marks and the crew was lost. The clans rebuilt the beacon as a warning afterward; the wreck records grief and a hard lesson, not a trap.',
    endingLayer: 'wreck'
  }),
  Object.freeze({
    id: 'next-watch',
    title: 'The unfinished mark',
    prompt: 'What is the blank space left at the satellite-islet camp asking of the next survivor?',
    tier: 2,
    mandatory: false,
    correctChoiceId: 'survivor-choice',
    choices: Object.freeze([
      Object.freeze({ id: 'survivor-choice', label: 'The next survivor may choose how to answer: leave a warning, call for rescue, or guide the next person to shelter.' }),
      Object.freeze({ id: 'secret-exit', label: 'It hides a secret route that only the clans are allowed to use.' }),
      Object.freeze({ id: 'stay-forever', label: 'It is a test that asks every castaway to stay and join the watch.' })
    ]),
    truth: 'The blank is an invitation, not an obligation. The islanders leave the choice to each survivor: go home, help someone else, or carry the warning forward.',
    endingLayer: 'promise'
  })
]);

export const MYSTERY_NODES = Object.freeze([
  ...[
    ['lighthouse', 'Lighthouse ruin'], ['volcano', 'Volcano rim'], ['lagoon', 'Hidden lagoon temple'],
    ['reef', 'Shipwreck reef'], ['cave', 'Sea cave'], ['waterfall', 'Waterfall'],
    ['radio', 'Summit radio mast'], ['satellite', 'Satellite-islet camp']
  ].map(([id, name]) => Object.freeze({ id: `place:${id}`, type: 'place', name })),
  ...[
    ['mzee-kito-ashwake', 'Mzee Kito'], ['mzee-bahati', 'Mzee Bahati'], ['mzee-nuru', 'Mzee Nuru'],
    ['pendo', 'Pendo'], ['juma', 'Juma']
  ].map(([id, name]) => Object.freeze({ id: `person:${id}`, type: 'person', name })),
  ...[
    ['fresnel-shutter', 'Fresnel warning shutter'], ['radio-spool', 'Soot-blackened signal spool'],
    ['mwezi-manifest', 'Mwezi rescue manifest'], ['lagoon-stone-map', 'Three-part stone map'],
    ['blank-route-plate', 'Unfinished route plate']
  ].map(([id, name]) => Object.freeze({ id: `object:${id}`, type: 'object', name })),
  ...[
    ['reef-warning', 'Two-pulse reef warning'], ['third-slack-tide', 'Third slack-water interval'],
    ['shared-watch', 'The three-clan watch'], ['first-distress', 'Earlier castaway distress call'],
    ['mwezi-loss', 'Loss of the Mwezi'], ['rescue-response', 'A rescue launch answers'],
    ['unfinished-promise', 'The next survivor’s choice']
  ].map(([id, name]) => Object.freeze({ id: `event:${id}`, type: 'event', name }))
]);

const clue = (record) => Object.freeze({
  tier: 2,
  nodeIds: Object.freeze([]),
  factIds: Object.freeze([]),
  relations: Object.freeze([]),
  learnsGlyphIds: Object.freeze([]),
  ...record,
  nodeIds: Object.freeze(record.nodeIds || []),
  factIds: Object.freeze(record.factIds || []),
  relations: Object.freeze((record.relations || []).map((relation) => Object.freeze(relation))),
  learnsGlyphIds: Object.freeze(record.learnsGlyphIds || []),
  trigger: Object.freeze(record.trigger)
});

export const MYSTERY_CLUES = Object.freeze([
  clue({
    id: 'signal-social-kito', title: 'A warning has a different rhythm', kind: 'social', tier: 1,
    sourceId: 'witness:mzee-kito:reef-code', trigger: { type: 'settler', id: 'kito-ashwake' },
    factIds: ['beacon-warning'], nodeIds: ['person:mzee-kito-ashwake', 'event:reef-warning', 'place:reef'],
    text: 'Mzee Kito points two fingers toward the water. “One low, two high means reef closed. A true SOS is three groups. We do not use this mark to call ships in.”',
    relations: [{ from: 'person:mzee-kito-ashwake', predicate: 'explains', to: 'event:reef-warning' }],
    learnsGlyphIds: ['beacon', 'reef', 'link']
  }),
  clue({
    id: 'signal-physical-lighthouse', title: 'The shutter faces the shipping lane', kind: 'physical', tier: 1,
    sourceId: 'artifact:lighthouse:fresnel-shutter', trigger: { type: 'landmark', id: 'lighthouse' },
    factIds: ['beacon-warning'], nodeIds: ['place:lighthouse', 'object:fresnel-shutter', 'place:reef'],
    text: 'A scorched plate on the broken Fresnel shutter reads “LOW—HIGH: KEEP OFF THE REEF.” The shield faces the shipping lane; the inward-facing receiver is smashed and cannot send a welcome lamp.',
    relations: [{ from: 'object:fresnel-shutter', predicate: 'warns', to: 'place:reef' }],
    learnsGlyphIds: ['reef', 'beacon']
  }),
  clue({
    id: 'signal-system-cave', title: 'The tide keeps the same count', kind: 'systemic', tier: 1,
    sourceId: 'environment:sea-cave:tide-echo', trigger: { type: 'landmark', id: 'cave' },
    factIds: ['beacon-warning'], nodeIds: ['place:cave', 'event:reef-warning', 'event:third-slack-tide'],
    text: 'As the water falls, the cave answers in a two-pulse rhythm. On the third slack-water interval the narrow cut opens. The pattern follows the tide, not a human SOS.',
    relations: [{ from: 'event:reef-warning', predicate: 'echoes', to: 'event:third-slack-tide' }],
    learnsGlyphIds: ['tide', 'wait']
  }),
  clue({
    id: 'signal-system-radio', title: 'Two signals, two bands', kind: 'systemic', tier: 1,
    sourceId: 'system:radio:band-loop', trigger: { type: 'landmark', id: 'radio' },
    factIds: ['beacon-warning'], nodeIds: ['place:radio', 'object:radio-spool', 'event:reef-warning', 'event:first-distress'],
    text: 'The mast’s old timer loops only in the tide window. Its two-pulse band is separate from the three-group SOS test. Both patterns can be heard, but they are not the same call.',
    relations: [{ from: 'object:radio-spool', predicate: 'distinguishes', to: 'event:first-distress' }],
    learnsGlyphIds: ['beacon', 'echo']
  }),
  clue({
    id: 'watch-social-bahati', title: 'No one holds the way home alone', kind: 'social', tier: 1,
    sourceId: 'witness:mzee-bahati:shared-watch', trigger: { type: 'settler', id: 'bahati-tideglass' },
    factIds: ['shared-watch'], nodeIds: ['person:mzee-bahati', 'event:shared-watch', 'place:reef', 'place:waterfall', 'place:lighthouse'],
    text: 'Bahati names each part of the watch: Tideglass reads the reef, Rainwood keeps water, and Ashwake tends the light. “No one holds the way home alone.”',
    relations: [{ from: 'person:mzee-bahati', predicate: 'describes', to: 'event:shared-watch' }],
    learnsGlyphIds: ['witness', 'shelter']
  }),
  clue({
    id: 'watch-physical-lagoon', title: 'Three marks meet at one spring', kind: 'physical', tier: 1,
    sourceId: 'artifact:lagoon:three-part-map', trigger: { type: 'landmark', id: 'lagoon' },
    factIds: ['shared-watch'], nodeIds: ['place:lagoon', 'object:lagoon-stone-map', 'event:shared-watch'],
    text: 'Three differently cut marks meet at the temple basin. Each points to the same freshwater lip; there is no clan gate or private channel.',
    relations: [{ from: 'object:lagoon-stone-map', predicate: 'joins', to: 'event:shared-watch' }],
    learnsGlyphIds: ['shelter', 'link', 'witness']
  }),
  clue({
    id: 'watch-system-waterfall', title: 'One spring feeds three camps', kind: 'systemic', tier: 1,
    sourceId: 'environment:waterfall:shared-catchment', trigger: { type: 'landmark', id: 'waterfall' },
    factIds: ['shared-watch'], nodeIds: ['place:waterfall', 'event:shared-watch', 'place:lagoon'],
    text: 'Water from the fall divides into three small catchments. Trails from all three clan territories arrive at the same shared cistern.',
    relations: [{ from: 'place:waterfall', predicate: 'feeds', to: 'event:shared-watch' }],
    learnsGlyphIds: ['shelter', 'tide']
  }),
  clue({
    id: 'watch-social-pendo', title: 'Water is left for whoever arrives', kind: 'social', tier: 2,
    sourceId: 'witness:pendo:blue-leaf-water', trigger: { type: 'settler', id: 'pendo-rainwood' },
    factIds: ['shared-watch'], nodeIds: ['person:pendo', 'event:shared-watch', 'place:waterfall'],
    text: 'Pendo shows you a blue-leaf cup tucked beside the path. “If someone washes ashore, leave water here. That rule is older than our camps.”',
    relations: [{ from: 'person:pendo', predicate: 'upholds', to: 'event:shared-watch' }],
    learnsGlyphIds: ['shelter', 'witness']
  }),
  clue({
    id: 'wreck-physical-reef', title: 'The Mwezi answered a call', kind: 'physical', tier: 2,
    sourceId: 'artifact:reef:mwezi-rescue-manifest', trigger: { type: 'landmark', id: 'reef' },
    factIds: ['mwezi-loss'], nodeIds: ['place:reef', 'object:mwezi-manifest', 'event:rescue-response', 'event:first-distress'],
    text: 'A sealed cargo slip names the hull “Mwezi Coastwatch Rescue.” Relief blankets and a shore-party lantern sit beside the line: “Answering distress flare. Reef visibility: zero.”',
    relations: [{ from: 'event:rescue-response', predicate: 'answers', to: 'event:first-distress' }],
    learnsGlyphIds: ['echo', 'route']
  }),
  clue({
    id: 'wreck-social-nuru', title: 'A warning born from grief', kind: 'social', tier: 2,
    sourceId: 'witness:mzee-nuru:mwezi-memory', trigger: { type: 'settler', id: 'nuru-rainwood' },
    factIds: ['mwezi-loss'], nodeIds: ['person:mzee-nuru', 'event:mwezi-loss', 'event:rescue-response', 'place:reef'],
    text: 'Nuru remembers the first castaway: “We lit a call for help. The Mwezi answered, but a squall hid our reef marks. We lost the crew. Afterward, we changed the light so danger could never look like harbor again.”',
    relations: [{ from: 'person:mzee-nuru', predicate: 'remembers', to: 'event:mwezi-loss' }],
    learnsGlyphIds: ['echo', 'witness']
  }),
  clue({
    id: 'wreck-system-radio-log', title: 'The order of the signals', kind: 'systemic', tier: 2,
    sourceId: 'system:radio:archived-sequence', trigger: { type: 'landmark', id: 'radio' },
    factIds: ['mwezi-loss'], nodeIds: ['place:radio', 'object:radio-spool', 'event:first-distress', 'event:mwezi-loss', 'event:reef-warning'],
    text: 'A soot-blackened receive spool holds two different sequences: an inland SOS, then—after the reef-impact mark—the low-high warning loop. The warning follows the wreck in the record; it does not precede it.',
    relations: [{ from: 'event:first-distress', predicate: 'predates', to: 'event:reef-warning' }, { from: 'event:mwezi-loss', predicate: 'changes', to: 'event:reef-warning' }],
    learnsGlyphIds: ['echo', 'beacon']
  }),
  clue({
    id: 'promise-physical-satellite', title: 'A place left for the next hand', kind: 'physical', tier: 2,
    sourceId: 'artifact:satellite:blank-route-plate', trigger: { type: 'landmark', id: 'satellite' },
    factIds: ['next-watch'], nodeIds: ['place:satellite', 'object:blank-route-plate', 'event:unfinished-promise'],
    text: 'The islet’s route plate has no clan notch. One finished path glyph ends at an empty space sized for another person’s mark.',
    relations: [{ from: 'object:blank-route-plate', predicate: 'leaves-room-for', to: 'event:unfinished-promise' }],
    learnsGlyphIds: ['route', 'witness']
  }),
  clue({
    id: 'promise-social-juma', title: 'The visitor chooses the last stroke', kind: 'social', tier: 2,
    sourceId: 'witness:juma:unfinished-mark', trigger: { type: 'settler', id: 'juma-ashwake' },
    factIds: ['next-watch'], nodeIds: ['person:juma', 'event:unfinished-promise', 'place:satellite'],
    text: 'Juma says his grandfather left the final stroke blank: “The next castaway decides what the light means to them—rescue, return, or rest.”',
    relations: [{ from: 'person:juma', predicate: 'entrusts', to: 'event:unfinished-promise' }],
    learnsGlyphIds: ['witness', 'beacon']
  }),
  clue({
    id: 'radio-waveform', title: 'A trace hidden in the mast', kind: 'systemic', tier: 2,
    sourceId: 'system:radio:spectrogram-trace', trigger: { type: 'landmark', id: 'radio' },
    factIds: ['beacon-warning'], nodeIds: ['place:radio', 'object:radio-spool', 'event:third-slack-tide'],
    text: 'A high/low tone trace repeats beneath the warning loop. Its bands follow the same timing marks cut into the cave stone.',
    relations: [{ from: 'object:radio-spool', predicate: 'echoes', to: 'event:third-slack-tide' }],
    learnsGlyphIds: ['wait', 'tide']
  }),
  clue({
    id: 'arg-decoded', title: 'The spectrogram’s message', kind: 'systemic', tier: 2,
    sourceId: 'system:radio:decoded-arg', trigger: { type: 'arg', id: 'decoded' },
    factIds: ['next-watch'], nodeIds: ['place:radio', 'object:radio-spool', 'event:third-slack-tide', 'event:unfinished-promise'],
    text: 'The hidden tone sequence resolves to “WAIT FOR THE THIRD TIDE.” The route mark is a timing instruction; it is not a command to remain on the island.',
    relations: [{ from: 'event:third-slack-tide', predicate: 'opens', to: 'event:unfinished-promise' }],
    learnsGlyphIds: ['wait', 'tide', 'route']
  }),
  clue({
    id: 'glyph-volcano-echo', title: 'A mark carried through stone', kind: 'physical', tier: 2,
    sourceId: 'artifact:volcano:echo-cut', trigger: { type: 'landmark', id: 'volcano' },
    factIds: ['mwezi-loss'], nodeIds: ['place:volcano', 'event:mwezi-loss', 'event:reef-warning'],
    text: 'A weathered cut below the rim joins the “remember” mark to the beacon mark. The groove is older than the radio mast but newer than the reef impact layer.',
    relations: [{ from: 'place:volcano', predicate: 'records', to: 'event:mwezi-loss' }],
    learnsGlyphIds: ['echo', 'link']
  }),
  clue({
    id: 'glyph-reef-route', title: 'The route mark points away from danger', kind: 'physical', tier: 2,
    sourceId: 'artifact:reef:outward-route-mark', trigger: { type: 'landmark', id: 'reef' },
    factIds: ['beacon-warning', 'shared-watch'], nodeIds: ['place:reef', 'event:reef-warning', 'event:shared-watch'],
    text: 'On the seaward stone, the route stroke turns away from the wreck and toward the calmer channel. Its paired keeper marks match the three cuts at the lagoon basin.',
    relations: [{ from: 'place:reef', predicate: 'points-away-from', to: 'event:mwezi-loss' }, { from: 'place:reef', predicate: 'connects-to', to: 'event:shared-watch' }],
    learnsGlyphIds: ['route', 'reef', 'witness']
  })
]);

export const MYSTERY_LEADS = Object.freeze([
  Object.freeze({ id: 'lead-echo-to-mast', fromClueId: 'signal-system-cave', factId: 'beacon-warning', label: 'Compare the cave’s tide-count with the mast’s repeating band.' }),
  Object.freeze({ id: 'lead-three-marks', fromClueId: 'watch-physical-lagoon', factId: 'shared-watch', label: 'Look for the same three cuts at another shared place.' }),
  Object.freeze({ id: 'lead-manifest-to-memory', fromClueId: 'wreck-physical-reef', factId: 'mwezi-loss', label: 'Ask an elder what the Mwezi was answering.' }),
  Object.freeze({ id: 'lead-open-plate', fromClueId: 'promise-physical-satellite', factId: 'next-watch', label: 'Ask the beacon keeper why the final mark is blank.' })
]);

export const MYSTERY_RED_HERRINGS = Object.freeze([
  Object.freeze({
    id: 'ghost-sos',
    surfaceClaim: 'The mast is a ghost SOS that lures ships toward the reef.',
    explanation: 'The loop is locked to the tide and carries the reef-warning code. A human SOS is a different sequence, sent only when someone chooses to call for help.',
    resolvingClueIds: Object.freeze(['signal-social-kito', 'signal-system-cave', 'signal-system-radio'])
  }),
  Object.freeze({
    id: 'clans-hide-water',
    surfaceClaim: 'The clans split the map to hide water and keep outsiders from leaving.',
    explanation: 'The three marks converge on one shared spring and the same paths are maintained for anyone who arrives. The division is shared work, not a boundary.',
    resolvingClueIds: Object.freeze(['watch-social-bahati', 'watch-physical-lagoon', 'watch-system-waterfall'])
  })
]);

export const MYSTERY_RELATION_TYPES = Object.freeze([
  Object.freeze({ id: 'supports', label: 'supports' }),
  Object.freeze({ id: 'connects-to', label: 'connects to' }),
  Object.freeze({ id: 'echoes', label: 'echoes' }),
  Object.freeze({ id: 'points-toward', label: 'points toward' }),
  Object.freeze({ id: 'contradicts', label: 'contradicts' }),
  Object.freeze({ id: 'predates', label: 'predates' })
]);

export const TIDE_GLYPHS = Object.freeze([
  Object.freeze({ id: 'tide', symbol: '∿', meaning: 'tide / water rhythm', hint: 'A moving current or the timing of water.', decodedBy: ['signal-system-cave', 'watch-system-waterfall', 'arg-decoded', 'radio-waveform'] }),
  Object.freeze({ id: 'shelter', symbol: '⌂', meaning: 'shelter / a place shared', hint: 'A roof, refuge, or place to wait safely.', decodedBy: ['watch-social-bahati', 'watch-physical-lagoon', 'watch-system-waterfall', 'watch-social-pendo'] }),
  Object.freeze({ id: 'beacon', symbol: '⟐', meaning: 'beacon / deliberate signal', hint: 'A light or a chosen call.', decodedBy: ['signal-social-kito', 'signal-physical-lighthouse', 'signal-system-radio', 'wreck-system-radio-log', 'promise-social-juma'] }),
  Object.freeze({ id: 'reef', symbol: '⟂', meaning: 'reef / hazard', hint: 'A hard boundary beneath the water.', decodedBy: ['signal-social-kito', 'signal-physical-lighthouse', 'glyph-reef-route'] }),
  Object.freeze({ id: 'route', symbol: '⌖', meaning: 'route / passage', hint: 'A path between places.', decodedBy: ['wreck-physical-reef', 'promise-physical-satellite', 'arg-decoded', 'glyph-reef-route'] }),
  Object.freeze({ id: 'wait', symbol: '⋮', meaning: 'wait / a threshold in time', hint: 'Pause for a condition to change.', decodedBy: ['signal-system-cave', 'radio-waveform', 'arg-decoded'] }),
  Object.freeze({ id: 'witness', symbol: '◉', meaning: 'keeper / witness', hint: 'A person who watches over something.', decodedBy: ['watch-social-bahati', 'watch-physical-lagoon', 'watch-social-pendo', 'promise-physical-satellite', 'promise-social-juma', 'glyph-reef-route'] }),
  Object.freeze({ id: 'echo', symbol: '⟲', meaning: 'remember / return / echo', hint: 'A pattern carried forward from an earlier event.', decodedBy: ['signal-system-radio', 'wreck-physical-reef', 'wreck-social-nuru', 'wreck-system-radio-log', 'glyph-volcano-echo'] }),
  Object.freeze({ id: 'link', symbol: '↦', meaning: 'joins / turns toward', hint: 'Connect the marks on either side.', decodedBy: ['signal-social-kito', 'watch-physical-lagoon', 'glyph-volcano-echo'] })
]);

export const GLYPH_INSCRIPTIONS = Object.freeze([
  Object.freeze({ landmarkId: 'lighthouse', code: '⟐ ↦ ⟂', glyphIds: ['beacon', 'link', 'reef'], intendedReading: 'Beacon marks reef danger.', revealBeat: 'First doubt: the light may be a warning, not a welcome.' }),
  Object.freeze({ landmarkId: 'volcano', code: '◉ ⟲ ↦ ⟐', glyphIds: ['witness', 'echo', 'link', 'beacon'], intendedReading: 'A keeper remembers the beacon.', revealBeat: 'The warning was changed by people who remember a loss.' }),
  Object.freeze({ landmarkId: 'lagoon', code: '⌂ ↦ ◉◉◉', glyphIds: ['shelter', 'link', 'witness'], intendedReading: 'One shelter, three keepers.', revealBeat: 'The map’s three marks meet at shared water.' }),
  Object.freeze({ landmarkId: 'reef', code: '⟲ ↦ ⟐ ↦ ⟂', glyphIds: ['echo', 'link', 'beacon', 'reef'], intendedReading: 'The old echo marks the beacon’s reef warning.', revealBeat: 'The wreck records a rescue that went wrong, not a trap.' }),
  Object.freeze({ landmarkId: 'cave', code: '⋮ ∿∿∿', glyphIds: ['wait', 'tide'], intendedReading: 'Wait for the third tide.', revealBeat: 'The route is safe only in a narrow tidal window.' }),
  Object.freeze({ landmarkId: 'waterfall', code: '⌂ ↦ ∿', glyphIds: ['shelter', 'link', 'tide'], intendedReading: 'Shelter is joined to water.', revealBeat: 'Fresh water is part of the shared watch.' }),
  Object.freeze({ landmarkId: 'radio', code: '⟐ ↦ ⟂ ↦ ⌖', glyphIds: ['beacon', 'link', 'reef', 'route'], intendedReading: 'The beacon warns; the route turns away.', revealBeat: 'A human SOS and the old tide loop are different signals.' }),
  Object.freeze({ landmarkId: 'satellite', code: '⌖ ↦ ⋮ ∿∿∿', glyphIds: ['route', 'link', 'wait', 'tide'], intendedReading: 'The route opens on the third tide.', revealBeat: 'The last mark is left for the next survivor to choose.' })
]);

export const LANDMARK_MYSTERY_REVEALS = Object.freeze([
  Object.freeze({ landmarkId: 'lighthouse', act: 'I · The question', emotionalBeat: 'Suspicion', reveal: 'The shutter faces the shipping lane; its receiver is broken and the plate warns about the reef.', glyph: '⟐ ↦ ⟂' }),
  Object.freeze({ landmarkId: 'volcano', act: 'II · The memory', emotionalBeat: 'Unease', reveal: 'A newer beacon cut sits over an older stone mark; someone changed the code after a loss.', glyph: '◉ ⟲ ↦ ⟐' }),
  Object.freeze({ landmarkId: 'lagoon', act: 'II · The pattern', emotionalBeat: 'Relief', reveal: 'Three different marks meet at one spring. The map is shared, not divided.', glyph: '⌂ ↦ ◉◉◉' }),
  Object.freeze({ landmarkId: 'reef', act: 'III · The twist', emotionalBeat: 'Grief, then trust', reveal: 'A rescue manifest survived the impact; its last line begins “Answering distress flare.”', glyph: '⟲ ↦ ⟐ ↦ ⟂' }),
  Object.freeze({ landmarkId: 'cave', act: 'I · The mechanism', emotionalBeat: 'Curiosity', reveal: 'The cave repeats the beacon in step with the tide, and a narrow passage opens on the third slack interval.', glyph: '⋮ ∿∿∿' }),
  Object.freeze({ landmarkId: 'waterfall', act: 'II · The promise', emotionalBeat: 'Safety', reveal: 'The same spring serves three paths; water is deliberately left for whoever arrives.', glyph: '⌂ ↦ ∿' }),
  Object.freeze({ landmarkId: 'radio', act: 'I · The signal', emotionalBeat: 'Doubt', reveal: 'The old two-pulse loop is separate from SOS. Its high/low trace carries a tide-timed instruction.', glyph: '⟐ ↦ ⟂ ↦ ⌖' }),
  Object.freeze({ landmarkId: 'satellite', act: 'IV · The choice', emotionalBeat: 'Agency', reveal: 'The last route mark is blank. The island leaves the next call in the survivor’s hands.', glyph: '⌖ ↦ ⋮ ∿∿∿' })
]);

export const ARG_HIDDEN_MESSAGE = 'WAIT FOR THE THIRD TIDE';
export const ARG_SAMPLE_RATE = 8000;
export const ARG_BIT_DURATION = 0.08;
export const ARG_TONES_HZ = Object.freeze({ zero: 625, one: 1250 });

export function normalizeMysteryJournal(journal = {}) {
  const input = journal && typeof journal === 'object' ? journal : {};
  return {
    ...DEFAULT_MYSTERY_JOURNAL,
    ...input,
    notes: typeof input.notes === 'string' ? input.notes : '',
    entries: Array.isArray(input.entries) ? input.entries : [],
    screenshots: Array.isArray(input.screenshots) ? input.screenshots : [],
    clueIds: Array.isArray(input.clueIds)
      ? [...new Set(input.clueIds.filter((id) => MYSTERY_CLUES.some((item) => item.id === id)))]
      : [],
    connections: Array.isArray(input.connections) ? input.connections : [],
    attachments: Array.isArray(input.attachments) ? input.attachments : [],
    conclusions: Array.isArray(input.conclusions) ? input.conclusions : [],
    deductionResults: Array.isArray(input.deductionResults) ? input.deductionResults : [],
    argDecoded: Boolean(input.argDecoded),
    lastEnding: ['signal', 'voyage'].includes(input.lastEnding) ? input.lastEnding : null
  };
}

export function revealMysteryClues(journal, event = {}) {
  const normalized = normalizeMysteryJournal(journal);
  if (!event?.type || !event?.id) return normalized;
  const known = new Set(normalized.clueIds);
  for (const item of MYSTERY_CLUES) {
    if (item.trigger?.type === event.type && item.trigger?.id === event.id) known.add(item.id);
  }
  return {
    ...normalized,
    clueIds: [...known],
    argDecoded: normalized.argDecoded || (event.type === 'arg' && event.id === 'decoded')
  };
}

export function migrateMysteryProgress(game = {}) {
  let journal = normalizeMysteryJournal(game.journal);
  const discovered = Array.isArray(game.discovered) ? game.discovered : [];
  const metSettlers = Array.isArray(game.metSettlers) ? game.metSettlers : [];
  for (const landmarkId of discovered) journal = revealMysteryClues(journal, { type: 'landmark', id: landmarkId });
  for (const settlerId of metSettlers) journal = revealMysteryClues(journal, { type: 'settler', id: settlerId });
  return { ...game, journal };
}

export function getVisibleMysteryContent(journal) {
  const normalized = normalizeMysteryJournal(journal);
  const known = new Set(normalized.clueIds);
  const clues = MYSTERY_CLUES.filter((item) => known.has(item.id));
  const nodeIds = new Set(clues.flatMap((item) => item.nodeIds));
  const nodes = MYSTERY_NODES.filter((item) => nodeIds.has(item.id));
  const relationships = clues.flatMap((item) => item.relations.map((relation) => ({ ...relation, clueId: item.id, userAdded: false })));
  const userRelationships = normalized.connections.filter((relation) => nodeIds.has(relation.from) && nodeIds.has(relation.to)).map((relation) => ({ ...relation, userAdded: true }));
  const leads = MYSTERY_LEADS.filter((lead) => known.has(lead.fromClueId));
  const redHerrings = MYSTERY_RED_HERRINGS.map((item) => {
    const resolved = item.resolvingClueIds.every((id) => known.has(id));
    return { ...item, resolved, visible: resolved || item.resolvingClueIds.some((id) => known.has(id)) };
  }).filter((item) => item.visible);
  const glyphs = TIDE_GLYPHS.map((glyph) => ({ ...glyph, known: glyph.decodedBy.some((id) => known.has(id)) }));
  const knownGlyphIds = new Set(glyphs.filter((glyph) => glyph.known).map((glyph) => glyph.id));
  const inscriptions = GLYPH_INSCRIPTIONS.filter((item) => normalized.clueIds.some((id) => {
    const clueRecord = MYSTERY_CLUES.find((candidate) => candidate.id === id);
    return clueRecord?.trigger?.type === 'landmark' && clueRecord.trigger.id === item.landmarkId;
  })).map((item) => {
    const unknownGlyphCount = item.glyphIds.filter((glyphId) => !knownGlyphIds.has(glyphId)).length;
    return { ...item, decoded: unknownGlyphCount === 0, unknownGlyphCount };
  });
  return { clues, nodes, relationships: [...relationships, ...userRelationships], leads, redHerrings, glyphs, inscriptions };
}

export function addMysteryConnection(journal, { from, to, relation = 'supports' } = {}) {
  const normalized = normalizeMysteryJournal(journal);
  const visible = new Set(getVisibleMysteryContent(normalized).nodes.map((item) => item.id));
  if (!visible.has(from) || !visible.has(to) || from === to || !MYSTERY_RELATION_TYPES.some((item) => item.id === relation)) {
    return { ok: false, reason: 'invalid-connection', journal: normalized };
  }
  const connection = { from, to, relation };
  const exists = normalized.connections.some((item) => item.from === from && item.to === to && item.relation === relation);
  if (exists) return { ok: false, reason: 'duplicate-connection', journal: normalized };
  return { ok: true, connection, journal: { ...normalized, connections: [...normalized.connections, connection] } };
}

export function removeMysteryConnection(journal, index) {
  const normalized = normalizeMysteryJournal(journal);
  return { ...normalized, connections: normalized.connections.filter((_, itemIndex) => itemIndex !== index) };
}

export function attachMysteryScreenshot(journal, clueId, screenshotId) {
  const normalized = normalizeMysteryJournal(journal);
  if (!normalized.clueIds.includes(clueId) || !screenshotId) return { ...normalized, attachments: normalized.attachments };
  const exists = normalized.attachments.some((item) => item.clueId === clueId && item.screenshotId === screenshotId);
  if (exists) return normalized;
  return { ...normalized, attachments: [...normalized.attachments, { clueId, screenshotId }] };
}

export function detachMysteryScreenshot(journal, clueId, screenshotId) {
  const normalized = normalizeMysteryJournal(journal);
  return {
    ...normalized,
    attachments: normalized.attachments.filter((item) => !(item.clueId === clueId && item.screenshotId === screenshotId))
  };
}

export function commitMysteryConclusion(journal, factId, choiceId) {
  const normalized = normalizeMysteryJournal(journal);
  const fact = MYSTERY_FACTS.find((item) => item.id === factId);
  if (!fact || !fact.choices.some((choice) => choice.id === choiceId)) return normalized;
  const current = normalized.conclusions.find((item) => item.factId === factId);
  if (current?.choiceId === choiceId) return normalized;
  const conclusions = normalized.conclusions.filter((item) => item.factId !== factId);
  conclusions.push({ factId, choiceId, committedAt: Date.now() });
  return { ...normalized, conclusions, deductionResults: [], deductionCheckedAt: null };
}

export function evaluateMysteryBatch(journal, minimum = MYSTERY_MIN_BATCH_SIZE) {
  const normalized = normalizeMysteryJournal(journal);
  const conclusionsByFact = new Map();
  for (const item of normalized.conclusions) {
    const valid = MYSTERY_FACTS.some((fact) => fact.id === item.factId && fact.choices.some((choice) => choice.id === item.choiceId));
    if (valid) conclusionsByFact.set(item.factId, item);
  }
  const validConclusions = [...conclusionsByFact.values()];
  if (validConclusions.length < minimum) return { eligible: false, count: validConclusions.length, minimum, results: null };
  const results = validConclusions.map((item) => {
    const fact = MYSTERY_FACTS.find((candidate) => candidate.id === item.factId);
    return {
      factId: item.factId,
      choiceId: item.choiceId,
      correct: item.choiceId === fact.correctChoiceId,
      truth: fact.truth
    };
  });
  return { eligible: true, count: validConclusions.length, minimum, correctCount: results.filter((item) => item.correct).length, results };
}

export function getEndingLayers(ending, journal) {
  const normalized = normalizeMysteryJournal(journal);
  const outcome = ending || normalized.lastEnding;
  if (!['signal', 'voyage'].includes(outcome)) return [];
  const verified = new Map(normalized.deductionResults.map((result) => [result.factId, result]));
  const base = outcome === 'signal'
    ? { id: 'escape', title: 'A signal answered', text: 'A search vessel or aircraft has seen your deliberate distress call. You keep the memory of the island—and the choice of what to tell the world.' }
    : { id: 'escape', title: 'Harbor lights', text: 'Your raft reaches the coast by a route you chose. The island is behind you, but its marks travel with you.' };
  const layers = [base];
  const addIfCorrect = (factId, layer) => { if (verified.get(factId)?.correct) layers.push(layer); };
  addIfCorrect('beacon-warning', {
    id: 'warning', title: 'The warning was never a welcome',
    text: outcome === 'signal'
      ? 'The old two-pulse code was a reef warning, not a lure. Your SOS was separate—and this time, someone could answer it safely.'
      : 'You did not follow the false light into the shoals. You read the old two-pulse code as a warning and let the tide open the route.'
  });
  addIfCorrect('shared-watch', {
    id: 'watch', title: 'Three parts of one promise',
    text: 'The clans were not guarding three exits. They were sharing reef knowledge, water, and shelter so a stranger could survive the first night.'
  });
  addIfCorrect('mwezi-loss', {
    id: 'wreck', title: 'The twist in the wreck',
    text: 'The Mwezi was a rescue launch answering an earlier castaway. Its loss made the clans rewrite the beacon; the island’s silence was grief and caution, not a plot against you.'
  });
  addIfCorrect('next-watch', {
    id: 'promise', title: 'The final mark is yours',
    text: 'The blank glyph was not a demand to stay. It left the next call to you: go home, guide another survivor, or carry the warning forward.'
  });
  return layers;
}

export function normalizeArgAnswer(value = '') {
  return String(value).normalize('NFKD').replace(/[^a-z]/gi, '').toUpperCase();
}

export function checkArgAnswer(value) {
  return normalizeArgAnswer(value) === normalizeArgAnswer(ARG_HIDDEN_MESSAGE);
}

export function encodeArgBits(message = ARG_HIDDEN_MESSAGE) {
  return [...String(message).toUpperCase()].map((character) => character.charCodeAt(0).toString(2).padStart(8, '0')).join('');
}

export function createArgSignal({ message = ARG_HIDDEN_MESSAGE, sampleRate = ARG_SAMPLE_RATE, bitDuration = ARG_BIT_DURATION } = {}) {
  const bits = encodeArgBits(message);
  const samplesPerBit = Math.max(1, Math.round(sampleRate * bitDuration));
  const samples = new Float32Array(bits.length * samplesPerBit);
  let phase = 0;
  let cursor = 0;
  for (const bit of bits) {
    const frequency = bit === '1' ? ARG_TONES_HZ.one : ARG_TONES_HZ.zero;
    const phaseStep = 2 * Math.PI * frequency / sampleRate;
    for (let index = 0; index < samplesPerBit; index += 1) {
      const edge = Math.min(1, index / 64, (samplesPerBit - index - 1) / 64);
      const envelope = Math.max(0, edge);
      samples[cursor++] = Math.sin(phase) * 0.38 * envelope;
      phase += phaseStep;
      if (phase >= 2 * Math.PI) phase -= 2 * Math.PI;
    }
  }
  return { samples, sampleRate, bitDuration, samplesPerBit, bitCount: bits.length };
}

function fftMagnitude(real, imaginary) {
  const size = real.length;
  for (let index = 1, reversed = 0; index < size; index += 1) {
    let bit = size >> 1;
    while (reversed & bit) { reversed ^= bit; bit >>= 1; }
    reversed ^= bit;
    if (index < reversed) {
      [real[index], real[reversed]] = [real[reversed], real[index]];
      [imaginary[index], imaginary[reversed]] = [imaginary[reversed], imaginary[index]];
    }
  }
  for (let length = 2; length <= size; length <<= 1) {
    const angle = -2 * Math.PI / length;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let twiddleReal = 1;
      let twiddleImaginary = 0;
      for (let offset = 0; offset < length / 2; offset += 1) {
        const even = start + offset;
        const odd = even + length / 2;
        const oddReal = real[odd] * twiddleReal - imaginary[odd] * twiddleImaginary;
        const oddImaginary = real[odd] * twiddleImaginary + imaginary[odd] * twiddleReal;
        real[odd] = real[even] - oddReal;
        imaginary[odd] = imaginary[even] - oddImaginary;
        real[even] += oddReal;
        imaginary[even] += oddImaginary;
        const nextReal = twiddleReal * stepReal - twiddleImaginary * stepImaginary;
        twiddleImaginary = twiddleReal * stepImaginary + twiddleImaginary * stepReal;
        twiddleReal = nextReal;
      }
    }
  }
  const half = size >> 1;
  const magnitude = new Float32Array(half + 1);
  for (let bin = 0; bin <= half; bin += 1) magnitude[bin] = Math.hypot(real[bin], imaginary[bin]);
  return magnitude;
}

export function computeSpectrogram(samples, sampleRate = ARG_SAMPLE_RATE, { frameSize = 512, hopSize = 128, maxFrequency = 2000, floorDb = -54 } = {}) {
  const frames = [];
  const maxBin = Math.min(frameSize / 2, Math.floor(maxFrequency / sampleRate * frameSize));
  const window = new Float32Array(frameSize);
  let windowSum = 0;
  for (let index = 0; index < frameSize; index += 1) {
    window[index] = 0.5 - 0.5 * Math.cos(2 * Math.PI * index / (frameSize - 1));
    windowSum += window[index];
  }
  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const real = new Float32Array(frameSize);
    const imaginary = new Float32Array(frameSize);
    for (let index = 0; index < frameSize; index += 1) real[index] = samples[start + index] * window[index];
    const magnitudes = fftMagnitude(real, imaginary);
    const frame = new Float32Array(maxBin + 1);
    for (let bin = 0; bin <= maxBin; bin += 1) {
      const amplitude = magnitudes[bin] * 2 / Math.max(1, windowSum);
      const db = 20 * Math.log10(amplitude + 1e-8);
      frame[bin] = Math.max(0, Math.min(1, (db - floorDb) / -floorDb));
    }
    frames.push(frame);
  }
  return { frames, sampleRate, frameSize, hopSize, maxFrequency: maxBin * sampleRate / frameSize, binCount: maxBin + 1 };
}

export function createArgSpectrogram(options = {}) {
  const signal = createArgSignal(options);
  return { signal, spectrogram: computeSpectrogram(signal.samples, signal.sampleRate, options) };
}

export function validateMysteryContent({
  facts = MYSTERY_FACTS,
  clues = MYSTERY_CLUES,
  nodes = MYSTERY_NODES,
  leads = MYSTERY_LEADS,
  redHerrings = MYSTERY_RED_HERRINGS,
  glyphs = TIDE_GLYPHS,
  inscriptions = GLYPH_INSCRIPTIONS
} = {}) {
  const errors = [];
  const uniqueIds = (items, label) => {
    const seen = new Set();
    for (const item of items) {
      if (!item?.id) { errors.push(`${label} has an item without an id.`); continue; }
      if (seen.has(item.id)) errors.push(`${label} contains duplicate id “${item.id}”.`);
      seen.add(item.id);
    }
    return seen;
  };
  const factIds = uniqueIds(facts, 'Facts');
  const clueIds = uniqueIds(clues, 'Clues');
  const nodeIds = uniqueIds(nodes, 'Nodes');
  const glyphIds = uniqueIds(glyphs, 'Glyphs');
  const knownTriggers = new Set(['landmark', 'settler', 'arg', 'milestone']);
  const knownLandmarks = new Set(['lighthouse', 'volcano', 'lagoon', 'reef', 'cave', 'waterfall', 'radio', 'satellite']);
  const knownSettlers = new Set(['bahati-tideglass', 'kito-tideglass', 'zuri-tideglass', 'nuru-rainwood', 'pendo-rainwood', 'safi-rainwood', 'kito-ashwake', 'tavi-ashwake', 'juma-ashwake']);
  const knownArgTriggers = new Set(['decoded']);
  const knownMilestones = new Set(['signal-raised']);
  const relationNames = new Set(['explains', 'warns', 'echoes', 'distinguishes', 'describes', 'joins', 'feeds', 'upholds', 'answers', 'remembers', 'predates', 'changes', 'leaves-room-for', 'entrusts', 'opens', 'records', 'points-away-from', 'connects-to']);
  const sourceFactClues = new Map(facts.map((item) => [item.id, []]));

  for (const node of nodes) {
    if (!MYSTERY_NODE_TYPES.includes(node.type)) errors.push(`Node “${node.id}” has invalid type “${node.type}”.`);
    if (!node.id.startsWith(`${node.type}:`)) errors.push(`Node “${node.id}” must be prefixed with its type (“${node.type}:”).`);
  }
  for (const fact of facts) {
    if (!Number.isInteger(fact.tier) || ![1, 2].includes(fact.tier)) errors.push(`Fact “${fact.id}” must have tier 1 or 2.`);
    if (typeof fact.mandatory !== 'boolean') errors.push(`Fact “${fact.id}” must declare whether it is mandatory.`);
    if (!fact.choices?.some((choice) => choice.id === fact.correctChoiceId)) errors.push(`Fact “${fact.id}” has no matching correct choice.`);
    if (!fact.truth) errors.push(`Fact “${fact.id}” is missing its truth/reveal text.`);
  }
  for (const item of clues) {
    if (!MYSTERY_CLUE_KINDS.includes(item.kind)) errors.push(`Clue “${item.id}” has invalid kind “${item.kind}”.`);
    if (!Number.isInteger(item.tier) || ![1, 2].includes(item.tier)) errors.push(`Clue “${item.id}” must have tier 1 or 2.`);
    if (!item.sourceId) errors.push(`Clue “${item.id}” needs an independent sourceId.`);
    if (!knownTriggers.has(item.trigger?.type) || !item.trigger?.id) errors.push(`Clue “${item.id}” has an invalid unlock trigger.`);
    if (item.trigger?.type === 'landmark' && !knownLandmarks.has(item.trigger.id)) errors.push(`Clue “${item.id}” references an unknown landmark trigger.`);
    if (item.trigger?.type === 'settler' && !knownSettlers.has(item.trigger.id)) errors.push(`Clue “${item.id}” references an unknown settler trigger.`);
    if (item.trigger?.type === 'arg' && !knownArgTriggers.has(item.trigger.id)) errors.push(`Clue “${item.id}” references an unknown ARG trigger.`);
    if (item.trigger?.type === 'milestone' && !knownMilestones.has(item.trigger.id)) errors.push(`Clue “${item.id}” references an unknown milestone trigger.`);
    if (!item.title || !item.text) errors.push(`Clue “${item.id}” needs a title and evidence text.`);
    for (const factId of item.factIds || []) {
      if (!factIds.has(factId)) errors.push(`Clue “${item.id}” references unknown fact “${factId}”.`);
      else sourceFactClues.get(factId).push(item);
    }
    for (const nodeId of item.nodeIds || []) if (!nodeIds.has(nodeId)) errors.push(`Clue “${item.id}” references unknown node “${nodeId}”.`);
    for (const relation of item.relations || []) {
      if (!nodeIds.has(relation.from) || !nodeIds.has(relation.to)) errors.push(`Clue “${item.id}” has a relationship with an unknown node.`);
      if (!relationNames.has(relation.predicate)) errors.push(`Clue “${item.id}” uses unknown relationship “${relation.predicate}”.`);
    }
    for (const glyphId of item.learnsGlyphIds || []) if (!glyphIds.has(glyphId)) errors.push(`Clue “${item.id}” teaches unknown glyph “${glyphId}”.`);
  }
  for (const fact of facts) {
    const evidence = sourceFactClues.get(fact.id) || [];
    const independentSources = new Set(evidence.map((item) => item.sourceId).filter(Boolean));
    const kinds = new Set(evidence.map((item) => item.kind));
    if (independentSources.size < 3) errors.push(`Fact “${fact.id}” has ${independentSources.size} independent clue sources; at least 3 are required.`);
    for (const kind of MYSTERY_CLUE_KINDS) if (!kinds.has(kind)) errors.push(`Fact “${fact.id}” is missing a ${kind} clue.`);
    if (fact.tier === 1 && !evidence.some((item) => item.tier === 1)) errors.push(`Tier-1 fact “${fact.id}” has no tier-1 clue.`);
  }
  for (const lead of leads) {
    if (!clueIds.has(lead.fromClueId)) errors.push(`Lead “${lead.id}” references unknown clue “${lead.fromClueId}”.`);
    if (!factIds.has(lead.factId)) errors.push(`Lead “${lead.id}” references unknown fact “${lead.factId}”.`);
  }
  for (const redHerring of redHerrings) {
    if (!redHerring.surfaceClaim || !redHerring.explanation) errors.push(`Red herring “${redHerring.id}” needs both a surface claim and an explanation.`);
    if (!redHerring.resolvingClueIds?.length) errors.push(`Red herring “${redHerring.id}” must list resolving clues.`);
    for (const clueId of redHerring.resolvingClueIds || []) if (!clueIds.has(clueId)) errors.push(`Red herring “${redHerring.id}” references unknown resolving clue “${clueId}”.`);
  }
  for (const inscription of inscriptions) {
    if (!knownLandmarks.has(inscription.landmarkId)) errors.push(`Glyph inscription references unknown landmark “${inscription.landmarkId}”.`);
    if (!inscription.code || !inscription.intendedReading) errors.push(`Glyph inscription at “${inscription.landmarkId}” needs a code and intended reading.`);
    for (const glyphId of inscription.glyphIds || []) if (!glyphIds.has(glyphId)) errors.push(`Glyph inscription at “${inscription.landmarkId}” references unknown glyph “${glyphId}”.`);
  }
  const allClueIds = new Set(clues.map((item) => item.id));
  for (const glyph of glyphs) for (const clueId of glyph.decodedBy || []) if (!allClueIds.has(clueId)) errors.push(`Glyph “${glyph.id}” references unknown decoding clue “${clueId}”.`);

  return { valid: errors.length === 0, errors, factCount: facts.length, clueCount: clues.length, nodeCount: nodes.length };
}
