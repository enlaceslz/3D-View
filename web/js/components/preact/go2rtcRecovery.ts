/**
 * Avisa os players quando a API do go2rtc volta depois de uma queda.
 *
 * A escada de retry do player pode levar dezenas de segundos; em um Mural
 * sem operador isso atrasa a retomada mesmo com o go2rtc já disponível.
 * Um único observador compartilhado consulta a API a cada segundo e emite
 * `recovered` na transição de queda para retorno. Cada célula inscrita
 * tenta reconectar na hora. A queda só é confirmada após duas falhas
 * seguidas, para que um erro isolado de rede não derrube um player bom.
 */

type Listener = () => void;

const RECOVERY_EVENT = 'recovered';
const POLL_INTERVAL_MS = 1000;
const FAILURES_TO_MARK_DOWN = 2;

const events = new EventTarget();
let listeners = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let up = true;
let failures = 0;
let sawDown = false;

async function poll(): Promise<void> {
  let reachable = false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch('/go2rtc/api/streams', {
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      signal: controller.signal,
    });
    reachable = response.ok;
  } catch {
    reachable = false;
  } finally {
    clearTimeout(timer);
  }
  if (reachable) {
    failures = 0;
    if (sawDown) {
      sawDown = false;
      events.dispatchEvent(new Event(RECOVERY_EVENT));
    }
    up = true;
    return;
  }
  failures += 1;
  if (failures >= FAILURES_TO_MARK_DOWN) {
    sawDown = true;
    up = false;
  }
}

export function subscribeGo2rtcRecovery(listener: Listener): () => void {
  events.addEventListener(RECOVERY_EVENT, listener);
  listeners += 1;
  if (!timer) {
    void poll();
    timer = setInterval(() => { void poll(); }, POLL_INTERVAL_MS);
  }
  return () => {
    events.removeEventListener(RECOVERY_EVENT, listener);
    listeners -= 1;
    if (listeners <= 0) {
      listeners = 0;
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
    }
  };
}

export function go2rtcIsDown(): boolean {
  return !up;
}
