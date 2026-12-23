// Diario del sistema: sesiones de uso, sincronizaciones, importaciones del Excel y actividad.
// Cada dispositivo escribe un archivo por día («log-AAAA-MM-DD-dispositivo»), que se sincroniza como el resto.
import { store } from "./store.js";
import { today } from "./util.js";
import { limpiarRegistro } from "./numeros.js";
let dev = null, buf = [], session = null, persist = null, flushT = null, tick = null, hiddenAt = 0;
export function deviceInfo() {
  const ua = navigator.userAgent;
  const kind = /iPad|Tablet/i.test(ua) ? "Tableta" : /Mobi|Android|iPhone/i.test(ua) ? "Móvil" : "Ordenador";
  const os = /Windows/i.test(ua) ? "Windows" : /iPhone|iPad|iOS/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Otro";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "aplicación instalada" : "navegador";
  return { kind, os, br, app, label: `${kind} · ${os} · ${br} (${app})` };
}
export async function initLog(persistFn) {
  persist = persistFn;
  let id = await store.getMeta("deviceId"); if (!id) { id = Math.random().toString(36).slice(2, 10); await store.setMeta("deviceId", id); }
  dev = { id, ...deviceInfo(), name: (await store.getMeta("device")) || "" };
  startSession();
  tick = setInterval(() => { if (document.visibilityState === "visible" && session) { session.activo += 30; session.fin = new Date().toISOString(); } }, 30000);
  setInterval(() => flush(), 5 * 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); if (session) session.fin = new Date().toISOString(); flush(); }
    else if (hiddenAt && Date.now() - hiddenAt > 30 * 60000) { flush(); startSession(); }
  });
  window.addEventListener("pagehide", () => flush());
}
function startSession() { session = { k: "sesion", sid: Math.random().toString(36).slice(2, 10), t: new Date().toISOString(), inicio: new Date().toISOString(), fin: new Date().toISOString(), activo: 0, disp: dev.label }; schedule(5000); }
export function setDeviceName(n) { if (dev) dev.name = n; }
export function logEvent(k, data = {}) { buf.push(limpiarRegistro({ t: new Date().toISOString(), k, ...data }, true)); schedule(); }   // sin números de cuenta (S4-01)
function schedule(ms = 4000) { clearTimeout(flushT); flushT = setTimeout(flush, ms); }
// Las escrituras del diario van en fila: dos flush() a la vez (al ocultar y al cerrar la página) leían el mismo registro del
// día y el segundo borraba los eventos que acababa de guardar el primero.
let cola = Promise.resolve();
export function flush() { cola = cola.then(flush0, flush0); return cola; }
async function flush0() {
  if (!persist || !dev) return;
  const items = buf; buf = [];
  const byDate = new Map(); for (const it of items) { const d = it.t.slice(0, 10); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(it); }
  if (session) { const d = session.inicio.slice(0, 10); if (!byDate.has(d)) byDate.set(d, []); }
  for (const [d, its] of byDate) {
    const id = `log-${d}-${dev.id}`; const old0 = await store.get(id), old = old0 && Array.isArray(old0.items) && !old0.anulado ? old0 : { id, tipo: "diario", fecha: d, devId: dev.id, items: [], anulado: false, creado: old0?.creado || new Date().toISOString() };
    const rec = { ...old, dev: dev.name, devKind: dev.label, items: [...old.items, ...its] };
    if (session && session.inicio.slice(0, 10) === d) { const i = rec.items.findIndex((x) => x.sid === session.sid); if (i >= 0) rec.items[i] = { ...session }; else rec.items.push({ ...session }); }
    if (its.length || session) await persist(rec);
  }
}
export const currentDevice = () => dev;
