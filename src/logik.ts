/** Reine Entscheidungen, ohne Windows. Das Skript auf dem PC führt sie nur aus. */

export type Fenster = {
	prozess: string;
	titel: string;
	x: number;
	y: number;
	b: number;
	h: number;
	mini: boolean;
};
export type LiveFenster = Fenster & { hwnd: string };
export type Monitor = { x: number; y: number; b: number; h: number };
export type Zug = { hwnd: string; x: number; y: number; b: number; h: number; mini: boolean };

const AUS = new Set([
	'searchhost', 'startmenuexperiencehost', 'shellexperiencehost', 'textinputhost',
	'lockapp', 'widgets', 'applicationframehost', 'systemsettings', 'streamdeck',
]);

export function behalten(prozess: string, titel: string, b: number, h: number): boolean {
	if (!titel.trim()) return false;
	if (b < 80 || h < 60) return false;
	return !AUS.has(prozess.trim().toLowerCase());
}

/** 100 bleibt undurchsichtig, darunter wird das Fenster durchscheinend. Unter 10 wäre es unsichtbar. */
export function deckkraftByte(prozent: number): number {
	const p = Math.min(100, Math.max(10, Math.round(Number.isFinite(prozent) ? prozent : 80)));
	return Math.round((p / 100) * 255);
}

/** Liegt das Fenster schon auf dem Zielwert, hebt der nächste Druck die Deckkraft auf. */
export function naechsteDeckkraft(aktuell: number, ziel: number): number {
	return Math.abs(aktuell - ziel) <= 2 ? 255 : ziel;
}

export function szeneName(roh: string): string | null {
	const n = roh.trim().replace(/\s+/g, ' ').slice(0, 24);
	if (!n || n.includes('..') || /[\\/:*?"<>|]/.test(n)) return null;
	if (!/^[\p{L}\p{N} ._()-]+$/u.test(n)) return null;
	return n;
}

export function laufwerk(buchstabe: string | undefined): string | null {
	const r = (buchstabe ?? '').trim();
	if (!r) return '';
	const c = r.toUpperCase();
	return /^[A-Z]$/.test(c) ? c : null;
}

/** Zweiter Druck innerhalb des Fensters führt den Befehl aus. */
export function bestaetigen(vorher: number | undefined, jetzt: number, fensterMs = 3000): 'warten' | 'los' {
	if (vorher !== undefined && jetzt - vorher <= fensterMs) return 'los';
	return 'warten';
}

/** Wie viele Desktop-Schritte nach rechts und danach nach links die anderen Desktops schließen. */
export function desktopSchritte(anzahl: number, index: number): { rechts: number; links: number } | null {
	if (!Number.isInteger(anzahl) || !Number.isInteger(index)) return null;
	if (anzahl < 2 || index < 0 || index >= anzahl) return null;
	return { rechts: anzahl - 1 - index, links: index };
}

export function treffer(gespeichert: Fenster[], live: LiveFenster[]): { ziel: Fenster; ist: LiveFenster }[] {
	const frei = live.map((f) => ({ f, benutzt: false }));
	const aus: { ziel: Fenster; ist: LiveFenster }[] = [];
	for (const g of gespeichert) {
		const kandidaten = frei.filter((x) => !x.benutzt && x.f.prozess.toLowerCase() === g.prozess.toLowerCase());
		const best = kandidaten.find((x) => x.f.titel === g.titel)
			?? kandidaten.find((x) => g.titel.length >= 4 && x.f.titel.includes(g.titel.slice(0, 24)))
			?? kandidaten[0];
		if (!best) continue;
		best.benutzt = true;
		aus.push({ ziel: g, ist: best.f });
	}
	return aus;
}

/** Liegt die Mitte auf keinem Monitor mehr, rückt das Fenster auf den ersten sichtbaren. */
export function imSichtbaren(f: Fenster, monitore: Monitor[]): Fenster {
	const mx = f.x + f.b / 2, my = f.y + f.h / 2;
	const drin = monitore.some((m) => mx >= m.x && mx < m.x + m.b && my >= m.y && my < m.y + m.h);
	if (drin || !monitore.length) return f;
	const m = monitore[0];
	const b = Math.min(f.b, m.b), h = Math.min(f.h, m.h);
	return { ...f, b, h, x: Math.round(m.x + Math.max(0, (m.b - b) / 2)), y: Math.round(m.y + Math.max(0, (m.h - h) / 2)) };
}

export function zuege(gespeichert: Fenster[], live: LiveFenster[], monitore: Monitor[]): Zug[] {
	return treffer(gespeichert, live).map(({ ziel, ist }) => {
		const s = imSichtbaren(ziel, monitore);
		return {
			hwnd: ist.hwnd,
			x: Math.round(s.x), y: Math.round(s.y),
			b: Math.max(80, Math.round(s.b)), h: Math.max(60, Math.round(s.h)),
			mini: ziel.mini,
		};
	});
}
