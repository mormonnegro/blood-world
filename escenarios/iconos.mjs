// Saca los dibujos del inventario (web/iconos) de los mismos modelos del juego: node escenarios/iconos.mjs [desde el archivo que se llame así...]
// Cada cosa se fotografía sobre gris oscuro y sobre gris claro: de la diferencia sale la transparencia.
import { readFileSync, existsSync, mkdirSync } from "node:fs"; import { spawnSync } from "node:child_process";
const src = readFileSync(new URL("../nucleo/src/catalogo.blood", import.meta.url), "utf8"), only = process.argv.slice(2), OUT = process.env.FOTOS ?? "/tmp/iconos";
const table = (name) => { const at = src.indexOf(`pub fn ${name}(`), body = src.slice(at, src.indexOf("\n}", at)); return [...body.matchAll(/^\s+(\d+|_) => \w+ \{ file: "([^"]+)"/gm)].map((m, i, all) => [m[1] === "_" ? +all[i - 1][1] + 1 : +m[1], m[2]]); };
const PIECE = ["casco", "pecho", "guantes", "piernas", "botas"], list = [];
// Giro, altura de la cámara y cuánto se inclina la foto
const LOOK = { casco: [0.55, 0.12, 0], pecho: [0.45, 0.1, 0], guantes: [0.5, 0.35, 0], piernas: [0.5, 0.12, 0], botas: [0.7, 0.4, 0] };
for (const [i, file] of table("set_words")) PIECE.forEach((p, k) => { if (i || k === 2) list.push([`${file}-${p}`, 100 + i * 5 + k, ...LOOK[p]]); });
for (const [id, file] of table("weapon_words")) if (id !== 75) list.push([file, 100 + id, 0.45, 0.45, 0]);
for (const [id, file] of table("tool_words")) if (id > 110) list.push([file, 100 + id, ...LOOK[PIECE[[1, 3, 4][id - 111]]]]); else if (id !== 102) list.push([file, 100 + id, id > 102 && id < 105 ? 3.75 : 0.6, id > 102 && id < 105 ? 0.12 : 0.5, 0]);
for (const [k, file] of table("kind")) if (k > 4) list.push([file, 220 + k, 0.6, 0.55, 0]);
["forja", "telar", "cocina", "laboratorio"].forEach((file, i) => list.push([file, 263 + i, 0.55, 0.35, 0]));
mkdirSync(OUT, { recursive: true });
const want = only.length ? list.filter((x) => only.includes(x[0])) : list; let bad = 0;
for (let i = 0; i < want.length; i += 14) {
  const part = want.slice(i, i + 14), shots = ["nada-0=pieza=0&cy=60&fondo=0.1", "nada-1=pieza=0&cy=60&fondo=0.6"];
  for (const [file, model, turn, up] of part) for (const k of [0, 1]) shots.push(`${file}-${k}=modelo=${model}&giro=${turn}&alto=${up}&fondo=${k ? 0.6 : 0.1}`);
  const r = spawnSync("node", [new URL("foto.mjs", import.meta.url).pathname, "plantilla", ...shots], { env: { ...process.env, FOTOS: OUT, TAMANO: "440x440" }, encoding: "utf8" });
  if (r.status) { bad = 1; console.log(r.stdout.slice(-800), r.stderr.slice(-400)); }
}
const py = spawnSync("python3", ["-c", `import sys, json
from PIL import Image
out, web, todo = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
def photo(n): return Image.open(f'{out}/plantilla-{n}.png').convert('RGB')
b0, b1 = photo('nada-0').tobytes(), photo('nada-1').tobytes()
for name, _, _, _, tilt in todo:
    q = photo(name + '-0'); p0, p1 = q.tobytes(), photo(name + '-1').tobytes(); o = bytearray(q.width * q.height * 4)
    for i in range(q.width * q.height):
        k = i * 3; gap = b1[k] - b0[k] + b1[k + 1] - b0[k + 1] + b1[k + 2] - b0[k + 2]
        a = 1 - (p1[k] - p0[k] + p1[k + 1] - p0[k + 1] + p1[k + 2] - p0[k + 2]) / max(gap, 1); a = min(1, max(0, (a - .04) / .9))
        if a > 0:
            for c in range(3): o[i * 4 + c] = min(255, max(0, int((p0[k + c] - b0[k + c] * (1 - a)) / a)))
            o[i * 4 + 3] = int(a * 255)
    m = Image.frombytes('RGBA', q.size, bytes(o))
    if tilt: m = m.rotate(tilt, Image.BICUBIC, expand=True)
    box = m.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box: print(name, 'VACIO'); continue
    m = m.crop(box); k = 182 / max(m.size); m = m.resize((max(1, round(m.width * k)), max(1, round(m.height * k))), Image.LANCZOS)
    o = Image.new('RGBA', (192, 192)); o.paste(m, ((192 - m.width) // 2, (192 - m.height) // 2)); o.save(f'{web}/{name}.webp', quality=86, method=6)
print(len(todo), 'dibujos')`, OUT, new URL("../web/iconos", import.meta.url).pathname, JSON.stringify(want)], { encoding: "utf8" });
console.log(py.stdout, py.stderr.slice(-800)); process.exit(bad || py.status);
