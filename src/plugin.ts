import { execFile, spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import streamDeck, { SingletonAction, type DidReceiveSettingsEvent, type KeyDownEvent, type WillAppearEvent } from '@elgato/streamdeck';
import * as bild from './bild.ts';
import {
	behalten, bestaetigen, laufwerk, szeneName, zuege,
	type Fenster, type LiveFenster, type Monitor,
} from './logik.ts';

type Taste = {
	isKey(): boolean;
	setImage(bild: string): Promise<void>;
	showOk(): Promise<void>;
	showAlert(): Promise<void>;
};

const HIER = dirname(fileURLToPath(import.meta.url));
const SKRIPT = join(HIER, 'werk.ps1');
const ID = 'com.benedictschlegel.pccontrol';
const DATEN = join(process.env.APPDATA ?? '.', 'PC Control');
const WACH_PID = join(DATEN, 'wach.pid');

type Antwort = { ok?: boolean; fehler?: string; hinweis?: string; fenster?: LiveFenster[]; monitore?: Monitor[]; detail?: string };

const FEHLER: Record<string, string> = {
	'kein-fenster': 'kein Fenster',
	'winget-fehlt': 'winget fehlt',
	'kein-laufwerk': 'kein Laufwerk',
	'desktop-unbekannt': 'unbekannt',
	'nichts-offen': 'nichts offen',
	'name': 'Name fehlt',
	'skript': 'Fehler',
};

function lauf(args: string[]): Promise<Antwort> {
	return new Promise((resolve) => {
		execFile('powershell.exe', ['-NoProfile', '-Sta', '-ExecutionPolicy', 'Bypass', '-File', SKRIPT, ...args], {
			windowsHide: true, timeout: 25_000, maxBuffer: 8_000_000,
		}, (err, stdout, stderr) => {
			const zeile = String(stdout).replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(Boolean).at(-1) ?? '';
			try { resolve(JSON.parse(zeile) as Antwort); }
			catch { resolve({ ok: false, fehler: 'skript', detail: (stderr || err?.message || zeile).slice(0, 180) }); }
		});
	});
}

async function zeig(action: Taste, svg: string) {
	if (action.isKey()) await action.setImage(bild.alsBild(svg));
}

async function rueck(action: Taste, antwort: Antwort, normal: string) {
	if (antwort.detail) streamDeck.logger.warn(antwort.detail);
	if (antwort.ok) { await action.showOk(); await zeig(action, normal); return; }
	await action.showAlert();
	await zeig(action, bild.hinweis(FEHLER[antwort.fehler ?? ''] ?? 'Fehler'));
	setTimeout(() => void zeig(action, normal), 2500);
}

function wachLaeuft(): boolean {
	return pidLebt(wachPid);
}
let wachPid = 0;
async function wachLesen() {
	try { wachPid = Number(await readFile(WACH_PID, 'utf8')) || 0; } catch { wachPid = 0; }
	if (wachPid && !pidLebt(wachPid)) { wachPid = 0; await rm(WACH_PID, { force: true }); }
}
function pidLebt(pid: number): boolean {
	if (!pid) return false;
	try { process.kill(pid, 0); return true; } catch { return false; }
}

type Json = string | number | boolean | null | undefined;
type FensterWahl = { art?: 'oben' | 'deckkraft' | 'durch'; deckkraft?: number; [key: string]: Json };
class FensterTaste extends SingletonAction<FensterWahl> {
	override readonly manifestId = `${ID}.fenster`;
	bild(s: FensterWahl) {
		const art = s.art ?? 'oben';
		if (art === 'oben') return bild.fensterOben();
		if (art === 'durch') return bild.fensterDurch();
		return bild.fensterDeckkraft(s.deckkraft ?? 80);
	}
	override async onWillAppear(ev: WillAppearEvent<FensterWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<FensterWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onKeyDown(ev: KeyDownEvent<FensterWahl>) {
		const s = ev.payload.settings, art = s.art ?? 'oben';
		const p = String(s.deckkraft ?? 80);
		const antwort = await lauf(art === 'oben' ? ['oben'] : [art, p]);
		await rueck(ev.action, antwort, this.bild(s));
	}
}

type DesktopWahl = { art?: 'neu' | 'zu' | 'andere'; [key: string]: Json };
class DesktopTaste extends SingletonAction<DesktopWahl> {
	override readonly manifestId = `${ID}.desktop`;
	bild(s: DesktopWahl) {
		const art = s.art ?? 'neu';
		if (art === 'zu') return bild.desktopZu();
		if (art === 'andere') return bild.desktopAndere();
		return bild.desktopNeu();
	}
	override async onWillAppear(ev: WillAppearEvent<DesktopWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DesktopWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onKeyDown(ev: KeyDownEvent<DesktopWahl>) {
		const s = ev.payload.settings;
		await rueck(ev.action, await lauf(['desktop', s.art ?? 'neu']), this.bild(s));
	}
}

class WachTaste extends SingletonAction {
	override readonly manifestId = `${ID}.wach`;
	override async onWillAppear(ev: WillAppearEvent) { await wachLesen(); if (ev.action.isKey()) await zeig(ev.action, bild.wach(wachLaeuft())); }
	override async onKeyDown(ev: KeyDownEvent) {
		await wachLesen();
		if (wachLaeuft()) {
			try { process.kill(wachPid); } catch { /* schon weg */ }
			wachPid = 0;
			await rm(WACH_PID, { force: true });
			await ev.action.showOk();
		} else {
			const kind = spawn('powershell.exe', ['-NoProfile', '-Sta', '-ExecutionPolicy', 'Bypass', '-File', SKRIPT, 'wach'], { detached: true, stdio: 'ignore', windowsHide: true });
			if (!kind.pid) { await ev.action.showAlert(); return; }
			kind.unref();
			wachPid = kind.pid;
			await mkdir(DATEN, { recursive: true });
			await writeFile(WACH_PID, String(wachPid));
			await ev.action.showOk();
		}
		for (const a of this.actions) if (a.isKey()) await zeig(a, bild.wach(wachLaeuft()));
	}
}

type LaufwerkWahl = { laufwerk?: string; [key: string]: Json };
class AuswerfenTaste extends SingletonAction<LaufwerkWahl> {
	override readonly manifestId = `${ID}.auswerfen`;
	bild(s: LaufwerkWahl) { return bild.auswerfen(s.laufwerk?.trim() || undefined); }
	override async onWillAppear(ev: WillAppearEvent<LaufwerkWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<LaufwerkWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onKeyDown(ev: KeyDownEvent<LaufwerkWahl>) {
		const s = ev.payload.settings;
		const letter = laufwerk(s.laufwerk);
		if (letter === null) { await rueck(ev.action, { ok: false, fehler: 'kein-laufwerk' }, this.bild(s)); return; }
		await rueck(ev.action, await lauf(['auswerfen', letter]), this.bild(s));
	}
}

class UpdateTaste extends SingletonAction {
	override readonly manifestId = `${ID}.aktualisieren`;
	#seit = new Map<string, number>();
	override async onWillAppear(ev: WillAppearEvent) { if (ev.action.isKey()) await zeig(ev.action, bild.update(false)); }
	override async onKeyDown(ev: KeyDownEvent) {
		const jetzt = Date.now();
		if (bestaetigen(this.#seit.get(ev.action.id), jetzt) === 'warten') {
			this.#seit.set(ev.action.id, jetzt);
			await zeig(ev.action, bild.update(true));
			setTimeout(() => { this.#seit.delete(ev.action.id); void zeig(ev.action, bild.update(false)); }, 3000);
			return;
		}
		this.#seit.delete(ev.action.id);
		await rueck(ev.action, await lauf(['winget']), bild.update(false));
	}
}

type BuehneWahl = { name?: string; art?: 'merken' | 'stellen'; [key: string]: Json };
class BuehneTaste extends SingletonAction<BuehneWahl> {
	override readonly manifestId = `${ID}.buehne`;
	bild(s: BuehneWahl) {
		const name = szeneName(s.name ?? '') ?? 'Name';
		return bild.buehne(name, s.art === 'merken');
	}
	datei(name: string) { return join(DATEN, 'buehnen', `${name}.json`); }
	override async onWillAppear(ev: WillAppearEvent<BuehneWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<BuehneWahl>) { if (ev.action.isKey()) await zeig(ev.action, this.bild(ev.payload.settings)); }
	override async onKeyDown(ev: KeyDownEvent<BuehneWahl>) {
		const s = ev.payload.settings;
		try { await this.druck(ev, s); }
		catch (e) { await rueck(ev.action, { ok: false, fehler: 'skript', detail: e instanceof Error ? e.message : '' }, this.bild(s)); }
	}
	async druck(ev: KeyDownEvent<BuehneWahl>, s: BuehneWahl) {
		const name = szeneName(s.name ?? '');
		if (!name) { await rueck(ev.action, { ok: false, fehler: 'name' }, this.bild(s)); return; }
		const gelesen = await lauf(['lesen']);
		if (!gelesen.ok || !gelesen.fenster) { await rueck(ev.action, gelesen, this.bild(s)); return; }
		const live = gelesen.fenster.filter((f) => behalten(f.prozess, f.titel, f.b, f.h));
		if (s.art === 'merken') {
			const fenster: Fenster[] = live.map(({ hwnd: _hwnd, ...rest }) => rest);
			if (!fenster.length) { await rueck(ev.action, { ok: false, fehler: 'nichts-offen' }, this.bild(s)); return; }
			await mkdir(join(DATEN, 'buehnen'), { recursive: true });
			await writeFile(this.datei(name), JSON.stringify({ name, fenster, monitore: gelesen.monitore ?? [] }));
			await ev.action.showOk();
			return;
		}
		let gespeichert: Fenster[] = [];
		try { gespeichert = JSON.parse(await readFile(this.datei(name), 'utf8')).fenster ?? []; }
		catch { await rueck(ev.action, { ok: false, fehler: 'nichts-offen' }, this.bild(s)); return; }
		const bewegung = zuege(gespeichert, live, gelesen.monitore ?? []);
		if (!bewegung.length) { await rueck(ev.action, { ok: false, fehler: 'nichts-offen' }, this.bild(s)); return; }
		const pfad = join(DATEN, 'zug.json');
		await mkdir(DATEN, { recursive: true });
		await writeFile(pfad, JSON.stringify({ zuege: bewegung }));
		await rueck(ev.action, await lauf(['setzen', pfad]), this.bild(s));
	}
}

streamDeck.actions.registerAction(new FensterTaste());
streamDeck.actions.registerAction(new DesktopTaste());
streamDeck.actions.registerAction(new WachTaste());
streamDeck.actions.registerAction(new AuswerfenTaste());
streamDeck.actions.registerAction(new UpdateTaste());
streamDeck.actions.registerAction(new BuehneTaste());
await streamDeck.connect();
await wachLesen();
