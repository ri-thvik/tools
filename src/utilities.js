import { load } from "./common.js";
import { colors, digest, item, canvas, blob } from "./common.js";
export const day = new Date().toISOString().slice(0, 10);
const lorem =
  "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua".split(
    " ",
  );
export const units = {
  Length: "mm cm m km in ft yd mi",
  Weight: "mg g kg oz lb",
  Temperature: "degC degF K",
  Volume: "ml l gal",
  Area: "cm2 m2 km2 ft2",
  Speed: "m/s km/h mi/h",
  Storage: "B KB MB GB",
};
export function random(a, b) {
  const span = b - a + 1;
  if (
    !Number.isSafeInteger(a) ||
    !Number.isSafeInteger(b) ||
    span < 1 ||
    span > 4294967296
  )
    throw Error("Enter an ordered integer range up to 2³² values");
  let r;
  do r = crypto.getRandomValues(new Uint32Array(1))[0];
  while (r >= 4294967296 - (4294967296 % span));
  return a + (r % span);
}
export function statistics(s) {
  const words = s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || [];
  return {
    words: words.length,
    characters: [...s].length,
    sentences: s.split(/[.!?]+/).filter((x) => x.trim()).length,
    paragraphs: s.split(/\n\s*\n/).filter((x) => x.trim()).length,
    readingMinutes: Math.ceil(words.length / 220),
    frequency: words.reduce(
      (o, w) => ((o[w] = (o[w] || 0) + 1), o),
      Object.create(null),
    ),
  };
}
export function age(b, t = new Date()) {
  const d = new Date(b + "T00:00:00");
  if (d > t || isNaN(+d)) throw Error("Choose a past birth date");
  return (
    t.getFullYear() -
    d.getFullYear() -
    Number(
      t.getMonth() < d.getMonth() ||
        (t.getMonth() === d.getMonth() && t.getDate() < d.getDate()),
    )
  );
}
const json = (v) => JSON.stringify(v, null, 2);
export async function compare(a, b) {
  if (a.length + b.length > 200000)
    throw Error("Compare up to 200,000 characters");
  const parts = (await load("diff")).diffWordsWithSpace(a, b, {
    timeout: 2000,
  });
  if (!parts) throw Error("Comparison took too long");
  return {
    parts,
    text: parts
      .map((p) =>
        p.removed
          ? "[-" + p.value + "]"
          : p.added
            ? "[+" + p.value + "]"
            : p.value,
      )
      .join(""),
  };
}
const base64 = (s) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    ),
  );
export async function utility(id, s, b, o) {
  const lines = s.split(/\r?\n/),
    mode = o.Mode,
    n = Number(o.Count || 1),
    a = Number(o.Value),
    v = Number(o.Other),
    repeat = (fn) => {
      if (!Number.isInteger(n) || n < 1 || n > 10000)
        throw Error("Count must be 1–10000");
      return Array.from({ length: n }, (_, i) => fn(i));
    };
  let text = "",
    ext = "txt";
  switch (id) {
    case 28:
    case 40: {
      const stats = statistics(s);
      if (id === 28) delete stats.frequency;
      text = json(stats);
      break;
    }
    case 29:
      text =
        mode === "UPPERCASE"
          ? s.toUpperCase()
          : mode === "lowercase"
            ? s.toLowerCase()
            : mode === "Title Case"
              ? s.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase())
              : mode === "Sentence case"
                ? s
                    .toLowerCase()
                    .replace(/(^|[.!?])\s*\p{L}/gu, (x) => x.toUpperCase())
                : [...s]
                    .map((x) =>
                      x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase(),
                    )
                    .join("");
      break;
    case 30:
      text = [...new Set(lines)].join("\n");
      break;
    case 31:
      return compare(s, b);
    case 32:
      if (!o.Find) throw Error("Enter a search phrase");
      text = s.replace(
        new RegExp(
          o.Find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          mode === "Exact" ? "g" : "gi",
        ),
        () => o.Replace || "",
      );
      break;
    case 33:
      text = s
        .trim()
        .replace(/[ \t]+/g, " ")
        .replace(/ *\n */g, "\n");
      break;
    case 34:
      text = repeat((i) =>
        mode === "Words"
          ? lorem[i % lorem.length]
          : (lorem.join(" ") + ". ")
              .repeat(mode === "Paragraphs" ? 4 : 1)
              .trim(),
      ).join(mode === "Paragraphs" ? "\n\n" : " ");
      break;
    case 35:
      return {
        text: s,
        ext: "md",
        html: (await load("marked")).marked.parse(s, { async: false }),
      };
    case 36:
      text =
        mode === "Characters"
          ? [...s].reverse().join("")
          : mode === "Lines"
            ? lines.reverse().join("\n")
            : s.trim().split(/\s+/).reverse().join(" ");
      break;
    case 37:
      text = lines
        .sort((x, y) => x.localeCompare(y) * (mode === "Descending" ? -1 : 1))
        .join("\n");
      break;
    case 38:
      text = s
        .normalize("NFD")
        .toLowerCase()
        .replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "");
      break;
    case 39:
      text = mode === "Encode" ? encodeURIComponent(s) : decodeURIComponent(s);
      break;
    case 41:
    case 43:
      text = JSON.stringify(JSON.parse(s), null, id === 43 ? 0 : +o.Indent);
      ext = "json";
      break;
    case 42:
      JSON.parse(s);
      text = "Valid JSON";
      break;
    case 44:
      return { tree: JSON.parse(s), text: json(JSON.parse(s)), ext: "json" };
    case 45: {
      const sort = (x) =>
        JSON.stringify(
          JSON.parse(x),
          (_, v) =>
            v && typeof v === "object" && !Array.isArray(v)
              ? Object.fromEntries(
                  Object.keys(v)
                    .sort()
                    .map((k) => [k, v[k]]),
                )
              : v,
          2,
        );
      return compare(sort(s), sort(b));
    }
    case 46:
    case 47: {
      const papa = (await load("papaparse")).default;
      if (id === 46) {
        const r = papa.parse(s, { header: true, skipEmptyLines: true });
        if (r.errors.some((e) => e.type !== "Delimiter"))
          throw Error(r.errors[0].message);
        text = json(r.data);
        ext = "json";
      } else {
        text = papa.unparse(JSON.parse(s), { escapeFormulae: true });
        ext = "csv";
      }
      break;
    }
    case 48:
    case 49:
    case 50: {
      const p = await load("prettier/standalone");
      text = await p.format(s, {
        parser: ["html", "css", "babel"][id - 48],
        plugins: [
          await load("prettier/plugins/html"),
          await load("prettier/plugins/postcss"),
          await load("prettier/plugins/babel"),
          await load("prettier/plugins/estree"),
        ],
      });
      ext = ["html", "css", "js"][id - 48];
      break;
    }
    case 51:
      text = (await load("sql-formatter")).format(s);
      ext = "sql";
      break;
    case 52:
      return new Promise((resolve, reject) => {
        const w = new Worker(new URL("./regex.js", import.meta.url));
        const timer = setTimeout(() => {
          w.terminate();
          reject(Error("Expression timed out"));
        }, 2200);
        w.onmessage = (e) => {
          clearTimeout(timer);
          w.terminate();
          e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
        };
        w.postMessage([s, o.Pattern, o.Flags]);
      });
    case 53:
      text =
        mode === "Decode"
          ? base64(s)
          : btoa(
              Array.from(new TextEncoder().encode(s), (x) =>
                String.fromCharCode(x),
              ).join(""),
            );
      break;
    case 54:
      text = repeat(() => crypto.randomUUID()).join("\n");
      break;
    case 55:
      text = await digest(new TextEncoder().encode(s), mode);
      break;
    case 56:
      text = json(
        s
          .split(".")
          .slice(0, 2)
          .map((x) => JSON.parse(base64(x))),
      );
      break;
    case 57:
      text = await colors(s.trim());
      break;
    case 58: {
      const hl = (await load("highlight.js/lib/core")).default;
      hl.registerLanguage(
        "javascript",
        (await load("highlight.js/lib/languages/javascript")).default,
      );
      const dark = mode === "Dark",
        c = canvas(
          Math.max(460, ...lines.map((x) => x.length * 12 + 90)),
          lines.length * 27 + 90,
        ),
        g = c.getContext("2d");
      g.fillStyle = dark ? "#28243c" : "#eef0fe";
      g.fillRect(0, 0, c.width, c.height);
      g.font = "18px monospace";
      let x = 36,
        y = 56;
      const el = document.createElement("span");
      el.innerHTML = hl.highlight(s, { language: "javascript" }).value;
      function draw(node, col) {
        if (node.nodeType === 3)
          node.textContent.split("\n").forEach((t, i) => {
            if (i) {
              y += 27;
              x = 36;
            }
            g.fillStyle = col;
            g.fillText(t, x, y);
            x += g.measureText(t).width;
          });
        else
          node.childNodes.forEach((n) =>
            draw(
              n,
              node.className
                ? /string/.test(node.className)
                  ? dark
                    ? "#9bebc2"
                    : "#148045"
                  : dark
                    ? "#ffa383"
                    : "#8246ae"
                : col,
            ),
          );
      }
      draw(el, dark ? "#fff" : "#212433");
      return { files: [item("code.png", await blob(c))] };
    }
    case 59:
      return { html: s, text: s, ext: "html" };
    case 64:
      text = json(
        repeat((i) => {
          const name =
            ["Alex", "Priya", "Sam", "Noah", "Maria"][random(0, 4)] +
            " " +
            ["Lee", "Shah", "Smith", "Liu"][random(0, 3)];
          return {
            id: i + 1,
            name,
            email: name.replace(" ", ".") + i + "@example.com",
            number: random(1, 9999),
          };
        }),
      );
      ext = "json";
      break;
    case 68: {
      const esc = (x) => x.replace(/([\\;,:])/g, "\\$1");
      const value =
        mode === "Email"
          ? "mailto:" + s
          : mode === "Wi-Fi"
            ? `WIFI:T:WPA;S:${esc(s)};P:${esc(o.Password || "")};;`
            : mode === "Contact"
              ? `BEGIN:VCARD\nVERSION:3.0\nFN:${s}\nTEL:${o.Phone || ""}\nEND:VCARD`
              : s;
      const c = canvas(800, 800);
      await (
        await load("qrcode")
      ).default.toCanvas(c, value, { width: 800, color: { dark: o.Color } });
      return { files: [item("qr.png", await blob(c))] };
    }
    case 69: {
      const chars =
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" +
        (mode === "Symbols" ? "!@#$%^&*-_=+" : "");
      text = repeat(() => chars[random(0, chars.length - 1)]).join("");
      break;
    }
    case 70:
      if (mode === "Change" && !a) throw Error("Starting value cannot be zero");
      text =
        mode === "Change"
          ? ((v - a) / Math.abs(a)) * 100 + "%"
          : String((a * v) / 100);
      break;
    case 71:
      text = age(o.Date) + " years";
      break;
    case 72:
      text =
        mode === "Difference"
          ? (Date.parse(o.End) - Date.parse(o.Date)) / 86400000 + " days"
          : new Date(Date.parse(o.Date) + a * 86400000)
              .toISOString()
              .slice(0, 10);
      break;
    case 73:
    case 74: {
      const list = units[o.Group].split(" ");
      text =
        (id === 74
          ? a * 1024 ** (list.indexOf(o.From) - list.indexOf(o.To))
          : (await load("mathjs")).unit(a, o.From).toNumber(o.To)) +
        " " +
        o.To;
      break;
    }
    case 75:
      text =
        mode === "Unix to date"
          ? new Date(a * 1000).toISOString()
          : String(Date.parse(o.Date) / 1000);
      break;
    case 76:
      if (!/^[\d\s+*/().%^-]{1,160}$/.test(s))
        throw Error("Use numbers, parentheses and + − * / % ^");
      text = String((await load("mathjs")).evaluate(s));
      break;
    case 79:
      text = String(random(a, v));
      break;
    case 80: {
      const choices = lines.filter((x) => x.trim());
      text = choices[random(0, choices.length - 1)];
      break;
    }
    default:
      throw Error("Unsupported input");
  }
  return { text, ext };
}
