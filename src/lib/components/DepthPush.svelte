<script>
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  export let active = false;
  const push = tweened(0, { duration: 380, easing: cubicOut });
  let previous = null;
  $: if (active !== previous) { previous = active; push.set(active ? 1 : 0); }
</script>

<div class="depth-stage" style={`transform:scale(${1 - 0.06 * $push});border-radius:${28 * $push}px;filter:blur(${8 * $push}px)`}>
  <slot />
</div>

<style>
  .depth-stage{position:absolute;inset:0;transform-origin:center;overflow:hidden;will-change:transform,filter,border-radius;transition:none}
</style>
