/** Cỡ bày trên bàn: hơn kém rõ ràng mà vật bé vẫn đủ lớn để nhìn. */

/** Cỡ ngoài đời, cm. Chỉ dùng để biết con nào to hơn và hơn nhiều hay ít. */
const REAL: Record<string, number> = {
  ant: 0.6, bee: 1.5, seed: 1, caterpillar: 4, chrysalis: 3, cocoon: 4, tadpole: 3, worm: 9, snail: 4, butterfly: 7, egg: 6, chick: 8, mouse: 9, frog: 9, bird: 15,
  fish: 25, turtle: 35, duck: 45, chicken: 45, rabbit: 35, cat: 45, eagle: 90, dog: 90, fox: 65, snake: 120, monkey: 55, pig: 130, tiger: 190, cow: 240, buffalo: 250, horse: 240, elephant: 420, whale: 1800,
  strawberry: 4, candy: 4, cookie: 7, grapes: 14, apple: 8, orange: 8, mango: 11, banana: 18, carrot: 18, corn: 20, bread: 25, cake: 25, watermelon: 32,
  grass: 20, mushroom: 9, leaf: 10, flower: 35, sunflower: 160, sprout: 10, plant: 60, cactus: 90, tree: 700, "palm-tree": 900, mountain: 200000, sun: 1.4e11, moon: 3.5e8, earth: 1.3e9, star: 1.4e11, cloud: 1e5,
  coin: 2.5, tooth: 1.5, crayon: 8, pencil: 18, toothbrush: 18, ruler: 20, cup: 10, soap: 9, ball: 22, balloon: 30, block: 5, lightbulb: 10, book: 25, stone: 12, umbrella: 95, hand: 12, bone: 30,
  baby: 70, boy: 120, girl: 120, adult: 170, grandma: 155, grandpa: 165, bike: 110, motorbike: 130, car: 420, bus: 1100, boat: 900, ship: 12000, train: 9000, plane: 4500, rocket: 5000, house: 800, school: 2000,
};

export const realSize = (prop: string): number => REAL[prop] ?? 30;

/** Nén theo cấp mười: gấp 10 lần ngoài đời chỉ còn hơn hai lần trên bàn. Lớn nhất = `biggest`. */
export function shrink(real: readonly number[], biggest: number, least: number): number[] {
  const most = Math.max(...real);
  return real.map((r) => Math.max(least, biggest / (1 + 1.25 * Math.log10(most / r))));
}

export const naturalSizes = (props: readonly string[], biggest: number): number[] => shrink(props.map(realSize), biggest, 0.62);
