import Phaser from 'phaser';

/**
 * Dočasná grafika kreslená kódem – žádné soubory, žádné licence.
 * Každá funkce vyrobí texturu pod klíčem, na který odkazují data (JSON).
 * Až bude skutečná grafika, stačí v BootScene načíst PNG se stejným klíčem
 * a odpovídající řádek tady se přeskočí (viz `generatePlaceholderArt`).
 */

type Draw = (g: Phaser.GameObjects.Graphics) => void;

const C = {
  outline: 0x5b3a29,
  white: 0xffffff,
  porcelain: 0xf4f7fb,
  blue: 0x5aa9e6,
  yellow: 0xffd23f,
  paperBlue: 0x3d7dd8,
  steel: 0xb8c4cf,
  darkSteel: 0x7d8a96,
  wood: 0xc98b4f,
  darkWood: 0x9c6435,
  red: 0xe8574f,
  green: 0x7cc96b,
  gold: 0xffc93c,
  skin: 0xffd9b3,
  sponge: 0xffe066,
  spongeGreen: 0x5fbf5a,
};

const ART: Record<string, [number, number, Draw]> = {
  plate: [110, 110, (g) => {
    g.fillStyle(C.porcelain).lineStyle(5, C.outline).fillCircle(55, 55, 50).strokeCircle(55, 55, 50);
    g.lineStyle(4, C.blue).strokeCircle(55, 55, 32);
    g.fillStyle(0xd9a066, 0.8).fillCircle(48, 50, 9).fillCircle(66, 64, 6);
  }],
  bowl: [120, 90, (g) => {
    g.fillStyle(C.red).lineStyle(5, C.outline);
    g.beginPath();
    g.arc(60, 30, 54, 0, Math.PI, false);
    g.closePath();
    g.fillPath().strokePath();
    g.fillStyle(C.white).fillEllipse(60, 30, 100, 18).strokeEllipse(60, 30, 100, 18);
    g.fillStyle(C.white, 0.7).fillCircle(40, 55, 6).fillCircle(56, 62, 5);
  }],
  cup: [110, 110, (g) => {
    g.lineStyle(10, C.outline).strokeCircle(80, 55, 20);
    g.lineStyle(6, C.blue).strokeCircle(80, 55, 20);
    g.fillStyle(C.blue).lineStyle(5, C.outline).fillRoundedRect(15, 20, 65, 80, 10).strokeRoundedRect(15, 20, 65, 80, 10);
    g.fillStyle(C.white).fillCircle(47, 58, 12);
  }],
  fork: [60, 120, (g) => {
    g.fillStyle(C.steel).lineStyle(4, C.outline);
    g.fillRoundedRect(23, 50, 14, 66, 6).strokeRoundedRect(23, 50, 14, 66, 6);
    g.fillRoundedRect(10, 8, 40, 48, 8).strokeRoundedRect(10, 8, 40, 48, 8);
    g.fillStyle(C.outline).fillRect(21, 4, 4, 30).fillRect(35, 4, 4, 30);
  }],
  bottle: [70, 130, (g) => {
    g.fillStyle(0x9fd8ff, 0.9).lineStyle(5, C.outline);
    g.fillRoundedRect(8, 40, 54, 85, 14).strokeRoundedRect(8, 40, 54, 85, 14);
    g.fillRect(24, 10, 22, 34).strokeRect(24, 10, 22, 34);
    g.fillStyle(C.red).fillRect(22, 4, 26, 12).strokeRect(22, 4, 26, 12);
    g.fillStyle(C.white).fillRect(8, 70, 54, 22);
  }],
  yogurt: [100, 100, (g) => {
    g.fillStyle(C.white).lineStyle(5, C.outline);
    g.beginPath();
    g.moveTo(10, 15).lineTo(90, 15).lineTo(78, 95).lineTo(22, 95).closePath();
    g.fillPath().strokePath();
    g.fillStyle(0xff9fc0).fillRect(16, 45, 68, 22);
    g.fillStyle(C.steel).fillRect(4, 6, 92, 12).strokeRect(4, 6, 92, 12);
  }],
  newspaper: [130, 100, (g) => {
    g.fillStyle(0xf2efe6).lineStyle(5, C.outline).fillRect(6, 6, 118, 88).strokeRect(6, 6, 118, 88);
    g.fillStyle(0x8a8a8a);
    for (let i = 0; i < 5; i++) g.fillRect(18, 22 + i * 14, i === 0 ? 94 : 40, 6);
    g.fillStyle(0xbfbfbf).fillRect(70, 38, 42, 46);
  }],
  box: [110, 100, (g) => {
    g.fillStyle(0xd9a066).lineStyle(5, C.outline).fillRect(8, 20, 94, 74).strokeRect(8, 20, 94, 74);
    g.fillStyle(0xc68a4f).fillRect(8, 6, 94, 22).strokeRect(8, 6, 94, 22);
    g.lineStyle(4, 0x8a5a2b).lineBetween(55, 6, 55, 94);
  }],
  bag: [110, 110, (g) => {
    g.fillStyle(0xf7f7f7, 0.95).lineStyle(5, C.outline);
    g.beginPath();
    g.moveTo(18, 30).lineTo(92, 30).lineTo(100, 104).lineTo(10, 104).closePath();
    g.fillPath().strokePath();
    g.strokeEllipse(36, 22, 20, 30).strokeEllipse(74, 22, 20, 30);
    g.fillStyle(C.green).fillCircle(55, 68, 14);
  }],
  pan: [300, 170, (g) => {
    g.fillStyle(C.darkWood).lineStyle(6, C.outline);
    g.fillRoundedRect(200, 70, 96, 28, 12).strokeRoundedRect(200, 70, 96, 28, 12);
    g.fillStyle(0x3a3f45).fillEllipse(105, 85, 200, 160).strokeEllipse(105, 85, 200, 160);
    g.fillStyle(0x5c636b).fillEllipse(105, 85, 160, 124);
    g.fillStyle(0xffffff, 0.25).fillEllipse(80, 60, 50, 26);
  }],
  dishwasher: [250, 260, (g) => {
    g.fillStyle(C.steel).lineStyle(6, C.outline).fillRoundedRect(4, 4, 242, 252, 14).strokeRoundedRect(4, 4, 242, 252, 14);
    g.fillStyle(C.darkSteel).fillRoundedRect(18, 16, 214, 32, 8);
    g.fillStyle(C.green).fillCircle(210, 32, 8);
    g.fillStyle(0xe8eef3).fillRoundedRect(18, 60, 214, 184, 10);
    g.lineStyle(4, C.darkSteel);
    for (let i = 0; i < 7; i++) g.lineBetween(30 + i * 32, 70, 30 + i * 32, 236);
    g.lineBetween(22, 150, 228, 150);
  }],
  bin_plastic: [180, 200, (g) => drawBin(g, C.yellow)],
  bin_paper: [180, 200, (g) => drawBin(g, C.paperBlue)],
  bins: [110, 110, (g) => {
    g.lineStyle(4, C.outline);
    g.fillStyle(C.yellow).fillRoundedRect(8, 30, 44, 72, 6).strokeRoundedRect(8, 30, 44, 72, 6);
    g.fillStyle(C.paperBlue).fillRoundedRect(58, 30, 44, 72, 6).strokeRoundedRect(58, 30, 44, 72, 6);
    g.fillStyle(C.darkSteel).fillRect(4, 20, 52, 12).fillRect(54, 20, 52, 12);
  }],
  counter: [760, 70, (g) => {
    g.fillStyle(C.wood).lineStyle(5, C.outline).fillRect(0, 0, 760, 30).strokeRect(0, 0, 760, 30);
    g.fillStyle(C.darkWood).fillRect(330, 30, 24, 40).fillRect(720, 30, 24, 40);
  }],
  sink: [420, 230, (g) => {
    g.fillStyle(0xdfe7ee).lineStyle(6, C.outline).fillRoundedRect(10, 60, 400, 160, 20).strokeRoundedRect(10, 60, 400, 160, 20);
    g.fillStyle(C.steel).fillRect(195, 4, 30, 70).strokeRect(195, 4, 30, 70);
    g.fillRect(150, 4, 120, 20).strokeRect(150, 4, 120, 20);
    g.fillStyle(0xbde3ff, 0.6).fillRoundedRect(40, 120, 340, 80, 16);
  }],
  shelf: [480, 40, (g) => {
    g.fillStyle(C.wood).lineStyle(5, C.outline).fillRect(0, 0, 480, 26).strokeRect(0, 0, 480, 26);
    g.fillStyle(C.darkWood).fillTriangle(30, 26, 60, 26, 30, 40).fillTriangle(450, 26, 420, 26, 450, 40);
  }],
  star: [80, 80, (g) => {
    g.fillStyle(C.gold).lineStyle(5, C.outline);
    const pts = starPoints(40, 40, 36, 16, 5);
    g.fillPoints(pts, true).strokePoints(pts, true);
  }],
  sparkle: [32, 32, (g) => {
    g.fillStyle(0xffffff);
    g.fillPoints(starPoints(16, 16, 16, 4, 4), true);
  }],
  confetti: [16, 10, (g) => {
    g.fillStyle(0xffffff).fillRect(0, 0, 16, 10);
  }],
  brush: [80, 80, (g) => {
    g.fillStyle(0xffffff).fillCircle(40, 40, 40);
  }],
  sponge: [110, 80, (g) => {
    g.lineStyle(5, C.outline);
    g.fillStyle(C.sponge).fillRoundedRect(5, 5, 100, 48, 10).strokeRoundedRect(5, 5, 100, 48, 10);
    g.fillStyle(C.spongeGreen).fillRoundedRect(5, 45, 100, 30, 8).strokeRoundedRect(5, 45, 100, 30, 8);
    g.fillStyle(0xe6c200).fillCircle(30, 25, 5).fillCircle(60, 20, 4).fillCircle(80, 32, 5);
  }],
  hand: [100, 120, (g) => {
    // ukazující ručička (ukazováček nahoru)
    g.fillStyle(C.skin).lineStyle(5, C.outline);
    g.fillRoundedRect(34, 4, 26, 70, 13).strokeRoundedRect(34, 4, 26, 70, 13);
    g.fillRoundedRect(16, 50, 72, 64, 24).strokeRoundedRect(16, 50, 72, 64, 24);
  }],
  home: [100, 100, (g) => {
    g.fillStyle(C.white).lineStyle(6, C.outline).fillCircle(50, 50, 46).strokeCircle(50, 50, 46);
    g.fillStyle(C.red).fillTriangle(50, 18, 18, 48, 82, 48);
    g.fillStyle(C.gold).fillRect(28, 46, 44, 34).strokeRect(28, 46, 44, 34);
    g.fillStyle(C.darkWood).fillRect(44, 58, 14, 22);
  }],
  lock: [70, 80, (g) => {
    g.lineStyle(10, C.outline).strokeCircle(35, 30, 18);
    g.lineStyle(6, C.darkSteel).strokeCircle(35, 30, 18);
    g.fillStyle(C.gold).lineStyle(5, C.outline).fillRoundedRect(6, 34, 58, 42, 8).strokeRoundedRect(6, 34, 58, 42, 8);
    g.fillStyle(C.outline).fillCircle(35, 52, 6);
  }],
  play: [200, 200, (g) => {
    g.fillStyle(C.green).lineStyle(8, C.outline).fillCircle(100, 100, 92).strokeCircle(100, 100, 92);
    g.fillStyle(C.white).fillTriangle(78, 55, 78, 145, 150, 100);
  }],
};

function drawBin(g: Phaser.GameObjects.Graphics, color: number): void {
  g.fillStyle(color).lineStyle(6, C.outline);
  g.beginPath();
  g.moveTo(14, 40).lineTo(166, 40).lineTo(150, 196).lineTo(30, 196).closePath();
  g.fillPath().strokePath();
  g.fillStyle(0x000000, 0.15).fillRect(50, 70, 12, 110).fillRect(118, 70, 12, 110);
  g.fillStyle(color).fillRoundedRect(4, 18, 172, 28, 8).strokeRoundedRect(4, 18, 172, 28, 8);
  g.fillStyle(C.darkSteel).fillRoundedRect(70, 4, 40, 18, 6).strokeRoundedRect(70, 4, 40, 18, 6);
}

function starPoints(cx: number, cy: number, outer: number, inner: number, n: number): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

/** Vyrobí všechny textury, které ještě nejsou načtené (skutečná grafika má přednost). */
export function generatePlaceholderArt(scene: Phaser.Scene): void {
  for (const [key, [w, h, draw]] of Object.entries(ART)) {
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }
}

export const ART_KEYS = Object.keys(ART);
