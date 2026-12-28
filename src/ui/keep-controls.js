// UI (page MAIN world, in ui.js): Twitch hides the player's controls 5 s after
// the mouse stops, or once it leaves the player, and the counter's panel,
// inside them, went too, even while you were reading it.
import { ui } from './ui-state.js';

/** How often Twitch is told the player is in use (it hides the controls after 5 s). */
const EVERY_MS = 2000;
/** The player's element whose events tell Twitch it is in use. */
const PLAYER = '[data-a-target="video-ref"]';
/**
 * What makes Twitch hide them at once: the mouse leaving, or the focus lost (the
 * counter's button is replaced when it's redrawn).
 */
const HIDING = ['mouseleave', 'focusout'];
let timer = null,
  player = null;

/** Listens to another player element (null: none). */
function listenTo(next) {
  if (next === player) return;
  for (const type of HIDING) {
    if (player) player.removeEventListener(type, tell);
    if (next) next.addEventListener(type, tell);
  }
  player = next;
}

/**
 * Tells Twitch the player is in use, as when the keyboard focus enters it: that
 * always starts its 5 s again (mouse moves don't, while the controls are
 * shown). Sent to that element alone (no bubbling).
 */
function tell() {
  if (!ui.badge.isConnected || document.hidden) return;
  listenTo(ui.badge.closest(PLAYER));
  if (player) player.dispatchEvent(new FocusEvent('focusin', { composed: true }));
}

/** Keeps the player's controls shown while the counter's panel is open. */
export function keepControlsShown(open) {
  clearInterval(timer);
  timer = null;
  if (open) {
    tell();
    timer = setInterval(tell, EVERY_MS);
  } else listenTo(null);
}
