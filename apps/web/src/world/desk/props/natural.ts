/** Cỡ tự nhiên trên bàn (cạnh dài nhất, đơn vị thế giới; Annie cao khoảng 2,8) và góc quay cho dáng đẹp nhất. */
export interface Natural {
  size: number;
  /** Góc quay quanh trục đứng, radian. */
  yaw?: number;
}

export const NATURAL: Record<string, Natural> = {
  // con vật
  cat: { size: 1.55, yaw: -0.22 }, dog: { size: 1.55, yaw: 0.2 }, fox: { size: 1.6, yaw: -0.2 }, rabbit: { size: 1.65, yaw: 0.15 }, mouse: { size: 1.1, yaw: -0.18 },
  pig: { size: 1.45, yaw: 0.2 }, cow: { size: 1.7, yaw: -0.18 }, tiger: { size: 1.65, yaw: -0.2 }, monkey: { size: 1.5, yaw: -0.15 }, elephant: { size: 1.95, yaw: -0.5 },
  frog: { size: 1.1, yaw: 0.18 }, tadpole: { size: 1.0, yaw: -0.35 }, fish: { size: 1.35, yaw: 0.32 }, whale: { size: 1.9, yaw: 0.45 }, duck: { size: 1.25, yaw: 0.5 },
  bird: { size: 1.1, yaw: 0.5 }, chick: { size: 0.9, yaw: 0.2 }, chicken: { size: 1.5, yaw: 0.45 }, egg: { size: 0.78 }, ant: { size: 0.95, yaw: 0.62 }, bee: { size: 0.95, yaw: 0.95 },
  butterfly: { size: 1.35, yaw: 0.12 }, caterpillar: { size: 1.4, yaw: 0.18 }, chrysalis: { size: 1.5 }, worm: { size: 1.15, yaw: 0.1 }, snail: { size: 1.15, yaw: 0.35 }, turtle: { size: 1.35, yaw: 0.35 },
  // trái cây, cây cỏ
  apple: { size: 0.95 }, banana: { size: 1.25, yaw: 0.25 }, orange: { size: 0.95 }, mango: { size: 1.0, yaw: 0.1 }, strawberry: { size: 0.85, yaw: 0.1 }, grapes: { size: 1.1 },
  watermelon: { size: 1.35, yaw: 0.35 }, carrot: { size: 1.35, yaw: 0.35 }, corn: { size: 1.3 }, bread: { size: 1.35, yaw: 0.35 }, cookie: { size: 0.9, yaw: 0.35 }, candy: { size: 1.1, yaw: 0.25 }, cake: { size: 1.5 },
  tree: { size: 2.2 }, sprout: { size: 1.1, yaw: 0.2 }, seed: { size: 0.62, yaw: 0.3 }, leaf: { size: 1.25, yaw: 0.25 }, flower: { size: 1.45, yaw: 0.15 }, sunflower: { size: 1.7, yaw: 0.15 },
  plant: { size: 1.6 }, grass: { size: 1.0 }, mushroom: { size: 1.1 }, cactus: { size: 1.4, yaw: 0.15 }, wood: { size: 1.4, yaw: 0.5 },
  // đồ vật
  star: { size: 1.15, yaw: 0.15 }, ball: { size: 1.1 }, balloon: { size: 1.95 }, block: { size: 1.0, yaw: 0.5 }, pencil: { size: 1.6, yaw: 0.2 }, crayon: { size: 1.3, yaw: 0.2 }, book: { size: 1.35, yaw: 0.55 },
  cup: { size: 1.05, yaw: -0.3 }, coin: { size: 0.95, yaw: 0.35 }, gift: { size: 1.2, yaw: 0.55 }, umbrella: { size: 1.75, yaw: 0.2 }, house: { size: 1.75, yaw: 0.5 }, heart: { size: 1.05, yaw: 0.15 },
  stone: { size: 1.1 }, soap: { size: 1.25, yaw: 0.25 }, lightbulb: { size: 1.25 }, circle: { size: 1.2, yaw: 0.3 }, square: { size: 1.2, yaw: 0.3 }, triangle: { size: 1.3, yaw: 0.3 }, rectangle: { size: 1.45, yaw: 0.3 },
  // trời đất
  sun: { size: 1.75, yaw: 0.12 }, moon: { size: 1.6, yaw: 0.1 }, earth: { size: 1.6 }, cloud: { size: 1.55 }, "water-drop": { size: 1.15 }, rain: { size: 1.75 }, rainbow: { size: 1.85, yaw: 0.2 }, ice: { size: 1.1, yaw: 0.1 }, mountain: { size: 1.85 },
  // thân thể, xe
  hand: { size: 1.4, yaw: 0.2 }, tooth: { size: 1.15, yaw: 0.15 }, bone: { size: 1.2, yaw: 0.35 }, car: { size: 1.6, yaw: 0.5 }, bus: { size: 1.9, yaw: 0.5 }, boat: { size: 1.6, yaw: 0.35 },
};

/** Vật dựng từ tranh giấy: cỡ mặc định theo nhóm, riêng vài khóa cần to / nhỏ hơn. */
export const PAPER_SIZE = 1.5;
export const PAPER_SIZES: Record<string, number> = {
  adult: 1.8, grandma: 1.75, grandpa: 1.75, family: 1.9, baby: 1.35, boy: 1.6, girl: 1.6,
  train: 1.9, plane: 1.7, ship: 1.8, bike: 1.6, motorbike: 1.6, rocket: 1.75, "traffic-light": 1.6, school: 1.9,
  "palm-tree": 1.9, rice: 1.5, buffalo: 1.7, horse: 1.7, eagle: 1.5, snake: 1.3,
  milk: 1.25, "rice-bowl": 1.25, pizza: 1.35, toothbrush: 1.4, ruler: 1.4, "glass-water": 1.2, clock: 1.4,
  check: 1.15, cross: 1.15, plus: 1.05, minus: 1.05, "arrow-up": 1.15, "arrow-down": 1.15, "arrow-right": 1.15, sparkle: 1.15,
};
