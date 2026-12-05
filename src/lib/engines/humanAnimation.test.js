import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHumanAnimator } from './humanAnimation.js';

function makeClip(name, from, to, duration = 1) {
  const track = new THREE.NumberKeyframeTrack('root.position[x]', [0, duration], [from, to]);
  return new THREE.AnimationClip(name, duration, [track]);
}

test('human animator cross-fades locomotion clips and restarts repeated gestures', () => {
  const rig = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = 'root';
  rig.add(rootBone);
  const clips = [makeClip('Idle', 0, 0), makeClip('Walking_A', 0, 0.2), makeClip('PickUp', 0, 0.3, 0.8)];
  const animator = createHumanAnimator(rig, clips);

  assert.equal(animator.hasClip('Walking_A'), true);
  assert.equal(animator.duration('PickUp'), 0.8);
  animator.transition({ clip: 'Idle', timeScale: 1, loop: true });
  animator.update(0.1);
  assert.equal(animator.activeName, 'Idle');

  animator.transition({ clip: 'Walking_A', timeScale: 0.9, loop: true }, 0.15);
  animator.update(0.1);
  assert.equal(animator.activeName, 'Walking_A');
  assert.equal(animator.mixer.existingAction(clips[1]).getEffectiveTimeScale(), 0.9);
  assert.ok(rootBone.position.x > 0, 'the active walk clip drives its bound rig bone');

  animator.transition({ clip: 'PickUp', timeScale: 1, loop: false, restart: true }, 0.1);
  animator.update(0.2);
  const gesture = animator.mixer.existingAction(clips[2]);
  const firstPlayhead = gesture.time;
  animator.transition({ clip: 'PickUp', timeScale: 1, loop: false, restart: true }, 0.1);
  assert.equal(gesture.time, 0, 'repeat gesture restarts its one-shot timeline');
  assert.ok(firstPlayhead > 0);
  animator.mixer.stopAllAction();
});

test('human animator bounds invalid clip requests to its idle fallback', () => {
  const rig = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = 'root';
  rig.add(rootBone);
  const idle = makeClip('Idle', 0, 0);
  const animator = createHumanAnimator(rig, [idle]);
  animator.transition({ clip: 'missing', timeScale: 1, loop: true });
  assert.equal(animator.activeName, 'Idle');
  animator.mixer.stopAllAction();
});
