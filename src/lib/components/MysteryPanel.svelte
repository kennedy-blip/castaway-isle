<script>
  import { onMount, onDestroy } from 'svelte';
  import { gameState } from '#stores/game';
  import { recordRetentionEvent } from '#engines/retentionRuntime.js';
  import {
    ARG_HIDDEN_MESSAGE,
    ARG_SAMPLE_RATE,
    ARG_TONES_HZ,
    MYSTERY_CLUES,
    MYSTERY_FACTS,
    MYSTERY_MIN_BATCH_SIZE,
    MYSTERY_NODES,
    MYSTERY_NODE_TYPES,
    MYSTERY_RELATION_TYPES,
    TIDE_GLYPHS,
    addMysteryConnection,
    attachMysteryScreenshot,
    checkArgAnswer,
    commitMysteryConclusion,
    createArgSignal,
    createArgSpectrogram,
    detachMysteryScreenshot,
    evaluateMysteryBatch,
    getVisibleMysteryContent,
    normalizeMysteryJournal,
    removeMysteryConnection,
    revealMysteryClues
  } from '#engines/mystery.js';

  export let screenshots = [];
  export let screenshotUrls = [];

  let pane = 'web';
  let message = '';
  let selectedChoices = {};
  let selectedScreenshots = {};
  let connectionFrom = '';
  let connectionTo = '';
  let connectionRelation = 'supports';
  let connectionMessage = '';
  let argAnswer = '';
  let argMessage = '';
  let spectrogramCanvas;
  let drawnSpectrogramCanvas = null;
  let argTrace = null;
  let audioContext;
  let audioSource;
  let audioPlaying = false;

  $: journal = normalizeMysteryJournal($gameState.journal);
  $: mysteryContent = getVisibleMysteryContent(journal);
  $: visibleClues = mysteryContent.clues;
  $: visibleNodes = mysteryContent.nodes;
  $: userConnections = journal.connections.map((connection, index) => ({ ...connection, index }))
    .filter((connection) => visibleNodes.some((node) => node.id === connection.from) && visibleNodes.some((node) => node.id === connection.to));
  $: visibleClueCount = journal.clueIds.length;
  $: clueProgress = `${visibleClueCount} of ${MYSTERY_CLUES.length} evidence fragments`;
  $: committedByFact = new Map(journal.conclusions.map((item) => [item.factId, item]));
  $: resultsByFact = new Map(journal.deductionResults.map((item) => [item.factId, item]));
  $: committedCount = new Set(journal.conclusions.filter((item) => MYSTERY_FACTS.some((fact) => fact.id === item.factId)).map((item) => item.factId)).size;
  $: canCheckBatch = committedCount >= MYSTERY_MIN_BATCH_SIZE;
  $: screenshotRecords = (screenshots || []).map((shot, index) => ({
    ...shot,
    screenshotId: shot.id || `legacy-${shot.landmark || 'island'}-${shot.createdAt || index}`,
    url: screenshotUrls?.[index]
  }));
  $: radioFound = journal.clueIds.includes('radio-waveform');
  $: knownGlyphCount = mysteryContent.glyphs.filter((glyph) => glyph.known).length;
  $: if (pane === 'echo' && radioFound && spectrogramCanvas && argTrace) requestAnimationFrame(drawSpectrogram);

  const typeLabels = { place: 'Places', person: 'People', event: 'Events', object: 'Objects' };
  const kindLabels = { social: 'Social', physical: 'Physical', systemic: 'Systemic' };
  const kindIcons = { social: '◉', physical: '⌖', systemic: '∿' };
  const relationLabels = Object.fromEntries(MYSTERY_RELATION_TYPES.map((item) => [item.id, item.label]));
  const puzzleHint = `Two tones: ${ARG_TONES_HZ.zero} Hz = 0, ${ARG_TONES_HZ.one} Hz = 1. Read each group of eight bits as ASCII.`;

  function openPane(nextPane) {
    pane = nextPane;
    if (nextPane === 'echo') requestAnimationFrame(drawSpectrogram);
  }

  function sourceName(id) { return MYSTERY_NODES.find((node) => node.id === id)?.name || id; }
  function displayRelation(relation) { return relationLabels[relation] || relation.replaceAll('-', ' '); }
  function chosenValue(fact) { return selectedChoices[fact.id] || committedByFact.get(fact.id)?.choiceId || ''; }
  function chooseConclusion(factId, choiceId) {
    selectedChoices = { ...selectedChoices, [factId]: choiceId };
    message = '';
  }
  function commitConclusion(factId) {
    const choiceId = chosenValue(MYSTERY_FACTS.find((fact) => fact.id === factId));
    if (!choiceId) { message = 'Choose an explanation before committing it.'; return; }
    gameState.update((state) => ({
      ...state,
      journal: commitMysteryConclusion(state.journal, factId, choiceId)
    }));
    message = 'Conclusion committed. Its verdict stays sealed until you check a batch of at least three.';
  }
  function checkBatch() {
    const evaluation = evaluateMysteryBatch(journal);
    if (!evaluation.eligible) {
      message = `Commit at least ${evaluation.minimum} different conclusions before checking. No answers have been evaluated.`;
      return;
    }
    gameState.update((state) => {
      const latest = evaluateMysteryBatch(state.journal);
      if (!latest.eligible) return state;
      const normalized = normalizeMysteryJournal(state.journal);
      return {
        ...state,
        journal: { ...normalized, deductionResults: latest.results, deductionCheckedAt: Date.now() }
      };
    });
    message = `Batch checked: ${evaluation.correctCount} of ${evaluation.count} conclusions supported by the evidence.`;
  }

  function setSelectedScreenshot(clueId, event) {
    selectedScreenshots = { ...selectedScreenshots, [clueId]: event.currentTarget.value };
  }
  function attachScreenshot(clueId) {
    const screenshotId = selectedScreenshots[clueId];
    if (!screenshotId) return;
    gameState.update((state) => ({
      ...state,
      journal: attachMysteryScreenshot(state.journal, clueId, screenshotId)
    }));
    message = 'Screenshot attached to this clue.';
  }
  function detachScreenshot(clueId, screenshotId) {
    gameState.update((state) => {
      return { ...state, journal: detachMysteryScreenshot(state.journal, clueId, screenshotId) };
    });
  }
  function attachedScreenshots(clueId) {
    return journal.attachments
      .filter((attachment) => attachment.clueId === clueId)
      .map((attachment) => ({ attachment, shot: screenshotRecords.find((record) => record.screenshotId === attachment.screenshotId) }))
      .filter((item) => item.shot);
  }

  function updateConnection(which, event) {
    if (which === 'from') connectionFrom = event.currentTarget.value;
    else if (which === 'to') connectionTo = event.currentTarget.value;
    else connectionRelation = event.currentTarget.value;
    connectionMessage = '';
  }
  function addConnection() {
    let result;
    gameState.update((state) => {
      result = addMysteryConnection(state.journal, { from: connectionFrom, to: connectionTo, relation: connectionRelation });
      return result.ok ? { ...state, journal: result.journal } : state;
    });
    connectionMessage = result?.ok ? 'Connection added to your clue web.'
      : result?.reason === 'duplicate-connection' ? 'That connection is already in your web.'
        : 'Choose two different discovered nodes and a relationship.';
  }
  function deleteConnection(index) {
    gameState.update((state) => ({ ...state, journal: removeMysteryConnection(state.journal, index) }));
  }

  function submitArgAnswer() {
    if (!radioFound) return;
    if (!checkArgAnswer(argAnswer)) {
      argMessage = 'The trace is still unread. Check the tone bands and the eight-bit groups.';
      return;
    }
    gameState.update((state) => ({
      ...state,
      journal: revealMysteryClues(state.journal, { type: 'arg', id: 'decoded' })
    }));
    recordRetentionEvent('clue', { clueId: 'arg-decoded' });
    argMessage = `Decoded: ${ARG_HIDDEN_MESSAGE}. The new clue is now in your web.`;
  }

  function drawSpectrogram() {
    if (!spectrogramCanvas || !argTrace || drawnSpectrogramCanvas === spectrogramCanvas) return;
    const context = spectrogramCanvas.getContext('2d');
    if (!context) return;
    const width = spectrogramCanvas.width;
    const height = spectrogramCanvas.height;
    const frames = argTrace.spectrogram.frames;
    const bins = argTrace.spectrogram.binCount;
    const image = context.createImageData(width, height);
    for (let x = 0; x < width; x += 1) {
      const frame = frames[Math.min(frames.length - 1, Math.floor(x / width * frames.length))];
      for (let y = 0; y < height; y += 1) {
        const bin = Math.min(bins - 1, Math.floor((1 - y / height) * bins));
        const value = frame?.[bin] || 0;
        const index = (y * width + x) * 4;
        const glow = Math.max(0, Math.min(1, (value - 0.12) / 0.82));
        image.data[index] = Math.round(6 + glow * 104);
        image.data[index + 1] = Math.round(19 + glow * 205);
        image.data[index + 2] = Math.round(27 + glow * 147);
        image.data[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    drawnSpectrogramCanvas = spectrogramCanvas;
  }

  async function playTrace() {
    if (audioSource) {
      try { audioSource.stop(); } catch { /* Source may already have ended. */ }
      audioSource = null;
      audioPlaying = false;
      return;
    }
    const AudioContextConstructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextConstructor) { argMessage = 'Audio playback is not available in this browser; the spectrogram can still be decoded.'; return; }
    try {
      audioContext ||= new AudioContextConstructor();
      await audioContext.resume();
      const sampleRate = audioContext.sampleRate || ARG_SAMPLE_RATE;
      const signal = createArgSignal({ sampleRate });
      const buffer = audioContext.createBuffer(1, signal.samples.length, signal.sampleRate);
      buffer.copyToChannel(signal.samples, 0);
      audioSource = audioContext.createBufferSource();
      audioSource.buffer = buffer;
      audioSource.connect(audioContext.destination);
      audioSource.onended = () => { audioSource = null; audioPlaying = false; };
      audioPlaying = true;
      audioSource.start();
    } catch (error) {
      audioPlaying = false;
      argMessage = `Could not play the trace: ${error.message}`;
    }
  }

  onMount(() => {
    argTrace = createArgSpectrogram();
    if (pane === 'echo') requestAnimationFrame(drawSpectrogram);
  });
  onDestroy(() => {
    try { audioSource?.stop(); } catch { /* Source may already have ended. */ }
    audioContext?.close?.();
  });
</script>

<section class="mystery-panel" aria-label="Island mystery journal">
  <div class="mystery-intro">
    <div><small class="eyebrow">THE ISLAND’S UNFINISHED STORY</small><h3>Follow the marks. Keep your own counsel.</h3></div>
    <span class="evidence-count">{clueProgress}</span>
  </div>
  <p class="mystery-copy">Evidence is grouped by source, not by answer. Link places, people, events, and objects; your notes and screenshot attachments are saved with the island.</p>

  <div class="mystery-subtabs" role="tablist" aria-label="Mystery journal sections">
    <button class:active={pane === 'web'} role="tab" aria-selected={pane === 'web'} on:click={() => openPane('web')}>Clue web</button>
    <button class:active={pane === 'deductions'} role="tab" aria-selected={pane === 'deductions'} on:click={() => openPane('deductions')}>Conclusions</button>
    <button class:active={pane === 'echo'} role="tab" aria-selected={pane === 'echo'} on:click={() => openPane('echo')}>Glyphs & echo</button>
  </div>

  {#if pane === 'web'}
    {#if visibleClues.length === 0}
      <div class="empty-mystery"><span>⌖</span><b>No evidence indexed yet</b><p>Explore the eight landmarks and speak with the settlers. The first fragments are at the lighthouse, cave, summit mast, lagoon, and waterfall.</p></div>
    {:else}
      <div class="node-summary">
        <div><small>VISIBLE NODES</small><b>{visibleNodes.length}</b></div>
        <div><small>RELATIONSHIPS</small><b>{mysteryContent.relationships.length}</b></div>
        <div><small>OPEN LEADS</small><b>{mysteryContent.leads.length}</b></div>
      </div>

      <div class="node-groups">
        {#each MYSTERY_NODE_TYPES as nodeType}
          {@const nodesOfType = visibleNodes.filter((node) => node.type === nodeType)}
          {#if nodesOfType.length}
            <section class="node-group">
              <small class="eyebrow">{typeLabels[nodeType]}</small>
              <div class="node-chips">{#each nodesOfType as node}<span class={`node-chip ${nodeType}`}><i>{nodeType === 'place' ? '⌖' : nodeType === 'person' ? '◉' : nodeType === 'event' ? '∿' : '◈'}</i>{node.name}</span>{/each}</div>
            </section>
          {/if}
        {/each}
      </div>

      {#if mysteryContent.relationships.length}
        <section class="relationship-section">
          <div class="section-heading"><small class="eyebrow">THREADS BETWEEN THE CLUES</small><span>{mysteryContent.relationships.length} links</span></div>
          <div class="relationship-list">
            {#each mysteryContent.relationships as relationship}
              <div class="relationship-row"><b>{sourceName(relationship.from)}</b><i>{displayRelation(relationship.predicate || relationship.relation)}</i><b>{sourceName(relationship.to)}</b>{#if relationship.userAdded}<small>YOUR LINK</small>{/if}</div>
            {/each}
          </div>
        </section>
      {/if}

      <section class="add-link-card">
        <div><small class="eyebrow">ADD YOUR OWN CONNECTION</small><p>Connect two discovered nodes. Your interpretation remains editable.</p></div>
        <div class="link-form">
          <label><span>From</span><select value={connectionFrom} on:change={(event) => updateConnection('from', event)}><option value="">Choose a node</option>{#each visibleNodes as node}<option value={node.id}>{node.name}</option>{/each}</select></label>
          <label><span>Relationship</span><select value={connectionRelation} on:change={(event) => updateConnection('relation', event)}>{#each MYSTERY_RELATION_TYPES as relation}<option value={relation.id}>{relation.label}</option>{/each}</select></label>
          <label><span>To</span><select value={connectionTo} on:change={(event) => updateConnection('to', event)}><option value="">Choose a node</option>{#each visibleNodes as node}<option value={node.id}>{node.name}</option>{/each}</select></label>
          <button class="small-action" disabled={!visibleNodes.length} on:click={addConnection}>Add link</button>
        </div>
        {#if connectionMessage}<small class="form-message">{connectionMessage}</small>{/if}
        {#if userConnections.length}<div class="user-link-list">{#each userConnections as connection}<div><span>{sourceName(connection.from)} <i>{displayRelation(connection.relation)}</i> {sourceName(connection.to)}</span><button aria-label="Remove your clue connection" on:click={() => deleteConnection(connection.index)}>×</button></div>{/each}</div>{/if}
      </section>

      <div class="clue-list">
        {#each visibleClues as clue}
          <article class="clue-card">
            <header><span class={`kind-tag ${clue.kind}`}><i>{kindIcons[clue.kind]}</i>{kindLabels[clue.kind]}</span><span class="tier-tag">TIER {clue.tier}</span></header>
            <h4>{clue.title}</h4><p>{clue.text}</p>
            <div class="clue-nodes">{#each clue.nodeIds as nodeId}<span>{sourceName(nodeId)}</span>{/each}</div>
            {#each clue.relations as relation}<div class="clue-relation"><b>{sourceName(relation.from)}</b><i>{displayRelation(relation.predicate)}</i><b>{sourceName(relation.to)}</b></div>{/each}
            {#if mysteryContent.leads.filter((lead) => lead.fromClueId === clue.id).length}
              <div class="lead-list">{#each mysteryContent.leads.filter((lead) => lead.fromClueId === clue.id) as lead}<small><i>LEAD</i>{lead.label}</small>{/each}</div>
            {/if}
            <div class="attachment-tools">
              {#if screenshotRecords.length}
                <select aria-label={`Choose a screenshot to attach to ${clue.title}`} value={selectedScreenshots[clue.id] || ''} on:change={(event) => setSelectedScreenshot(clue.id, event)}><option value="">Attach a screenshot…</option>{#each screenshotRecords as shot}<option value={shot.screenshotId}>{shot.landmark || 'Island'} · day {shot.day ?? '?'}</option>{/each}</select>
                <button class="small-action" disabled={!selectedScreenshots[clue.id]} on:click={() => attachScreenshot(clue.id)}>Attach</button>
              {:else}
                <small>Discover landmarks to add screenshot attachments.</small>
              {/if}
            </div>
            {#if attachedScreenshots(clue.id).length}
              <div class="attached-shots">{#each attachedScreenshots(clue.id) as attachment}<figure><img src={attachment.shot.url} alt={`Attached island screenshot from ${attachment.shot.landmark || 'the island'}`} /><figcaption>{attachment.shot.landmark || 'Island'} · day {attachment.shot.day ?? '?'}<button aria-label="Remove screenshot attachment" on:click={() => detachScreenshot(clue.id, attachment.shot.screenshotId)}>×</button></figcaption></figure>{/each}</div>
            {/if}
          </article>
        {/each}
      </div>

      {#if mysteryContent.redHerrings.length}
        <section class="lead-section"><div class="section-heading"><small class="eyebrow">UNRESOLVED LEADS</small><span>Read against the evidence</span></div>{#each mysteryContent.redHerrings as item}<article class:resolved={item.resolved} class="red-herring"><small>{item.resolved ? 'EXPLAINED RED HERRING' : 'UNRESOLVED HYPOTHESIS'}</small><b>{item.surfaceClaim}</b>{#if item.resolved}<p>{item.explanation}</p>{/if}</article>{/each}</section>
      {/if}
    {/if}

  {:else if pane === 'deductions'}
    <section class="batch-gate">
      <div><small class="eyebrow">BLIND BATCH CHECK</small><b>{committedCount} / {MYSTERY_MIN_BATCH_SIZE} conclusions committed</b><p>Commit at least three different conclusions before the journal confirms any answer. Changing a committed answer seals the verdicts again.</p></div>
      <button class="primary-button" disabled={!canCheckBatch} on:click={checkBatch}>Check batch</button>
    </section>
    {#if journal.deductionResults.length}<div class="batch-result"><b>{journal.deductionResults.filter((item) => item.correct).length} of {journal.deductionResults.length} conclusions supported</b><small>Each verdict below was revealed only after the batch threshold.</small></div>{/if}
    <div class="deduction-list">
      {#each MYSTERY_FACTS as fact}
        {@const committed = committedByFact.get(fact.id)}
        {@const result = resultsByFact.get(fact.id)}
        <article class:mandatory={fact.mandatory} class="deduction-card">
          <header><span>{fact.mandatory ? 'CORE MYSTERY' : 'OPTIONAL LAYER'}</span><small>TIER {fact.tier}</small></header>
          <h4>{fact.title}</h4><p>{fact.prompt}</p>
          <fieldset><legend>Choose the explanation best supported by the evidence</legend>
            {#each fact.choices as choice}
              <label class:chosen={chosenValue(fact) === choice.id}><input type="radio" name={`fact-${fact.id}`} checked={chosenValue(fact) === choice.id} on:change={() => chooseConclusion(fact.id, choice.id)} /><span>{choice.label}</span></label>
            {/each}
          </fieldset>
          <div class="commit-row"><small>{committed ? 'COMMITTED' : 'NOT COMMITTED'}{committed?.committedAt ? ` · ${new Date(committed.committedAt).toLocaleDateString()}` : ''}</small><button class="small-action" on:click={() => commitConclusion(fact.id)}>{committed ? 'Commit / update' : 'Commit conclusion'}</button></div>
          {#if result}<div class:correct={result.correct} class="verdict"><b>{result.correct ? 'SUPPORTED' : 'NOT SUPPORTED'}</b><p>{result.truth}</p></div>{/if}
        </article>
      {/each}
    </div>
    {#if message}<div class="panel-message" role="status">{message}</div>{/if}

  {:else}
    <section class="glyph-section">
      <div class="glyph-head"><div><small class="eyebrow">THE TIDE-MARK SCRIPT</small><h4>{knownGlyphCount} of {TIDE_GLYPHS.length} signs understood</h4></div><span>Left → right</span></div>
      <p>Marks are read from land toward water. The first sign names the subject; later signs qualify it. Repeated signs can count: three tide marks mean the third tide.</p>
      <div class="glyph-key">{#each mysteryContent.glyphs as glyph}<div class:known={glyph.known} class="glyph-token"><b>{glyph.symbol}</b><span>{glyph.known ? glyph.meaning : 'Unknown mark'}</span>{#if !glyph.known}<small>{glyph.hint}</small>{/if}</div>{/each}</div>
      <div class="inscription-list">
        {#if !mysteryContent.inscriptions.length}<div class="empty-mystery compact"><span>⌖</span><b>No glyph plates found</b><p>Each landmark preserves one short inscription. Find the place to add its mark to this page.</p></div>{/if}
        {#each mysteryContent.inscriptions as inscription}<article><div><small>{inscription.landmark.toUpperCase()} · FIELD GLYPH</small><b>{inscription.code}</b></div>{#if inscription.decoded}<span>{inscription.intendedReading}</span>{:else}<span>{inscription.unknownGlyphCount} sign{inscription.unknownGlyphCount === 1 ? '' : 's'} remain unread.</span>{/if}</article>{/each}
      </div>
    </section>

    <section class="arg-section">
      <div class="glyph-head"><div><small class="eyebrow">SPECTROGRAM ARG · OPTIONAL</small><h4>Listen for the tide in the mast</h4></div><span>{radioFound ? 'TRACE FOUND' : 'LOCKED'}</span></div>
      {#if radioFound}
        <p class="arg-intro">A hidden high/low tone trace is preserved in the summit mast. Inspect its frequency bands, play the audio, and enter the decoded phrase to index the final clue.</p>
        <div class="spectrogram-wrap" role="img" aria-label="Frequency spectrogram of the hidden radio trace"><canvas bind:this={spectrogramCanvas} width="960" height="250" aria-hidden="true"></canvas><div class="spectrogram-axis"><span>2,000 Hz</span><span>0 Hz</span><span>0 s</span><span>TIME →</span></div></div>
        <details class="arg-hint"><summary>How to read this trace</summary><p>{puzzleHint} The horizontal bands mark the tones; the narrow bright lines show the active bit windows.</p></details>
        <div class="arg-controls"><button class="soft-button" on:click={playTrace}>{audioPlaying ? 'Stop audio' : 'Play hidden trace'}</button><label for="arg-answer">Decoded phrase</label><div><input id="arg-answer" bind:value={argAnswer} placeholder="Enter the phrase" disabled={journal.argDecoded} /><button class="primary-button" on:click={submitArgAnswer} disabled={journal.argDecoded}>{journal.argDecoded ? 'Decoded' : 'Submit'}</button></div></div>
        {#if argMessage}<div class="panel-message" role="status">{argMessage}</div>{/if}
      {:else}
        <div class="locked-trace"><span>⌁</span><p>The trace appears after you discover the Summit radio mast. Its signal is separate from the ordinary SOS action.</p></div>
      {/if}
    </section>
  {/if}
</section>

<style>
  .mystery-panel{display:flex;flex-direction:column;gap:11px;color:var(--ink)}
  .mystery-intro{display:flex;align-items:flex-end;justify-content:space-between;gap:10px}.mystery-intro h3{font-family:var(--font-display);font-size:14px;line-height:1.2;margin:4px 0 0;letter-spacing:-.025em}.evidence-count{flex:none;font-family:'DM Mono',monospace;font-size:6px;color:var(--accent);white-space:nowrap}.mystery-copy{font-size:7px;line-height:1.55;color:var(--muted);margin:0}
  .mystery-subtabs{display:flex;gap:5px;padding:4px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}.mystery-subtabs button{flex:1;border:0;border-radius:8px;padding:7px;background:transparent;color:var(--muted);font-size:7px;cursor:pointer}.mystery-subtabs button.active{color:var(--accent);background:rgba(108,205,165,.13)}
  .empty-mystery{padding:19px 14px;border:1px dashed rgba(146,218,185,.2);border-radius:13px;background:rgba(255,255,255,.018);text-align:center}.empty-mystery>span{font-size:20px;color:var(--accent)}.empty-mystery b{display:block;margin-top:5px;font-size:9px}.empty-mystery p{max-width:340px;margin:6px auto 0;font-size:7px;line-height:1.55;color:var(--muted)}.empty-mystery.compact{padding:12px}
  .node-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.node-summary div{display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.025)}.node-summary small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.11em;color:var(--muted)}.node-summary b{font-size:9px;color:var(--accent)}
  .node-groups{display:grid;grid-template-columns:1fr 1fr;gap:8px}.node-group{padding:9px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.02)}.node-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.node-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 6px;border:1px solid rgba(255,255,255,.09);border-radius:7px;background:rgba(255,255,255,.025);font-size:6px;color:#e4eee5}.node-chip i{font-style:normal;color:var(--accent)}.node-chip.person i{color:#e8c293}.node-chip.event i{color:#9fd6ce}.node-chip.object i{color:#c7b7e4}
  .relationship-section,.lead-section{display:flex;flex-direction:column;gap:6px}.section-heading{display:flex;justify-content:space-between;align-items:center}.section-heading>span{font-size:6px;color:var(--muted)}.relationship-list{display:flex;flex-direction:column;gap:4px}.relationship-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:6px 7px;border-radius:8px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.06)}.relationship-row b{font-size:6px}.relationship-row i{font-style:normal;color:var(--accent);font-family:'DM Mono',monospace;font-size:5px}.relationship-row small{margin-left:auto;color:#e5c38e;font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em}
  .add-link-card{padding:10px;border-radius:12px;border:1px solid rgba(133,211,177,.18);background:rgba(88,167,132,.045)}.add-link-card p{margin:4px 0 0;color:var(--muted);font-size:6px}.link-form{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:5px;margin-top:8px}.link-form label{display:flex;flex-direction:column;gap:4px;min-width:0}.link-form label span{font-family:'DM Mono',monospace;font-size:5px;color:var(--muted);text-transform:uppercase}.link-form select,.attachment-tools select{min-width:0;width:100%;padding:6px;border:1px solid var(--border);border-radius:7px;background:#13292b;color:var(--ink);font-size:6px}.small-action{align-self:end;padding:6px 8px;border:1px solid rgba(137,217,177,.27);border-radius:7px;background:rgba(115,207,164,.1);color:var(--accent);font-size:6px;cursor:pointer}.small-action:disabled{opacity:.4;cursor:not-allowed}.form-message{display:block;margin-top:6px;font-size:6px;color:var(--accent)}.user-link-list{display:flex;flex-direction:column;gap:4px;margin-top:7px}.user-link-list>div{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 6px;border-radius:7px;background:rgba(0,0,0,.12);font-size:6px}.user-link-list i{font-style:normal;color:var(--accent)}.user-link-list button{border:0;background:transparent;color:var(--muted);font-size:12px;cursor:pointer}
  .clue-list{display:flex;flex-direction:column;gap:7px}.clue-card{padding:10px;border:1px solid var(--border);border-radius:12px;background:linear-gradient(130deg,rgba(255,255,255,.035),rgba(255,255,255,.015))}.clue-card header,.deduction-card header{display:flex;align-items:center;justify-content:space-between}.kind-tag,.tier-tag{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.12em;color:var(--muted);text-transform:uppercase}.kind-tag{display:flex;align-items:center;gap:4px;padding:4px 6px;border-radius:6px;background:rgba(255,255,255,.05)}.kind-tag i{font-style:normal;color:var(--accent);font-size:8px}.kind-tag.social{color:#e6ca9f}.kind-tag.physical{color:#b8d9d1}.kind-tag.systemic{color:#b0d1e6}.tier-tag{color:var(--muted)}.clue-card h4{margin:7px 0 4px;font-family:var(--font-display);font-size:9px}.clue-card>p{margin:0;font-size:7px;line-height:1.55;color:#d6e1d9}.clue-nodes{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px}.clue-nodes span{padding:3px 5px;border-radius:5px;background:rgba(111,192,156,.08);color:#a5d8bc;font-size:5px}.clue-relation{display:flex;align-items:center;gap:5px;margin-top:5px;font-size:5px}.clue-relation i{font-style:normal;color:#e4c394;font-family:'DM Mono',monospace}.lead-list{display:flex;flex-direction:column;gap:4px;margin-top:7px}.lead-list small{display:flex;gap:6px;color:var(--muted);font-size:6px;line-height:1.4}.lead-list i{font-style:normal;color:#e2bf86;font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.1em}
  .attachment-tools{display:flex;gap:5px;align-items:center;margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,.06)}.attachment-tools select{flex:1}.attachment-tools>small{font-size:5px;color:var(--muted)}.attached-shots{display:flex;gap:6px;overflow:auto;margin-top:8px}.attached-shots figure{width:112px;flex:none;margin:0;padding:4px;border:1px solid var(--border);border-radius:8px;background:rgba(0,0,0,.12)}.attached-shots img{display:block;width:102px;height:60px;object-fit:cover;border-radius:5px}.attached-shots figcaption{display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:4px;font-size:5px;color:var(--muted)}.attached-shots figcaption button{border:0;background:transparent;color:var(--muted);font-size:11px;cursor:pointer}
  .red-herring{display:flex;flex-direction:column;gap:4px;padding:9px;border:1px solid rgba(220,174,119,.18);border-radius:9px;background:rgba(220,174,119,.04)}.red-herring>small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.14em;color:#dfbb88}.red-herring>b{font-size:7px;line-height:1.4}.red-herring p{font-size:6px;line-height:1.5;color:var(--muted);margin:0}.red-herring.resolved{border-color:rgba(133,215,174,.18);background:rgba(118,199,157,.04)}.red-herring.resolved>small{color:var(--accent)}
  .batch-gate{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px;border:1px solid rgba(230,190,128,.2);border-radius:12px;background:rgba(205,153,94,.055)}.batch-gate>div{display:flex;flex-direction:column;gap:5px}.batch-gate b{font-size:8px}.batch-gate p{max-width:360px;margin:0;color:var(--muted);font-size:6px;line-height:1.45}.batch-gate button{flex:none;padding:8px 10px;font-size:6px}.batch-gate button:disabled{opacity:.35;cursor:not-allowed}.batch-result{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid rgba(126,215,171,.22);border-radius:9px;background:rgba(97,181,137,.07)}.batch-result b{font-size:7px;color:var(--accent)}.batch-result small{font-size:5px;color:var(--muted)}.deduction-list{display:flex;flex-direction:column;gap:8px}.deduction-card{padding:10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}.deduction-card.mandatory{border-color:rgba(126,211,171,.18)}.deduction-card header span,.deduction-card header small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.13em;color:var(--accent)}.deduction-card header small{color:var(--muted)}.deduction-card h4{font-family:var(--font-display);font-size:9px;margin:7px 0 3px}.deduction-card>p{font-size:7px;line-height:1.5;color:var(--muted);margin:0 0 7px}.deduction-card fieldset{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;border:0}.deduction-card legend{margin-bottom:5px;font-size:6px;color:#c3d2c8}.deduction-card fieldset label{display:flex;align-items:flex-start;gap:6px;padding:6px;border:1px solid rgba(255,255,255,.07);border-radius:7px;background:rgba(0,0,0,.08);cursor:pointer}.deduction-card fieldset label.chosen{border-color:rgba(136,220,178,.29);background:rgba(101,193,149,.07)}.deduction-card input{width:10px;height:10px;margin:1px 0 0;accent-color:#8be0b3;flex:none}.deduction-card fieldset label span{font-size:6px;line-height:1.45}.commit-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:7px}.commit-row small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.1em;color:var(--muted)}.verdict{margin-top:8px;padding:8px;border:1px solid rgba(228,163,128,.2);border-radius:8px;background:rgba(199,126,102,.05)}.verdict.correct{border-color:rgba(132,217,171,.22);background:rgba(93,177,131,.055)}.verdict b{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.12em;color:#e6ad8b}.verdict.correct b{color:var(--accent)}.verdict p{margin:4px 0 0;font-size:6px;line-height:1.5;color:#d0dcd3}.panel-message{padding:8px 9px;border:1px solid rgba(129,216,174,.2);border-radius:8px;background:rgba(101,192,147,.06);color:var(--accent);font-size:6px;line-height:1.45}
  .glyph-section,.arg-section{padding:10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.02)}.glyph-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.glyph-head h4{font-family:var(--font-display);font-size:10px;margin:4px 0 0}.glyph-head>span{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.11em;color:var(--accent)}.glyph-section>p,.arg-intro{margin:7px 0;font-size:6px;line-height:1.55;color:var(--muted)}.glyph-key{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.glyph-token{min-height:52px;display:grid;grid-template-columns:28px 1fr;grid-template-rows:auto auto;align-items:center;column-gap:6px;padding:6px;border:1px solid rgba(255,255,255,.07);border-radius:8px;background:rgba(0,0,0,.08)}.glyph-token>b{grid-row:1/3;text-align:center;font-size:22px;color:#8c9a91;filter:grayscale(1);opacity:.72}.glyph-token span{font-size:6px;color:var(--muted)}.glyph-token small{font-size:5px;line-height:1.35;color:#87958d}.glyph-token.known{border-color:rgba(137,218,177,.2);background:rgba(105,192,149,.055)}.glyph-token.known>b{color:var(--accent);filter:none;opacity:1}.glyph-token.known span{color:#dce8de}.inscription-list{display:flex;flex-direction:column;gap:5px;margin-top:8px}.inscription-list article{display:flex;align-items:center;justify-content:space-between;gap:9px;padding:7px;border-radius:8px;background:rgba(255,255,255,.035)}.inscription-list article div{display:flex;flex-direction:column;gap:3px}.inscription-list article small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.11em;color:var(--muted)}.inscription-list article b{font-family:'DM Mono',monospace;font-size:12px;letter-spacing:.08em;color:#d8d8b8}.inscription-list article>span{max-width:54%;font-size:6px;line-height:1.4;color:#c0d4c8;text-align:right}.spectrogram-wrap{position:relative;padding:6px;border:1px solid rgba(130,202,181,.18);border-radius:10px;background:#071416}.spectrogram-wrap canvas{display:block;width:100%;height:auto;aspect-ratio:3.84/1;image-rendering:pixelated}.spectrogram-axis{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:4px;margin-top:4px;font-family:'DM Mono',monospace;font-size:5px;color:var(--muted)}.spectrogram-axis span:nth-child(2){text-align:center}.spectrogram-axis span:nth-child(3){text-align:right}.spectrogram-axis span:last-child{color:var(--accent)}.arg-hint{margin-top:7px;color:var(--muted)}.arg-hint summary{font-size:6px;cursor:pointer}.arg-hint p{font-size:6px;line-height:1.5}.arg-controls{display:flex;flex-direction:column;gap:6px;margin-top:8px}.arg-controls>.soft-button{align-self:flex-start;padding:7px 9px;font-size:6px}.arg-controls>label{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.12em;color:var(--muted);text-transform:uppercase}.arg-controls>div{display:flex;gap:5px}.arg-controls input{min-width:0;flex:1;padding:7px 8px;border:1px solid var(--border);border-radius:7px;background:rgba(255,255,255,.04);color:var(--ink);font-size:7px}.arg-controls .primary-button{padding:7px 9px;font-size:6px}.arg-controls button:disabled{opacity:.45}.locked-trace{display:flex;align-items:center;gap:9px;margin-top:9px;padding:9px;border:1px dashed var(--border);border-radius:9px}.locked-trace span{font-size:17px;color:var(--muted)}.locked-trace p{margin:0;font-size:6px;line-height:1.5;color:var(--muted)}
  @media(max-width:600px){.mystery-intro{align-items:flex-start;flex-direction:column;gap:5px}.node-groups{grid-template-columns:1fr}.link-form{grid-template-columns:1fr 1fr}.link-form .small-action{grid-column:2}.batch-gate{align-items:flex-start;flex-direction:column}.batch-gate button{align-self:flex-end}.batch-result{align-items:flex-start;flex-direction:column}.glyph-key{grid-template-columns:repeat(2,1fr)}.inscription-list article{align-items:flex-start;flex-direction:column}.inscription-list article>span{max-width:100%;text-align:left}}
</style>
