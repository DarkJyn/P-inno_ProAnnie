/**
 * Giới hạn số sa bàn 3D chạy cùng lúc trên một trang: trình duyệt chỉ cho ít context WebGL sống đồng thời
 * (và thế giới Annie đã dùng một cái). Sa bàn nào không lấy được chỗ thì ở lại bản 2D.
 */
export function createSlots(max: number): { tryAcquire(owner: object): boolean; release(owner: object): void } {
  const held = new Set<object>();
  return {
    tryAcquire(owner) {
      if (held.has(owner)) return true;
      if (held.size >= max) return false;
      held.add(owner);
      return true;
    },
    release(owner) {
      held.delete(owner);
    },
  };
}

/** Tối đa 4 sa bàn 3D sống cùng lúc trên một trang (Thư viện hình hiện 4 thẻ một màn hình; máy yếu sẽ tự hạ bậc theo tốc độ khung hình). */
export const dioramaSlots = createSlots(4);
