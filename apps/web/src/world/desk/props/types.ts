import type { Toy } from "./toy";

/** Nặn một món vào `toy`. Kích thước và chỗ đứng do bảng NATURAL lo. */
export type Sculptor = (toy: Toy) => void;
