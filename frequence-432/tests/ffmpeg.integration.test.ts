/**
 * Exécute les vraies commandes et mesure la hauteur obtenue.
 * FFMPEG=/chemin/ffmpeg permet de choisir le binaire ; ffprobe doit être dans le PATH.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  buildConversionArguments,
  buildPlaybackProxyArguments,
  buildWaveformArguments,
  envelopeToBars,
} from '../src/services/ffmpegCommand.ts';
import { durationFactor } from '../src/services/pitchMath.ts';
import type { AudioMetadata, ConversionMode, OutputFormat } from '../src/types.ts';

const engine = process.env.FFMPEG ?? 'ffmpeg';
const available = spawnSync('ffmpeg', ['-version']).status === 0;
const skip = available ? false : 'ffmpeg absent';
const dir = mkdtempSync(join(tmpdir(), 'freq432-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const SECONDS = 8;
const quiet = ['-v', 'error', '-y'];

function sine(name: string, rate: number, ...extra: string[]): string {
  const file = join(dir, name);
  execFileSync('ffmpeg', [...quiet, '-f', 'lavfi', '-i', `sine=440:r=${rate}:d=${SECONDS}`, ...extra, file]);
  return file;
}

function meta(sampleRate: number, extra: Partial<AudioMetadata> = {}): AudioMetadata {
  return { duration: SECONDS, sampleRate, channels: 1, codec: '', hasCover: false, ...extra };
}

function probe(file: string) {
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-of', 'json', '-show_format', '-show_streams', file]).toString(),
  );
}

/** Fréquence par régression sur la phase : précision bien inférieure au cent. */
function measureHz(file: string, expected: number): number {
  const rate = 48000;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', '1', '-t', '6', '-i', file, '-ac', '1', '-ar', `${rate}`, '-f', 'f32le', '-'], { maxBuffer: 1e8 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const block = 4800;
  const phases: number[] = [];
  for (let b = 0; (b + 1) * block <= x.length; b += 1) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < block; i += 1) {
      const n = b * block + i;
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / block);
      re += w * x[n] * Math.cos((2 * Math.PI * expected * n) / rate);
      im -= w * x[n] * Math.sin((2 * Math.PI * expected * n) / rate);
    }
    const phase = Math.atan2(im, re);
    const previous = phases.at(-1) ?? phase;
    phases.push(phase + 2 * Math.PI * Math.round((previous - phase) / (2 * Math.PI)));
  }
  const n = phases.length;
  const meanT = (n - 1) / 2;
  const meanP = phases.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  phases.forEach((p, t) => {
    num += (t - meanT) * (p - meanP);
    den += (t - meanT) ** 2;
  });
  return expected + ((num / den) * rate) / block / (2 * Math.PI);
}

const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

function convert(input: string, metadata: AudioMetadata, mode: ConversionMode, format: OutputFormat, targetHz = 432) {
  const output = join(dir, `out-${Math.random().toString(36).slice(2)}.${format.startsWith('wav') ? 'wav' : format}`);
  execFileSync(engine, buildConversionArguments({
    input, output, metadata,
    settings: { sourceHz: 440, targetHz, mode, format },
  }), { stdio: ['ignore', 'pipe', 'pipe'] });
  return output;
}

for (const mode of ['natural', 'tempo'] as const) {
  for (const format of ['mp3', 'm4a', 'wav16', 'wav24'] as const) {
    test(`${mode} / ${format} : 440 → 432 Hz`, { skip }, () => {
      const output = convert(sine(`in-${mode}-${format}.flac`, 44100), meta(44100), mode, format);
      const error = cents(measureHz(output, 432), 432);
      assert.ok(Math.abs(error) < 0.5, `erreur ${error.toFixed(3)} cents`);
      const expected = SECONDS * durationFactor(mode, { sourceHz: 440, targetHz: 432 });
      assert.ok(Math.abs(Number(probe(output).format.duration) - expected) < 0.08);
      const stream = probe(output).streams[0];
      assert.equal(stream.sample_rate, '44100');
      if (format === 'mp3') assert.equal(Math.round(stream.bit_rate / 1000), 320);
      if (format === 'wav24') assert.equal(stream.bits_per_sample, 24);
    });
  }
}

test('autres cibles : 528, 444 et 396 Hz', { skip }, () => {
  const input = sine('targets.wav', 48000);
  for (const target of [528, 444, 396]) {
    for (const mode of ['natural', 'tempo'] as const) {
      const error = cents(measureHz(convert(input, meta(48000), mode, 'wav24', target), target), target);
      assert.ok(Math.abs(error) < 0.5, `${target} ${mode} : ${error}`);
    }
  }
});

test('OGG et MP3 en entrée, noms avec espaces et apostrophes', { skip }, () => {
  for (const name of ["L'été à 440 Hz.ogg", 'Un "titre" [live] %20.mp3']) {
    const codec = name.endsWith('ogg') ? ['-c:a', 'libvorbis'] : [];
    const output = convert(sine(name, 44100, ...codec), meta(44100), 'natural', 'mp3');
    assert.ok(Math.abs(cents(measureHz(output, 432), 432)) < 0.5);
  }
});

test('taux annoncé erroné (AAC SBR) : la hauteur reste juste', { skip }, () => {
  const output = convert(sine('sbr.wav', 44100), meta(22050), 'natural', 'wav16');
  assert.ok(Math.abs(cents(measureHz(output, 432), 432)) < 0.5);
});

test('5.1 en 96 kHz vers MP3 : stéréo 48 kHz', { skip }, () => {
  const output = convert(sine('surround.wav', 96000, '-ac', '6'), meta(96000, { channels: 6 }), 'natural', 'mp3');
  const stream = probe(output).streams[0];
  assert.equal(stream.channels, 2);
  assert.equal(stream.sample_rate, '48000');
});

test('pochette et étiquettes conservées', { skip }, () => {
  const cover = join(dir, 'cover.jpg');
  execFileSync('ffmpeg', [...quiet, '-f', 'lavfi', '-i', 'color=red:s=64x64', '-frames:v', '1', cover]);
  const input = join(dir, 'tagged.mp3');
  execFileSync('ffmpeg', [...quiet, '-i', sine('t.wav', 44100), '-i', cover, '-map', '0', '-map', '1', '-c:v', 'copy',
    '-disposition:v', 'attached_pic', '-metadata', 'title=Essai', input]);
  for (const format of ['mp3', 'm4a'] as const) {
    const info = probe(convert(input, meta(44100, { hasCover: true }), 'natural', format));
    assert.equal(info.format.tags.title, 'Essai');
    assert.ok(info.streams.some((s: any) => s.disposition.attached_pic === 1), format);
  }
});

test("enveloppe de forme d'onde", { skip }, () => {
  const input = join(dir, 'fade.wav');
  execFileSync('ffmpeg', [...quiet, '-i', sine('f.wav', 44100), '-af', `afade=t=in:d=${SECONDS}`, '-ac', '2', input]);
  const output = join(dir, 'wave.pcm');
  execFileSync(engine, buildWaveformArguments(input, output), { stdio: 'pipe' });
  const bars = envelopeToBars(readFileSync(output), 8);
  assert.equal(Math.max(...bars), 1);
  assert.ok(bars.every((bar, i) => i === 0 || bar > bars[i - 1]), bars.join(' '));
});

test("copie d'écoute pour iOS", { skip }, () => {
  const output = join(dir, 'proxy.m4a');
  execFileSync(engine, buildPlaybackProxyArguments(sine('p.ogg', 44100, '-c:a', 'libvorbis'), output), { stdio: 'pipe' });
  assert.equal(probe(output).streams[0].codec_name, 'aac');
});
