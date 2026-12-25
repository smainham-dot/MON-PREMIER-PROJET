import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildOutputName, estimateOutputBytes } from '../src/services/fileNames.ts';

const settings = { sourceHz: 440, targetHz: 432, mode: 'natural', format: 'mp3' } as const;

test('nom de sortie', () => {
  assert.equal(buildOutputName('Été à la mer.flac', settings), 'Été à la mer (432 Hz).mp3');
  assert.equal(buildOutputName('AC/DC: live? 100%.ogg', settings), 'AC DC live 100 (432 Hz).mp3');
  assert.equal(buildOutputName('.mp3', settings), 'Audio (432 Hz).mp3');
  assert.equal(buildOutputName('Vol. 2.wav', { ...settings, format: 'wav24' }), 'Vol. 2 (432 Hz).wav');
  assert.ok(Buffer.byteLength(buildOutputName('🎵'.repeat(300), settings)) <= 255);
});

test('taille estimée', () => {
  const metadata = { duration: 60, sampleRate: 44100, channels: 2, codec: 'flac', hasCover: false };
  assert.equal(estimateOutputBytes(metadata, { ...settings, mode: 'tempo' }), 2_400_000);
  assert.equal(estimateOutputBytes(metadata, { ...settings, mode: 'tempo', format: 'wav16' }), 10_584_000);
});
