import * as THREE from 'three';

export function createHumanAnimator(root, animationClips = []) {
  const mixer = new THREE.AnimationMixer(root);
  const clips = new Map(animationClips.map((clip) => [clip.name, clip]));
  const actions = new Map();
  let activeName = null;
  let activeAction = null;
  const actionFor = (name) => {
    if (!clips.has(name)) return null;
    if (!actions.has(name)) actions.set(name, mixer.clipAction(clips.get(name)));
    return actions.get(name);
  };
  const transition = (motion, fade = 0.22) => {
    const clipName = clips.has(motion.clip) ? motion.clip : 'Idle';
    const action = actionFor(clipName);
    if (!action) return;
    if (action === activeAction && !motion.restart) {
      action.setEffectiveTimeScale(motion.timeScale || 1);
      return;
    }
    action.reset();
    action.enabled = true;
    action.setLoop(motion.loop ? THREE.LoopRepeat : THREE.LoopOnce, motion.loop ? Infinity : 1);
    action.clampWhenFinished = !motion.loop;
    action.setEffectiveTimeScale(motion.timeScale || 1);
    action.setEffectiveWeight(1);
    action.play();
    if (activeAction && activeAction !== action) action.crossFadeFrom(activeAction, fade, false);
    activeAction = action;
    activeName = clipName;
  };
  return {
    mixer,
    transition,
    update: (dt) => mixer.update(dt),
    hasClip: (name) => clips.has(name),
    duration: (name) => clips.get(name)?.duration || 0.7,
    get activeName() { return activeName; },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      actions.clear();
      activeAction = null;
      activeName = null;
    }
  };
}
