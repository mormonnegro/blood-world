// Saca fotos de un escenario sin usar la placa de video (hace fila si hay otras en curso):
// node escenarios/foto.mjs valle nombre=hora=0.1 otra="lugar=2&hora=0.9&primera=1&mira=3.1" → /tmp/fotos/valle-nombre.png
import { spawn, spawnSync } from "node:child_process"; import { openSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from "node:fs"; import http from "node:http"; import path from "node:path";
const [, , map, ...shots] = process.argv, ROOT = new URL("../web", import.meta.url).pathname, DIR = "/tmp/fotos", T = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm" }, W = (ms) => new Promise((r) => setTimeout(r, ms)), SLOTS = +(process.env.PLACA ? 1 : process.env.TURNOS ?? 2);
const [vw, vh] = (process.env.TAMANO ?? "720x450").split("x").map(Number);
const OUT = process.env.FOTOS ?? DIR; mkdirSync(DIR, { recursive: true }); mkdirSync(OUT, { recursive: true });
// Fila por orden de llegada: cada pedido deja un papel con su número de proceso; los de procesos muertos no cuentan
// PLACA=1: con la placa de video y en su propia fila, de a uno. Para modelos sueltos en la plantilla, que son livianos
const CARD = !!process.env.PLACA, LINE = DIR + (CARD ? "/fila-placa" : "/fila"), mine = `${Date.now()}-${process.pid}`, home = `${DIR}/perfil-${process.pid}`; mkdirSync(LINE, { recursive: true }); writeFileSync(`${LINE}/${mine}`, "");
const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
let chrome; const end = () => { try { chrome?.kill("SIGKILL"); } catch {} for (const d of [`${LINE}/${mine}`, home]) try { rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch {} }; process.on("exit", end); for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => process.exit(1));
for (;;) { const line = readdirSync(LINE).sort().filter((x) => alive(+x.split("-")[1]) || (rmSync(`${LINE}/${x}`, { force: true }), false)); if (line.indexOf(mine) < SLOTS) break; await W(400); }
const limit = 40 + 35 * shots.length; setTimeout(() => { console.log(`CORTADO: pasaron ${limit} s. Volvé a pedir las fotos que faltan.`); process.exit(1); }, limit * 1000);
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, path.normalize(new URL(q.url, "http://x").pathname)); const d = readFileSync(f); r.writeHead(200, { "content-type": T[path.extname(f)] ?? "application/octet-stream", "cache-control": "no-store" }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(0, "127.0.0.1"); await W(50);
chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", ...(CARD ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--remote-debugging-port=0", "--user-data-dir=" + home, "--no-first-run", "about:blank"], { stdio: "ignore" });
let open = false; const done = []; let l; for (let i = 0; i < 100 && !l; i++) { await W(150); try { const port = readFileSync(home + "/DevToolsActivePort", "utf8").split("\n")[0]; l = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type == "page"); } catch {} }
const ws = new WebSocket(l.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0, bad = 0; const P = {}, errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) P[m.id]?.(m.result); else if (m.method == "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.exception?.description); else if (m.method == "Log.entryAdded" && m.params.entry.level == "error") errs.push(m.params.entry.text); };
const S = (method, params = {}) => new Promise((r) => { P[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), J = async (x) => (await S("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }).then((r) => { if (r?.exceptionDetails) errs.push(r.exceptionDetails.exception?.description ?? "error"); return r; })).result?.value;
for (const m of ["Runtime.enable", "Page.enable", "Log.enable"]) await S(m); await S("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
for (const x of shots) { const i = x.indexOf("="), name = x.slice(0, i), t = Date.now(); if (open) await J(`__go(${JSON.stringify(x.slice(i + 1))})`); else await S("Page.navigate", { url: `http://127.0.0.1:${srv.address().port}/juego.html?mapa=${map}#${x.slice(i + 1)}` });
  let ready = false; while (Date.now() - t < 60000 && !ready && !errs.length) { await W(150); ready = await J("!!window.__peek&&__peek(24)==1"); }
  const said = await J("document.querySelector('#load')?.textContent??''"); if (!ready || said) { bad = 1; console.log(`${name}: NO ABRIÓ`, said.slice(0, 1800), errs.slice(0, 2).join("\n").slice(0, 1500)); errs.length = 0; continue; } open = true;
  await J("document.querySelector('#app').style.display='none';document.querySelector('#carga')?.remove();new Promise(r=>{let n=0;(function f(){++n<3?requestAnimationFrame(f):r()})()})");
  done.push(`${OUT}/${map}-${name}.png`); writeFileSync(`${OUT}/${map}-${name}.png`, Buffer.from((await S("Page.captureScreenshot")).data, "base64")); console.log(`${OUT}/${map}-${name}.png  ${await J("__peek(20)+' dibujos, '+(__peek(21)/1e6).toFixed(2)+'M triángulos'")}, ${((Date.now() - t) / 1000).toFixed(0)} s`); }
if (done.length > 1) { spawnSync("python3", ["-c", `import sys
from PIL import Image
f=sys.argv[2:];c=2 if len(f)<5 else 3;w=720 if c==2 else 560;h=w*${vh}//${vw};o=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,n in enumerate(f): o.paste(Image.open(n).convert('RGB').resize((w,h)),((i%c)*w,(i//c)*h))
o.save(sys.argv[1])`, `${OUT}/${map}-hoja.png`, ...done]); console.log(`todas juntas: ${OUT}/${map}-hoja.png`); }
if (errs.length) { console.log("ERRORES:", [...new Set(errs)].join("\n").slice(0, 1500)); bad = 1; } process.exit(bad);
