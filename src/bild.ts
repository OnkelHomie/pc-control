/** Tastenbilder im Stil der Kommandozentrale: Icon im Feld, ein Wort darunter. */
import {
	mdiAlertCircle, mdiCircleOpacity, mdiContentSave, mdiCursorDefaultClickOutline, mdiDownload,
	mdiEject, mdiGestureTap, mdiMonitor, mdiMonitorMultiple, mdiMonitorOff, mdiPin, mdiPowerSleep,
	mdiViewDashboard, mdiWeatherSunny,
} from '@mdi/js';

const BLAU = '#4da3ff', GRUEN = '#3ddc84', GELB = '#ffc247', GRAU = '#9aa3b5', ROT = '#ff5a5f';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const alsBild = (svg: string) => 'data:image/svg+xml,' + encodeURIComponent(svg);

export function kachel(icon: string, text: string, farbe = BLAU, an = false): string {
	const gr = text.length > 12 ? 16 : text.length > 9 ? 18 : 20;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b202c"/><stop offset="1" stop-color="#0c0f15"/></linearGradient></defs><rect width="144" height="144" fill="url(#g)"/><rect x="33" y="16" width="78" height="78" rx="22" fill="${farbe}" fill-opacity="${an ? 1 : 0.18}"/><g transform="translate(48 31) scale(2)"><path d="${icon}" fill="${an ? '#12151c' : farbe}"/></g><text x="72" y="124" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="${gr}" font-weight="700" fill="#ffffff">${esc(text)}</text></svg>`;
}

export const fensterOben = () => kachel(mdiPin, 'Oben');
export const fensterDeckkraft = (prozent: number) => kachel(mdiCircleOpacity, `${prozent} %`);
export const fensterDurch = () => kachel(mdiCursorDefaultClickOutline, 'Durch');
export const desktopNeu = () => kachel(mdiMonitor, 'Neu');
export const desktopZu = () => kachel(mdiMonitorOff, 'Zu', ROT);
export const desktopAndere = () => kachel(mdiMonitorMultiple, 'Andere');
export const wach = (an: boolean) => an ? kachel(mdiWeatherSunny, 'Wach', GRUEN, true) : kachel(mdiPowerSleep, 'Schlaf', GRAU);
export const update = (wartet: boolean) => wartet ? kachel(mdiGestureTap, 'Nochmal', GELB, true) : kachel(mdiDownload, 'Update');
export const auswerfen = (buchstabe?: string) => kachel(mdiEject, buchstabe ? buchstabe.toUpperCase() : 'Raus', GELB);
export const buehne = (name: string, merken: boolean) => kachel(merken ? mdiContentSave : mdiViewDashboard, name, merken ? GELB : GRUEN, !merken);
export const hinweis = (text: string) => kachel(mdiAlertCircle, text.length > 14 ? text.slice(0, 13) + '…' : text, ROT, true);
