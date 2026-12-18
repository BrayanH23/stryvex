import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { exercises } from '../src/program.js';
import { guideButton } from '../src/guides.js';

test('every training and substitute exercise has a local preview and a live guide', () => {
  const media = readdirSync(new URL('../media/', import.meta.url));
  for (const exercise of Object.values(exercises)) {
    const row = guideButton(exercise);
    assert.ok(row.includes(exercise.name));
    assert.ok(media.includes(row.match(/media\/(\d+\.webp)/)?.[1]), exercise.name);
    assert.ok(guideButton(exercise, true).includes(`data-guide="${exercise.id}"`));
  }
});

test('clips have source credits', () => {
  const credits = readFileSync(new URL('../media/credits.txt', import.meta.url), 'utf8');
  for (const name of readdirSync(new URL('../media/', import.meta.url))) {
    if (!name.endsWith('.mp4')) continue;
    assert.ok(credits.includes('\n' + name.split('.')[0] + ' '), name);
  }
});
