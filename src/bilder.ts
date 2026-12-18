/** Tastenbilder fürs Repo. Auf dem Deck zeichnet das Plugin dieselben SVGs selbst. */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, writeFile } from 'node:fs/promises';
import * as bild from './bild.ts';

const schrift = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const ordner = 'com.benedictschlegel.pccontrol.sdPlugin';

function png(svg: string, breite: number) {
	return new Resvg(svg, {
		fitTo: { mode: 'width', value: breite },
		font: { fontFiles: [schrift], loadSystemFonts: false, defaultFontFamily: 'DejaVu Sans' },
	}).render().asPng();
}

const tasten: [string, string][] = [
	['oben', bild.fensterOben()],
	['deckkraft', bild.fensterDeckkraft(80)],
	['durch', bild.fensterDurch()],
	['neu', bild.desktopNeu()],
	['zu', bild.desktopZu()],
	['andere', bild.desktopAndere()],
	['wach', bild.wach(true)],
	['schlaf', bild.wach(false)],
	['raus', bild.auswerfen()],
	['update', bild.update(false)],
	['nochmal', bild.update(true)],
	['buehne', bild.buehne('Code', false)],
];

await mkdir('bilder', { recursive: true });
for (const [name, svg] of tasten) await writeFile(`bilder/${name}.png`, png(svg, 288));

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" rx="48" fill="#12151c"/><rect x="46" y="42" width="164" height="118" rx="18" fill="none" stroke="#4da3ff" stroke-width="14"/><path d="M108 188h40M128 160v28" stroke="#3ddc84" stroke-width="14" stroke-linecap="round"/></svg>`;
await writeFile(`${ordner}/imgs/plugin.png`, png(icon, 256));
await writeFile(`${ordner}/imgs/plugin@2x.png`, png(icon, 512));
