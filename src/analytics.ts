/**
 * Google Analytics, for the Firebase project krugoualchemysort. Nothing is loaded, stored or sent until the player
 * says yes. The ID comes from .env.production, so there are no statistics while developing.
 */
const ID: string = import.meta.env?.VITE_GA_ID ?? '';

/** Whether there is anything to ask the player about. */
export const HAS_STATS = ID !== '';

declare global {
  interface Window { dataLayer?: unknown[] }
}

let on = false;
let loaded = false;

function gtag(..._args: unknown[]): void {
  // Google's script reads the arguments object itself; an array is ignored.
  (window.dataLayer ??= []).push(arguments);
}

/** Turns the statistics on or off, at the player's word. */
export function allowStats(yes: boolean): void {
  if (!HAS_STATS) return;
  on = yes;
  Object.assign(window, { [`ga-disable-${ID}`]: !yes });
  if (!yes) {
    forget();
    return;
  }
  if (loaded) return;
  loaded = true;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // The other games on krugou.github.io are none of its business.
    cookie_path: new URL('.', location.href).pathname,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(script);
}

export function track(event: string, details: Record<string, string | number | boolean>): void {
  if (on) gtag('event', event, details);
}

/** Removes the cookies that Google Analytics has set. */
export function forget(): void {
  const path = new URL('.', location.href).pathname;
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (name !== '_ga' && name !== `_ga_${ID.slice(2)}`) continue;
    for (const domain of ['', `; domain=${location.hostname}`]) document.cookie = `${name}=; path=${path}${domain}; max-age=0`;
  }
}
