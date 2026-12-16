export type Point = { x: number; y: number };
export type PlantFocus = readonly [number, number];

export const stageImages = {
  poster: "/images/scanner-woodland.webp",
  background: "/images/scanner-ground.webp",
  lagundi: "/images/scanner-lagundi.png",
  tawa: "/images/scanner-tawa-tawa.png",
};

const subjects = [
  { desktopX: .273, mobileX: .285, ground: .748, size: .595, mobileSize: .38, aim: .5 },
  { desktopX: .732, mobileX: .735, ground: .777, size: .25, mobileSize: .181, aim: .54 },
];

export function stageCrop(width: number, height: number) {
  const aspect = width / height;
  const scaleX = Math.min(1, aspect / (16 / 9));
  const scaleY = Math.min(1, (16 / 9) / aspect);
  return { scaleX, scaleY, offsetX: (1 - scaleX) / 2, offsetY: (1 - scaleY) / 2 };
}

export function plantLayout(width: number, height: number, index: number) {
  const { scaleX, scaleY, offsetX, offsetY } = stageCrop(width, height);
  const plant = subjects[index];
  const portrait = width / height < 1.25;
  const x = portrait ? plant.mobileX : (plant.desktopX - offsetX) / scaleX;
  const ground = (plant.ground - offsetY) / scaleY;
  const size = portrait ? Math.min(plant.mobileSize, width / height * plant.size * 1.32) : Math.min(.69, plant.size / scaleY);
  return { x, ground, size, aim: (ground - size * plant.aim) * height };
}

export function targetPoint(width: number, height: number, index: number) {
  const { x, aim } = plantLayout(width, height, index);
  return { x: x * width, y: aim };
}

export function plantDistance(point: Point, target: Point, width: number, height: number) {
  return Math.hypot((point.x - target.x) / Math.min(180, width * .25), (point.y - target.y) / Math.min(160, height * .19));
}

export function nearestPlant(point: Point, width: number, height: number, previous: number | null) {
  const candidates = subjects.map((_, index) => plantDistance(point, targetPoint(width, height, index), width, height));
  if (previous !== null && candidates[previous] <= Math.min(...candidates) + .2) return previous;
  return candidates[0] <= candidates[1] ? 0 : 1;
}
