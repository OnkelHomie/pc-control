import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

const ordner = 'com.benedictschlegel.pccontrol.sdPlugin';
const ziel = `${ordner}/bin/plugin.js`;
await mkdir('lib', { recursive: true });
await mkdir(`${ordner}/bin`, { recursive: true });
await mkdir(`${ordner}/imgs`, { recursive: true });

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

await copyFile('src/werk.ps1', `${ordner}/bin/werk.ps1`);

await build({
	entryPoints: ['src/bilder.ts'],
	outfile: 'lib/bilder.js',
	bundle: true,
	format: 'esm',
	platform: 'node',
	packages: 'external',
});
await import('./lib/bilder.js');
