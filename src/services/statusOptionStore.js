import { useEffect, useMemo, useState } from 'react';

/**
 * One local registry for custom status names, kept per module scope.
 * A custom status belongs to the module that created it and never leaks into
 * another module's option list.
 */
const STORAGE_KEY = 'md-status-option-sets-v1';
const EVENT = 'md-status-options-changed';

export function cleanStatusName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

function normalizeList(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const output = [];
  value.forEach((row) => {
    const clean = cleanStatusName(row);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    output.push(clean);
  });
  return output;
}

function readRegistry() {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const registry = {};
    Object.entries(parsed).forEach(([scope, list]) => {
      registry[scope] = normalizeList(list);
    });
    return registry;
  } catch {
    return {};
  }
}

function writeRegistry(registry) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(registry));
  } catch {
    // Storage is unavailable. The in-memory list still works for this session.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Read the custom status names stored for one module scope. */
export function readStatusOptions(scope) {
  return readRegistry()[scope] || [];
}

/**
 * Add one custom status name to a module scope.
 * Returns { status } on success or { error } with a readable message.
 */
export function addStatusOption(scope, name, taken = []) {
  const clean = cleanStatusName(name);
  if (!clean) return { error: 'Enter a status name.' };
  if (clean.length > 40) return { error: 'Use 40 characters or fewer.' };

  const registry = readRegistry();
  const current = registry[scope] || [];
  const existing = [...taken, ...current].find(
    (row) => cleanStatusName(row).toLowerCase() === clean.toLowerCase(),
  );
  if (existing) return { error: `"${cleanStatusName(existing)}" already exists.` };

  registry[scope] = [...current, clean];
  writeRegistry(registry);
  return { status: clean };
}

/** Subscribe to registry changes from any form. */
export function subscribeStatusOptions(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

/**
 * Custom status options for one scope, merged with the module's built-in list.
 * Keeps the same option for every record of that module.
 */
export function useStatusOptionSet(scope, baseOptions = []) {
  const [custom, setCustom] = useState(() => readStatusOptions(scope));

  useEffect(() => {
    setCustom(readStatusOptions(scope));
    return subscribeStatusOptions(() => setCustom(readStatusOptions(scope)));
  }, [scope]);

  const options = useMemo(() => {
    const seen = new Set();
    const merged = [];
    [...baseOptions, ...custom].forEach((row) => {
      const clean = cleanStatusName(row);
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(clean);
    });
    return merged;
  }, [baseOptions, custom]);

  const add = (name) => addStatusOption(scope, name, baseOptions);

  return { custom, options, add };
}
