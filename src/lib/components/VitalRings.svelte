<script>
  export let vitals = { health: 100, food: 84, water: 91, energy: 88 };
  const stats = [
    { key: 'health', name: 'Health', icon: '♥', color: '#f18b7a' },
    { key: 'food', name: 'Food', icon: '◉', color: '#f0b36e' },
    { key: 'water', name: 'Water', icon: '⌁', color: '#81d5db' },
    { key: 'energy', name: 'Energy', icon: 'ϟ', color: '#d3d68a' }
  ];
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
</script>

<div class="vital-group" aria-label="Survival vitals">
  {#each stats as stat}
    {@const value = Math.max(0, Math.min(100, vitals[stat.key] ?? 0))}
    <div class:critical={value < 10} class:warning={value >= 10 && value < 25} class="vital" style={`--vital-color:var(--accessibility-vital-${stat.key},${stat.color})`} title={`${stat.name}: ${Math.round(value)}%`}>
      <svg viewBox="0 0 42 42" role="img" aria-label={`${stat.name} ${Math.round(value)} percent`}>
        <circle class="track" cx="21" cy="21" r={radius} />
        <circle class="fill" cx="21" cy="21" r={radius} stroke-dasharray={circumference} stroke-dashoffset={circumference * (1 - value / 100)} />
      </svg>
      <span class="vital-icon">{stat.icon}</span>
      <span class="vital-value">{Math.round(value)}</span>
    </div>
  {/each}
</div>

<style>
  .vital-group{display:flex;gap:8px;align-items:center;padding:9px 11px;border-radius:22px;background:rgba(7,22,24,.45);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(16px);box-shadow:0 12px 35px rgba(0,0,0,.12)}
  .vital{position:relative;width:42px;height:42px;display:grid;place-items:center;color:#f4f4e8}
  svg{width:42px;height:42px;transform:rotate(-90deg);overflow:visible}
  circle{fill:none;stroke-width:2.1}
  .track{stroke:rgba(255,255,255,.15)}
  .fill{stroke:var(--vital-color);stroke-linecap:round;transition:stroke-dashoffset .4s cubic-bezier(.2,.7,.2,1),stroke .25s;filter:drop-shadow(0 0 3px currentColor)}
  .vital-icon{position:absolute;top:8px;font-size:12px;line-height:1;color:#f9f6e9;text-shadow:0 1px 5px rgba(0,0,0,.55)}
  .vital-value{position:absolute;bottom:5px;font-size:8px;font-weight:700;letter-spacing:.02em;color:rgba(250,250,239,.8)}
  .warning .fill{stroke:var(--accessibility-warning,#eab657)!important;animation:pulse 1.5s ease-in-out infinite}
  .critical .fill{stroke:var(--accessibility-critical,#f36b5e)!important;animation:pulse .7s ease-in-out infinite}
  @keyframes pulse{50%{filter:drop-shadow(0 0 7px currentColor);opacity:.72}}
  @media(max-width:560px){.vital-group{gap:4px;padding:6px 7px}.vital,.vital svg{width:36px;height:36px}.vital-icon{top:6px}.vital-value{bottom:3px}}
</style>
