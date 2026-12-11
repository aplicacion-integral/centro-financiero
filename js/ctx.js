// Estado compartido entre las vistas.
export const S = { recs: [], cat: null, E: null, pending: new Set(), demo: false, sync: { state: "idle" }, kpiCache: new Map(),
  // Modo seguro: registros que no se pueden usar (formato no válido o que hacen fallar el cálculo) y fallo que impide arrancar
  apartados: [], fallo: null };
export const ctx = { save: null, saveItem: null, render: null, scheduleSync: null };
