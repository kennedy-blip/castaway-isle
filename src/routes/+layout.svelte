<script>
  import '../app.css';
  import { gameState } from '#stores/game';
  import { theme, themes } from '#stores/theme';
  import { role, roles } from '#stores/role';
  import { settings } from '#stores/settings';
  import { uiState } from '#stores/ui';
  let themeMenu = false;
  let roleMenu = false;
  $: roleInfo = roles.find((item) => item.id === $role) || roles[0];
  $: themeInfo = themes.find((item) => item.id === $theme) || themes[0];

  function setTheme(id) { theme.set(id); themeMenu = false; }
  function selectRole(id) {
    role.set(id);
    roleMenu = false;
    if (id === 'director') openDrawer('inspector');
    else uiState.update((state) => ({ ...state, drawer: state.drawer === 'inspector' ? null : state.drawer }));
  }
  function openDrawer(drawer) {
    uiState.update((state) => ({ ...state, drawer }));
    themeMenu = false;
    roleMenu = false;
  }
  function toggleFrame() {
    uiState.update((state) => ({ ...state, phoneFrame: !state.phoneFrame }));
    settings.update((value) => ({ ...value, mobileFrame: !value.mobileFrame }));
  }
</script>

<svelte:head>
  <meta name="color-scheme" content="dark light" />
</svelte:head>

<div class:phone-frame={$uiState.phoneFrame} class="app-shell">
  <slot />
  <header class:immersed={$gameState.gameReady && !$uiState.drawer} class="game-header">
    <a class="brand" href="/" aria-label="Castaway Isle home">
      <span class="brand-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 22c5-1 7-6 12-12 5 7 8 10 14 10v8H3z"/><path d="M2 27c7-2 12 2 18 0 4-1 7-1 10 0"/></svg></span>
      <span class="brand-copy"><b>CASTAWAY <em>ISLE</em></b><small>OPEN WORLD SURVIVAL</small></span>
    </a>

    <div class="header-center">
      <div class="device-toggle" aria-label="Viewport mode">
        <button class:chosen={!$uiState.phoneFrame} on:click={() => $uiState.phoneFrame && toggleFrame()} aria-pressed={!$uiState.phoneFrame}>Desktop</button>
        <span></span>
        <button class:chosen={$uiState.phoneFrame} on:click={() => !$uiState.phoneFrame && toggleFrame()} aria-pressed={$uiState.phoneFrame}>Mobile APK Frame Preview</button>
      </div>
    </div>

    <div class="header-actions">
      <div class="header-menu-wrap">
        <button class="header-chip theme-chip" on:click={() => { themeMenu = !themeMenu; roleMenu = false; }} aria-expanded={themeMenu}><i style={`--chip-accent:${themeInfo.accent}`}></i><span>{themeInfo.label}</span><b>⌄</b></button>
        {#if themeMenu}
          <div class="header-popover theme-popover glass-panel">
            <small class="popover-label">LIGHTING & DISPLAY</small>
            {#each themes as item}
              <button class:current={$theme === item.id} class="popover-option" on:click={() => setTheme(item.id)}><span class="theme-dot" style={`--chip-accent:${item.accent}`}></span><span>{item.label}</span>{#if $theme === item.id}<b>✓</b>{/if}</button>
            {/each}
          </div>
        {/if}
      </div>
      <div class="header-menu-wrap">
        <button class="header-chip role-chip" on:click={() => { roleMenu = !roleMenu; themeMenu = false; }} aria-expanded={roleMenu}><span class="role-glyph">{roleInfo.id === 'director' ? '✧' : roleInfo.id === 'explorer' ? '⌖' : '⌂'}</span><span>{roleInfo.label}</span><b>⌄</b></button>
        {#if roleMenu}
          <div class="header-popover role-popover glass-panel">
            <small class="popover-label">ACCESS TIER</small>
            {#each roles as item, index}
              <button class:current={$role === item.id} class="popover-option" on:click={() => selectRole(item.id)}><span>{item.label}</span><small>{index === 0 ? 'Base survival' : index === 1 ? 'Custom worlds & photo mode' : 'Simulation controls'}</small>{#if $role === item.id}<b>✓</b>{/if}</button>
            {/each}
          </div>
        {/if}
      </div>
      <button class="header-chip sensor-chip" on:click={() => openDrawer('gatekeeper')} aria-label="Sensor permission gatekeeper" title="Sensors & permissions"><span>⌁</span><span class="sensor-dot"></span></button>
      <button class="header-chip download-chip" on:click={() => openDrawer('download')}><span class="download-icon">↓</span><span>Download</span></button>
    </div>
  </header>
  {#if themeMenu || roleMenu}
    <button class="popover-dismiss" aria-label="Close menu" on:click={() => { themeMenu = false; roleMenu = false; }}></button>
  {/if}
</div>
