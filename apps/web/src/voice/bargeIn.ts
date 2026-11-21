/**
 * Cổng mic cho barge-in (thuần, test được). Ở chế độ "tap", khung mic bị bỏ (không gửi, không đệm)
 * trong lúc Annie đang nói; mở lại khi Annie nói xong hoặc khi bé chạm để ngắt lời.
 */
import type { BargeInMode } from "./config";

export class MicGate {
  private annieSpeaking = false;

  constructor(readonly mode: BargeInMode) {}

  setAnnieSpeaking(speaking: boolean): void {
    this.annieSpeaking = speaking;
  }

  /** true = được gửi khung mic lên Live. */
  get open(): boolean {
    return this.mode === "voice" || !this.annieSpeaking;
  }
}
