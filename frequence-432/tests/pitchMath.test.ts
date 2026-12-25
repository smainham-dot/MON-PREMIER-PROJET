import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFilterChain, envelopeToBars, outputSampleRate } from '../src/services/ffmpegCommand.ts';
import { durationFactor, parseHz, planPitch } from '../src/services/pitchMath.ts';

test('440 → 432 Hz : rapport, cents et atempo attendus', () => {
  const plan = planPitch(440, 432, 44100);
  assert.ok(Math.abs(plan.ratio - 0.98181818) < 1e-8);
  assert.ok(Math.abs(plan.cents - -31.7667) < 1e-3);
  assert.equal(plan.shiftedRate, 43298);
  assert.ok(Math.abs(plan.tempoCorrection - 1.01851852) < 1e-5);
});

test("l'arrondi de asetrate reste inaudible", () => {
  for (const rate of [44100, 48000, 88200, 96000, 192000]) {
    for (const target of [432, 528, 444, 396]) {
      assert.ok(Math.abs(planPitch(440, target, rate).roundingErrorCents) < 0.025);
    }
  }
});

test('durée : allongée en mode naturel, inchangée en tempo préservé', () => {
  const hz = { sourceHz: 440, targetHz: 432 };
  assert.ok(Math.abs(durationFactor('natural', hz) - 1.0185185) < 1e-6);
  assert.equal(durationFactor('tempo', hz), 1);
});

test('saisie des fréquences', () => {
  assert.equal(parseHz('432', 300, 600), 432);
  assert.equal(parseHz('441,5', 300, 600), 441.5);
  for (const bad of ['', 'abc', '4.3.2', '1e3', '-432', '299', '601', '0']) {
    assert.equal(parseHz(bad, 300, 600), null, bad);
  }
});

test('chaînes de filtres', () => {
  const base = { sourceHz: 440, targetHz: 432, format: 'mp3' } as const;
  assert.match(buildFilterChain({ ...base, mode: 'natural' }, 44100), /^aresample=44100,asetrate=43298,aresample=44100:/);
  assert.match(buildFilterChain({ ...base, mode: 'tempo' }, 44100), /asetrate=43298,aresample=44100:.*,atempo=1\.0185/);
});

test("fréquence d'échantillonnage de sortie", () => {
  assert.equal(outputSampleRate('mp3', 96000), 48000);
  assert.equal(outputSampleRate('mp3', 88200), 44100);
  assert.equal(outputSampleRate('mp3', 22050), 44100);
  assert.equal(outputSampleRate('wav24', 96000), 96000);
});

test("barres de forme d'onde", () => {
  const pcm = new Int16Array([100, 100, 200, 200]);
  assert.deepEqual(envelopeToBars(new Uint8Array(pcm.buffer), 2), [0.5, 1]);
  assert.deepEqual(envelopeToBars(new Uint8Array(0), 3), [0, 0, 0]);
  assert.equal(envelopeToBars(new Uint8Array(pcm.buffer), 10).length, 10);
});
