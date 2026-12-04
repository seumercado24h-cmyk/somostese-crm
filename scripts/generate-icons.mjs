// Gera favicon e ícones do PWA a partir do SÍMBOLO oficial (public/brand). Não redesenha o logo.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const SRC = "public/brand/logo-somostese-simbolo.png";
const BLACK = { r: 17, g: 17, b: 17, alpha: 1 };

async function icon(size, out, { padding = 0, background = { r: 0, g: 0, b: 0, alpha: 0 } } = {}) {
  const inner = Math.round(size * (1 - padding * 2));
  const sym = await sharp(SRC).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: sym, gravity: "center" }])
    .png()
    .toFile(out);
}

await icon(192, "public/icons/icon-192.png");
await icon(512, "public/icons/icon-512.png");
// Maskable: área segura de 80% sobre fundo preto da marca.
await icon(512, "public/icons/icon-maskable-512.png", { padding: 0.12, background: BLACK });
await icon(180, "public/icons/apple-touch-icon.png", { padding: 0.08, background: BLACK });
// favicon.ico (PNG embutido em ICO 32x32)
const png32 = await sharp(SRC).resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6); header.writeUInt8(32, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(png32.length, 14); header.writeUInt32LE(22, 18);
await writeFile("public/favicon.ico", Buffer.concat([header, png32]));
console.log("Ícones gerados.");
