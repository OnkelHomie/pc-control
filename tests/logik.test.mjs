import assert from 'node:assert/strict';
import test from 'node:test';
import {
	behalten, bestaetigen, deckkraftByte, desktopSchritte, imSichtbaren, laufwerk, naechsteDeckkraft, szeneName, treffer, zuege,
} from '../lib/logik.js';

test('Deckkraft bleibt zwischen 10 und 100', () => {
	assert.equal(deckkraftByte(80), 204);
	assert.equal(deckkraftByte(100), 255);
	assert.equal(deckkraftByte(1), deckkraftByte(10));
	assert.equal(deckkraftByte(Number.NaN), deckkraftByte(80));
});

test('gleiche Deckkraft hebt sie auf', () => {
	assert.equal(naechsteDeckkraft(204, 204), 255);
	assert.equal(naechsteDeckkraft(100, 204), 204);
});

test('Szenenname', () => {
	assert.equal(szeneName('  Code  '), 'Code');
	assert.equal(szeneName('Büro links'), 'Büro links');
	assert.equal(szeneName('../Windows'), null);
	assert.equal(szeneName('a/b'), null);
	assert.equal(szeneName(''), null);
});

test('Laufwerk', () => {
	assert.equal(laufwerk(undefined), '');
	assert.equal(laufwerk(' e '), 'E');
	assert.equal(laufwerk('C:'), null);
});

test('zweiter Druck bestätigt', () => {
	assert.equal(bestaetigen(undefined, 1000), 'warten');
	assert.equal(bestaetigen(1000, 2500), 'los');
	assert.equal(bestaetigen(1000, 5000), 'warten');
});

test('Desktops rechts dann links schließen', () => {
	assert.deepEqual(desktopSchritte(4, 1), { rechts: 2, links: 1 });
	assert.equal(desktopSchritte(1, 0), null);
	assert.equal(desktopSchritte(3, 3), null);
});

test('Fenster ohne Titel oder die Leiste bleiben draußen', () => {
	assert.equal(behalten('Cursor', 'PC Control', 800, 600), true);
	assert.equal(behalten('Cursor', '  ', 800, 600), false);
	assert.equal(behalten('SearchHost', 'Suche', 800, 600), false);
	assert.equal(behalten('StreamDeck', 'Stream Deck', 800, 600), false);
	assert.equal(behalten('Cursor', 'klein', 40, 40), false);
});

test('Bühne trifft dasselbe Fenster und weicht auf den Monitor aus', () => {
	const live = [
		{ hwnd: '2', prozess: 'chrome', titel: 'Karte', x: 0, y: 0, b: 100, h: 100, mini: false },
		{ hwnd: '1', prozess: 'Cursor', titel: 'plugin.ts', x: 0, y: 0, b: 100, h: 100, mini: false },
	];
	const alt = [
		{ prozess: 'cursor', titel: 'plugin.ts — alt', x: 4000, y: 10, b: 900, h: 700, mini: false },
	];
	const monitore = [{ x: 0, y: 0, b: 1920, h: 1080 }];
	const [z] = zuege(alt, live, monitore);
	assert.equal(z.hwnd, '1');
	assert.ok(z.x >= 0 && z.x < 1920);
	assert.equal(treffer(alt, live).length, 1);
	assert.deepEqual(imSichtbaren(alt[0], monitore).x >= 0, true);
});
