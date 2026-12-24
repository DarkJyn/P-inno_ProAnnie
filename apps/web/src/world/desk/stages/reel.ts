/**
 * Cuộn diễn: các động tác xếp hàng, làm XONG cái này mới tới cái kia. Nhờ vậy mỗi lúc chỉ một thứ chuyển động,
 * và đổi nhịp giữa chừng (focus_step tới sớm) chỉ làm cuộn chạy nhanh hơn chứ không nhảy cóc.
 */
export interface Move {
  /** Giây. */
  dur: number;
  /** u: 0 → 1. Lần cuối luôn được gọi với đúng 1. */
  run?(u: number): void;
  start?(): void;
  end?(): void;
}

/** Tốc độ khi còn việc của nhịp cũ mà nhịp mới đã tới. */
const RUSH = 3.4;

export class Reel {
  private list: Move[] = [];
  private at = 0;
  private live = false;
  private hurry = false;

  /** still: người dùng tắt chuyển động → mọi động tác xong ngay. */
  constructor(private readonly still: () => boolean) {}

  get idle(): boolean {
    return this.list.length === 0;
  }

  push(...moves: Move[]): void {
    this.list.push(...moves);
    if (this.still()) this.flush();
  }

  wait(dur: number): void {
    this.push({ dur });
  }

  /** Gọi trước khi xếp nhịp mới: phần còn dở chạy nhanh cho kịp lời Annie. */
  rush(): void {
    if (this.list.length) this.hurry = true;
  }

  /** Xếp nhịp mới xong thì phần mới chạy đúng tốc độ. */
  calm(): void {
    this.push({ dur: 0, end: () => (this.hurry = false) });
  }

  flush(): void {
    while (this.list.length) this.finish(this.list[0]!);
  }

  clear(): void {
    this.list = [];
    this.live = this.hurry = false;
    this.at = 0;
  }

  private begin(m: Move): void {
    if (this.live) return;
    this.live = true;
    m.start?.();
  }

  private finish(m: Move): void {
    this.begin(m);
    m.run?.(1);
    this.list.shift();
    this.live = false;
    m.end?.();
  }

  tick(dt: number): void {
    if (this.still()) return this.flush();
    let left = dt * (this.hurry ? RUSH : 1);
    while (this.list.length) {
      const m = this.list[0]!;
      this.begin(m);
      if (this.at + left < m.dur) {
        this.at += left;
        m.run?.(this.at / m.dur);
        return;
      }
      left -= m.dur - this.at;
      this.at = 0;
      this.finish(m);
    }
    this.hurry = false;
  }
}
