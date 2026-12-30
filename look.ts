import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

export type Look = 'light' | 'dark' | 'device';

/** Colors that change between the light and dark look. The rest are in theme.ts. */
const light = {
  page: '#FFFFFF', // behind everything
  ink: '#34143A', // text
  accent: '#A61E68', // links, icons and the chosen thing
  petal: '#F8EDF5', // quiet surfaces and fields
  line: '#E6D3E3',
  mute: '#775F7C', // secondary text
  alert: '#C22B35', // errors, and anything that deletes
};

const dark: typeof light = {
  page: '#1C1020',
  ink: '#F8ECF6',
  accent: '#FF8FC4',
  petal: '#2F1C35',
  line: '#4C3353',
  mute: '#C4A9C9',
  alert: '#FF949B',
};

const web = Platform.OS === 'web';
const names = Object.keys(light) as (keyof typeof light)[];
const asStyle = (look: typeof light) => names.map((name) => `--${name}: ${look[name]};`).join(' ');

/** On the web these are CSS variables, so the whole app changes at once. Phone apps are always light. */
export const lookColors = web ? (Object.fromEntries(names.map((name) => [name, `var(--${name})`])) as typeof light) : light;

/** Phone apps don't have the dark look yet. */
export const canChangeLook = web;

const saveAs = 'cookmate-look';
const listeners = new Set<() => void>();
let look: Look = 'light';

const show = () => {
  const useDark = look === 'dark' || (look === 'device' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.look = useDark ? 'dark' : 'light';
};

if (web) {
  const style = document.createElement('style');
  style.textContent = `:root { ${asStyle(light)} color-scheme: light; } :root[data-look=dark] { ${asStyle(dark)} color-scheme: dark; } body { background: var(--page); }`;
  document.head.appendChild(style);
  try {
    const saved = window.localStorage.getItem(saveAs);
    if (saved === 'dark' || saved === 'device') look = saved;
  } catch {} // Private windows can refuse storage. The light look still works.
  show();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', show);
}

export const setLook = (next: Look) => {
  look = next;
  show();
  try { window.localStorage.setItem(saveAs, next); } catch {}
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useLook = () => useSyncExternalStore(subscribe, () => look, () => look);
