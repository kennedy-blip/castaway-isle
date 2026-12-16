<script>
  import '../app.css';
  import { gameState } from '#stores/game';
  import { theme, themes } from '#stores/theme';
  import { role, roles } from '#stores/role';
  import { settings } from '#stores/settings';
  import { localeTag, translate } from '#lib/i18n/index.js';
  import { ACCESSIBILITY_COLOR_PALETTES, ACCESSIBILITY_HIGH_CONTRAST_PALETTE } from '#engines/accessibility.js';
  import { uiState } from '#stores/ui';
  let themeMenu = false;
  let roleMenu = false;
  $: roleInfo = roles.find((item) => item.id === $role) || roles[0];
  $: themeInfo = themes.find((item) => item.id === $theme) || themes[0];
  $: if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.lang = localeTag($settings.locale);
    const palette = $settings.highContrast
      ? ACCESSIBILITY_HIGH_CONTRAST_PALETTE
      : ACCESSIBILITY_COLOR_PALETTES[$settings.colorPalette] || ACCESSIBILITY_COLOR_PALETTES.standard;
    root.dataset.colorPalette = $settings.colorPalette || 'standard';
    root.dataset.highContrast = String(Boolean($settings.highContrast));
    root.dataset.reducedMotion = String(Boolean($settings.reducedMotion));
    const uiScale = Math.max(0.8, Math.min(2, Number($settings.uiScale) / 100 || 1));
    root.style.setProperty('--ui-scale', String(uiScale));
    root.style.setProperty('--ui-viewport-width', `${100 / uiScale}%`);
    root.style.setProperty('--ui-viewport-height', `${100 / uiScale}%`);
    root.style.setProperty('--caption-scale', String(Math.max(0.8, Math.min(2, Number($settings.captionSize) / 100 || 1))));
    root.style.setProperty('--caption-lines', String(Math.max(1, Math.min(3, Number($settings.captionLines) || 2))));
    root.style.setProperty('--accessibility-accent', palette.accent);
    root.style.setProperty('--accessibility-vital-health', palette.health);
    root.style.setProperty('--accessibility-vital-food', palette.food);
    root.style.setProperty('--accessibility-vital-water', palette.water);
    root.style.setProperty('--accessibility-vital-energy', palette.energy);
    root.style.setProperty('--accessibility-warning', palette.warning);
    root.style.setProperty('--accessibility-critical', palette.critical);
    root.style.setProperty('--accessibility-landmark', palette.landmark);
  }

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
  {#if !__IS_DESKTOP_BUILD__ && !__IS_CAPACITOR_BUILD__}
    <script
      defer
      src="https://home-beacon.vercel.app/home-beacon.js?v=2.2.0"
      data-project-id="64e0070c-837e-4a8b-9810-d5aa139fe524"
      data-supabase-url="https://suaukmetnxjciwmejofj.supabase.co"
      data-publishable-key="sb_publishable_nHxMdQ3LWqSOVOjxZHDWhQ_T8f0uZO-"
    ></script>
  {/if}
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
      <button class="header-chip cloud-chip" aria-label={translate($settings.locale, 'nav.cloudTitle')} title={translate($settings.locale, 'nav.cloudTitle')} on:click={() => openDrawer('cloud')}><span aria-hidden="true">☁</span><span>{translate($settings.locale, 'nav.cloud')}</span></button>
      <button class="header-chip accessibility-chip" aria-label={translate($settings.locale, 'nav.accessTitle')} title={translate($settings.locale, 'nav.accessTitle')} on:click={() => openDrawer('accessibility')}><span aria-hidden="true">◉</span><span>{translate($settings.locale, 'nav.access')}</span></button>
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
      <button class="header-chip download-chip" on:click={() => openDrawer('download')}><span class="download-icon">↓</span><span>{translate($settings.locale, 'nav.download')}</span></button>
    </div>
  </header>
  {#if themeMenu || roleMenu}
    <button class="popover-dismiss" aria-label="Close menu" on:click={() => { themeMenu = false; roleMenu = false; }}></button>
  {/if}
</div>
