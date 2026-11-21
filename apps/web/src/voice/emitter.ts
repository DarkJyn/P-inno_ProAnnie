import type { VoiceEvents } from "./types";

type Listener<K extends keyof VoiceEvents> = (p: VoiceEvents[K]) => void;

/** Emitter có kiểu; listener ném lỗi không làm hỏng luồng voice. */
export class VoiceEmitter {
  private listeners: { [K in keyof VoiceEvents]?: Set<Listener<K>> } = {};

  on<K extends keyof VoiceEvents>(ev: K, cb: Listener<K>): () => void {
    let set = this.listeners[ev] as Set<Listener<K>> | undefined;
    if (!set) {
      set = new Set();
      (this.listeners as Record<string, Set<Listener<K>>>)[ev] = set;
    }
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  }

  emit<K extends keyof VoiceEvents>(ev: K, payload: VoiceEvents[K]): void {
    const set = this.listeners[ev] as Set<Listener<K>> | undefined;
    if (!set) return;
    for (const cb of [...set]) {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[voice] listener "${String(ev)}" threw`, err);
      }
    }
  }
}
