// Estado compartido entre las vistas.
export const S = { recs: [], cat: null, E: null, pending: new Set(), demo: false, sync: { state: "idle" }, kpiCache: new Map() };
export const ctx = { save: null, saveItem: null, render: null, scheduleSync: null };
