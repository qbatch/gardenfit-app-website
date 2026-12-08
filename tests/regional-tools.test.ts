import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BANDS, bandFor, lookupZip, monthDay, parseZip } from '../src/lib/zones.ts';

// Serves the exported files the way the static host does.
const fromDisk = async (url: string) => {
  const file = new URL(`../public${url}`, import.meta.url);
  return existsSync(file) ? new Response(readFileSync(file)) : new Response('', { status: 404 });
};
const data = JSON.parse(readFileSync(new URL('../src/data/regional.json', import.meta.url), 'utf8'));

test('known ZIPs return the catalog zone and freeze dates', async () => {
  assert.deepEqual(await lookupZip('10001', fromDisk),
    { status: 'found', zip: '10001', zone: '7b', lastSpring: 'March 30', firstAutumn: 'November 20' });
  const alaska = await lookupZip('99501', fromDisk);
  assert.equal(alaska.status === 'found' && alaska.zone, '5a');
});

test('ZIP input is validated', () => {
  assert.equal(parseZip(' 10001-1234 '), '10001');
  for (const bad of ['', '1000', '100011', 'abcde', '10 001']) assert.equal(parseZip(bad), undefined, bad);
});

test('invalid, unknown and failed lookups are told apart', async () => {
  assert.equal((await lookupZip('abc', fromDisk)).status, 'invalid');
  assert.equal((await lookupZip('00000', fromDisk)).status, 'unknown');
  assert.equal((await lookupZip('10001', async () => new Response('', { status: 500 }))).status, 'unavailable');
  assert.equal((await lookupZip('10001', async () => { throw new Error('offline'); })).status, 'unavailable');
});

test('only the first three digits are requested', async () => {
  const urls: string[] = [];
  await lookupZip('10001', (url) => { urls.push(url); return fromDisk(url); });
  assert.deepEqual(urls, ['/data/zip/100.json']);
});

test('zones map to the app bands; others have none', () => {
  assert.equal(bandFor('3a')?.code, 'US-HZ3-5');
  assert.equal(bandFor('7b')?.code, 'US-HZ6-7');
  assert.equal(bandFor('11b')?.code, 'US-HZ10-11');
  for (const zone of ['1a', '2b', '12a', '13b']) assert.equal(bandFor(zone), undefined, zone);
});

test('missing freeze dates stay missing', () => {
  assert.equal(monthDay(undefined), undefined);
  assert.equal(monthDay('13/01'), undefined);
});

test('every band has plants with valid months', () => {
  for (const band of BANDS) {
    const plants = data.bands[band.code];
    assert.ok(plants.length > 0, band.code);
    for (const plant of plants) {
      for (const month of [...plant.plant, ...plant.bloom]) assert.ok(month >= 1 && month <= 12, plant.name);
    }
  }
});
