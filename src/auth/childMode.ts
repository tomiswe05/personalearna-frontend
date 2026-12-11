// "Learn as {child}": a parent acts for one of their child profiles.
// Kept per tab (sessionStorage), so another tab can stay in the parent's own view.
// While it is on, every API request carries ?childId= (see api/client.ts).

const KEY = 'personalearn.childMode';

export interface ActiveChild {
  childId: string;
  name: string;
}

export const childMode = {
  get(): ActiveChild | null {
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as ActiveChild) : null;
    } catch {
      return null;
    }
  },
  set(child: ActiveChild) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(child));
    } catch {
      // blocked storage: child mode lasts until reload
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // nothing to clear
    }
  },
};
