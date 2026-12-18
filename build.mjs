import { build } from 'esbuild';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const ziel = 'com.benedictschlegel.werkbank.sdPlugin/bin/plugin.js';
await mkdir('lib', { recursive: true });
await mkdir('com.benedictschlegel.werkbank.sdPlugin/bin', { recursive: true });
await mkdir('com.benedictschlegel.werkbank.sdPlugin/imgs', { recursive: true });

await build({
	entryPoints: ['src/logik.ts'],
	outfile: 'lib/logik.js',
	bundle: true,
	format: 'esm',
	platform: 'node',
	target: 'node20',
});

await build({
	entryPoints: ['src/plugin.ts'],
	outfile: ziel,
	bundle: true,
	format: 'esm',
	platform: 'node',
	target: 'node20',
	banner: { js: "import{createRequire as __r}from'node:module';const require=__r(import.meta.url);" },
});

await copyFile('src/werk.ps1', 'com.benedictschlegel.werkbank.sdPlugin/bin/werk.ps1');

function png(groesse) {
	const rot = new Array(groesse);
	for (let y = 0; y < groesse; y++) {
		const zeile = Buffer.alloc(1 + groesse * 3);
		zeile[0] = 0;
		for (let x = 0; x < groesse; x++) {
			const nx = x / groesse, ny = y / groesse;
			const rand = nx > 0.22 && nx < 0.78 && ny > 0.2 && ny < 0.8;
			const kante = rand && (nx < 0.26 || nx > 0.74 || ny < 0.26 || ny > 0.76 || (ny > 0.32 && ny < 0.38));
			const i = 1 + x * 3;
			if (kante) { zeile[i] = 61; zeile[i + 1] = 220; zeile[i + 2] = 132; }
			else if (rand && ny < 0.32) { zeile[i] = 77; zeile[i + 1] = 163; zeile[i + 2] = 255; }
			else { zeile[i] = 18; zeile[i + 1] = 21; zeile[i + 2] = 28; }
		}
		rot[y] = zeile;
	}
	const roh = Buffer.concat(rot);
	const chunk = (art, daten) => {
		const laenge = Buffer.alloc(4);
		laenge.writeUInt32BE(daten.length);
		const inhalt = Buffer.concat([Buffer.from(art), daten]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(inhalt) >>> 0);
		return Buffer.concat([laenge, inhalt, crc]);
	};
	const kopf = Buffer.alloc(13);
	kopf.writeUInt32BE(groesse, 0);
	kopf.writeUInt32BE(groesse, 4);
	kopf[8] = 8; kopf[9] = 2;
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', kopf),
		chunk('IDAT', deflateSync(roh)),
		chunk('IEND', Buffer.alloc(0)),
	]);
}
function crc32(buf) {
	let c = ~0;
	for (const b of buf) {
		c ^= b;
		for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
	}
	return ~c;
}
await writeFile('com.benedictschlegel.werkbank.sdPlugin/imgs/plugin.png', png(256));
await writeFile('com.benedictschlegel.werkbank.sdPlugin/imgs/plugin@2x.png', png(512));
