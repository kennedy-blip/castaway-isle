# Castaway Isle — Mystery Spine (Track 3)

## Narrative promise

The player wakes on an island whose lighthouse and summit mast repeat a strange two-pulse signal. Settlers answer questions obliquely, three clans preserve different pieces of an old route, and an earlier ship lies beyond the reef. The mystery asks: **Did the islanders lure the player’s ship, and why will they not simply call for rescue?**

The tone is wary but humane. The player is allowed to suspect a trap; the evidence eventually points to grief, shared responsibility, and a choice rather than a villain. The mystery never blocks survival, rescue, or the raft voyage. Its required truths are discoverable without solving the optional spectrogram or finding every landmark.

## Canonical truth, written backwards from the twist

1. **Twist — the Mwezi was a rescue launch.** Before the player arrived, another castaway sent a genuine distress call. The Coastwatch launch *Mwezi* answered, but a squall hid the reef marks and the crew was lost. Its manifest, the elders’ memory, and the mast’s archived sequence agree on that order.
2. **The warning was changed after the loss.** The old light now uses a tide-locked two-pulse reef warning, distinct from a human SOS. Its code marks danger and a safe passage window; it is not a welcome or a lure.
3. **The clans keep one shared watch.** Tideglass reads the reef, Rainwood tends water and shelter, and Ashwake maintains the beacon. Their division of labor makes the route safer for anyone who washes ashore. The clans’ restraint is caution after a rescue tragedy, not an attempt to imprison the player.
4. **The optional promise belongs to the next survivor.** A blank mark at the satellite-islet camp leaves the next signal in the player’s hands. Leaving, asking to be rescued, or helping a future survivor are all valid choices.

The central twist recontextualizes the reef wreck, the beacon, the elders’ guarded language, and the player’s own rescue signal. It does not recast the current rescue as unsafe: the player’s deliberate SOS is a separate call and can be answered by the existing simulation.

## Reveal map across the eight landmarks

The order below is a story order, not a required traversal order. Every landmark has a distinct beat, an evidence source, and a glyph plate. The clue triggers are implemented in `src/lib/engines/mystery.js`; the journal adds clues when a landmark is discovered or a settler is first met.

| Landmark | Act / emotional beat | Reveal and playable evidence | Mystery role |
| --- | --- | --- | --- |
| Lighthouse ruin | I · suspicion | The shutter faces the shipping lane; its broken receiver cannot send an inward welcome. The scorched “LOW—HIGH: KEEP OFF THE REEF” plate is physical tier-1 evidence. | Makes the beacon’s purpose questionable rather than immediately explaining it. |
| Volcano rim | II · unease | A weathered “remember / beacon” cut lies between the reef impact layer and the newer mast. The order implies that someone changed the code after a loss. | Adds chronology and grief; optional corroboration for the Mwezi twist. |
| Hidden lagoon temple | II · relief | Three different marks meet at one freshwater lip, with no clan gate. Bahati’s social testimony and the water system independently point to a shared watch. | Shows that the map is divided by work, not ownership. |
| Shipwreck reef | III · grief, then trust | The *Mwezi Coastwatch Rescue* manifest records an answered distress flare and relief cargo. Nuru’s account and the mast archive establish that the warning followed the wreck. | Mandatory twist: the wreck is a failed rescue, not proof of a trap. |
| Sea cave | I · curiosity | The two-pulse echo follows the tide; the narrow cut opens on the third slack-water interval. | Systemic tier-1 evidence for the warning code; supports route deduction. |
| Waterfall | II · safety | One spring feeds three catchments and the clan trails meet at a shared cistern; Pendo describes leaving water for anyone who arrives. | Systemic and social evidence for the clans’ care. |
| Summit radio mast | I · doubt | The old tide loop and a deliberate three-group SOS occupy different bands. The mast holds the optional high/low spectrogram trace and the post-wreck archive. | Connects the player’s SOS to the old code without conflating them. Opens the optional ARG. |
| Satellite-islet camp | IV · agency | The route plate leaves room for another mark; Juma says the next castaway chooses what the light means. | Optional emotional resolution: the player inherits a choice, not an obligation. |

### Mandatory vs optional mysteries

- **Mandatory core (three facts):** `beacon-warning`, `shared-watch`, and `mwezi-loss`. All can be solved from the social, physical, and systemic clues already available in the island. The tier-2 Mwezi twist is the payoff, not a prerequisite for either escape ending.
- **Optional layer:** `next-watch` and the spectrogram trace. The satellite plate, Juma’s testimony, and a decoded tone give a deeper reading of the open ending. The ARG is never required to unlock the signal or voyage ending.

## Content model and validation

`src/lib/engines/mystery.js` is the typed content source. A fact has an ID, tier, mandatory flag, prompt, choices, correct choice ID, truth text, and ending layer. A clue has an ID, `kind` (`social`, `physical`, or `systemic`), tier, unique `sourceId`, unlock trigger, fact IDs, typed node IDs, relationships, and any glyphs it teaches.

Nodes use the required type prefixes: `place:`, `person:`, `event:`, and `object:`. Built-in relationships are evidence-backed; players can add their own editable links between visible nodes. Existing journal notes, timeline entries, and screenshot blobs remain intact. Screenshot attachments are stored as journal links to screenshot IDs. Old saves are normalized on load and already-discovered landmarks/met settlers are migrated into clue IDs; save export/import and the IndexedDB journal record retain the new fields.

Run `npm run validate:mystery` to validate content. Both browser and Capacitor builds run the validator first. It rejects unknown references and malformed triggers, requires at least three unique evidence sources per fact, checks that all three clue kinds are represented for each fact, requires a tier-1 clue for every tier-1 fact, and validates leads, red-herring explanations, node references, and glyph references.

The mystery journal keeps answer correctness sealed until **three distinct conclusions** are committed and the player explicitly checks a batch. Changing a committed answer clears that batch’s verdicts. This is enforced in the engine, not just the component state.

## Leads and red herrings

- **Ghost SOS:** The repeating mast is easy to read as a ghost call meant to lure ships. The tide-locked cave rhythm, the different SOS band, and Kito’s distinction resolve it as a reef warning.
- **Hidden water:** Three clans and separated map pieces can look like territorial control. The lagoon’s converging marks, the shared catchment, and Bahati’s account explain the division as mutual aid.
- **Active leads:** Compare the cave count with the radio loop; match the lagoon’s three marks elsewhere; ask an elder who the Mwezi answered; ask Juma about the blank route plate. The journal shows leads when their originating clue is found and calls a red herring “explained” only after every resolving clue is present.

## Hidden glyph language — Tide Marks

The eight landmark inscriptions share one small, compositional script:

| Sign | Meaning |
| --- | --- |
| `∿` | Tide / water rhythm |
| `⌂` | Shelter / shared place |
| `⟐` | Beacon / deliberate signal |
| `⟂` | Reef / hazard |
| `⌖` | Route / passage |
| `⋮` | Wait / a time threshold |
| `◉` | Keeper / witness |
| `⟲` | Remember / return / echo |
| `↦` | Joins / turns toward |

Read from land toward water, left to right. The first sign names the subject; following signs qualify it. Repetition is countable: `∿∿∿` means the third tide. For example, `⟐ ↦ ⟂` means the beacon marks reef danger; `⋮ ∿∿∿` means wait for the third tide; `⌂ ↦ ◉◉◉` means one shelter kept by three watchers. The journal reveals glyph glosses through found clues rather than showing the full key at the start.

## Spectrogram ARG

The radio trace is an optional, deterministic FSK signal synthesized in `mystery.js` and rendered as a real short-time Fourier spectrogram in the journal. At 8 kHz, 625 Hz encodes `0`, 1,250 Hz encodes `1`, and each byte is eight-bit ASCII. The hidden message is **WAIT FOR THE THIRD TIDE**. Players can inspect the bands, listen to the trace, and submit the phrase; a correct decode adds an optional systemic clue to the web. Unsupported audio playback does not prevent visual decoding.

## Layered endings

The engine keeps existing ending IDs (`signal`, `voyage`, and `death`) unchanged. Signal rescue and the 5.5 km raft voyage still resolve as before. The ending presentation adds only those story layers supported by batch-confirmed conclusions. The last rescue/voyage is also retained as a journal memory so players can revisit its layers after continuing:

- Correct `beacon-warning` reframes the two-pulse loop as a warning, with distinct wording for the rescue and voyage paths.
- Correct `shared-watch` reveals the three clans’ mutual-aid roles.
- Correct `mwezi-loss` is the twist: the wreck was a rescue responding to a castaway, and the later silence came from grief and caution.
- Correct optional `next-watch` leaves the final signal choice with the player.

Hardcore death behavior is unchanged and still retains the journal/export route.
