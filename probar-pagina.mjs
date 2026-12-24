// La página de carga escribe los títulos antes de bajar el mapa: tienen que ser los mismos que los del menú.
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const menu = [...read("./motor/src/lugares.blood").matchAll(/id: "(\w+)", title: "([^"]+)"/g)].map((m) => m[1] + "=" + m[2]).join("\n");
const page = [...read("./web/puente.js").match(/const names = \{([\s\S]*?)\n\};/)[1].matchAll(/(\w+): "([^"]+)"/g)].map((m) => m[1] + "=" + m[2]).join("\n");
if (!menu || menu !== page) { console.log("FALLA: los lugares de web/puente.js no coinciden con los del menú\n" + menu + "\n--\n" + page); process.exit(1); }
console.log("todo bien: la carga y el menú nombran los mismos lugares");
