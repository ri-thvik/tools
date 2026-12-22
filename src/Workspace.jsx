import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { UploadCloud } from "lucide-react";
import { utility, units } from "./utilities";
import { documents, render } from "./documents";
import { images } from "./images";
import { pdfPro } from "./pdfpro";
import { settings, defaults, hints, interactive, pdfStudio, accept } from "./settings";
import { save, size, zip } from "./common";
const Editor = lazy(() => import("./Editor")),
  Interactive = lazy(() => import("./Interactive")),
  PdfStudio = lazy(() => import("./PdfStudio"));
export function PdfPreview({ file, style }) {
  const [url, U] = useState("");
  useEffect(() => {
    let alive = true, objectUrl = "";
    render(file, { id: 4, Mode: "png", Pages: "1" }, () => {})
      .then((r) => {
        if (!alive || !r.files?.length) return;
        objectUrl = URL.createObjectURL(r.files[0].data);
        U(objectUrl);
      })
      .catch(() => {});
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file]);
  return url ? <img alt="PDF first page" src={url} className="preview" style={{ maxHeight: 340, ...style }} /> : null;
}
function Tree({ v, k = "Root" }) {
  return v && typeof v === "object" ? (
    <details open={k === "Root"}>
      <summary>{k}</summary>
      <div style={{ paddingLeft: 16 }}>
        {Object.entries(v).map(([name, value]) => (
          <Tree key={name} k={name} v={value} />
        ))}
      </div>
    </details>
  ) : (
    <div>
      {k}: {JSON.stringify(v)}
    </div>
  );
}
export function Preview({ file, style, onLoad }) {
  const [url, U] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    U(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? (
    <img
      onLoad={onLoad}
      alt="Preview"
      src={url}
      className="preview"
      style={style}
    />
  ) : null;
}
function Copy({ text }) {
  const [label, L] = useState("Copy");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          L("Copied");
        } catch {
          L("Select text manually");
        }
        setTimeout(() => L("Copy"), 1800);
      }}
    >
      {label}
    </button>
  );
}
function Guided({ file, id, o }) {
  const [dimensions, D] = useState("");
  return (
    <div>
      <div
        style={{
          display: "inline-block",
          position: "relative",
          maxWidth: "100%",
        }}
      >
        <Preview
          file={file}
          onLoad={(e) =>
            D(e.target.naturalWidth + " × " + e.target.naturalHeight + " px")
          }
          style={{ maxHeight: 340 }}
        />
        {id === 109 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "linear-gradient(to right,#ff6f19 1px,transparent 1px),linear-gradient(to bottom,#ff6f19 1px,transparent 1px)",
              backgroundSize: `${100 / Math.max(1, o.Columns)}% ${100 / Math.max(1, o.Rows)}%`,
            }}
          />
        )}
        {id === 113 && o.Sheet === "Single" && (
          <div
            style={{
              position: "absolute",
              inset: "8% 24% 27%",
              border: "2px dashed #ff782f",
              borderRadius: "50%",
              pointerEvents: "none",
            }}
          />
        )}
      </div>
      <div>
        <small>{dimensions}</small>
      </div>
    </div>
  );
}
function Results({ result, id, error, total, original, o }) {
  const { text, files, parts, palette, html, ext = "txt", sheets } = result;
  const [before, V] = useState(false),
    [busy, B] = useState(false);
  return (
    <>
      <h2>Result</h2>
      {html !== undefined && (
        <iframe
          title="Preview"
          sandbox=""
          srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">${html}`}
        />
      )}
      {parts && (
        <pre>
          {parts.map((p, i) =>
            p.added ? (
              <ins key={i}>{p.value}</ins>
            ) : p.removed ? (
              <del key={i}>{p.value}</del>
            ) : (
              p.value
            ),
          )}
        </pre>
      )}
      {"tree" in result && <Tree v={result.tree} />}
      {palette?.map((p) => (
        <div key={p} className="row">
          <div className="tile" style={{ background: p.split(" ")[0] }} />
          {p}
          <Copy text={p} />
        </div>
      ))}
      {sheets?.map(({ name, rows }) => (
        <details open key={name}>
          <summary>
            {name} · {rows.length} rows (first 500 shown)
          </summary>
          <div className="scroll">
            <table>
              <tbody>
                {rows.slice(0, 500).map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j}>{String(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
      {text !== undefined && (
        <>
          {!("tree" in result) && !palette && !sheets && !html && (
            <pre>{text || "(Empty output)"}</pre>
          )}
          <div className="row">
            <Copy text={text} />
            <button
              onClick={() =>
                save(new Blob([text]), "toolbox-" + id + "." + ext)
              }
            >
              Download .{ext}
            </button>
          </div>
        </>
      )}
      {files && (
        <>
          {(files.length > 1 ||
            result.archive ||
            [2, 4, 109, 111].includes(id)) && (
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                B(true);
                try {
                  save(await zip(files), "toolbox-" + id + ".zip");
                } catch (e) {
                  error(e.message);
                } finally {
                  B(false);
                }
              }}
            >
              {busy ? "Packing…" : "Download ZIP"}
            </button>
          )}
          {files.map(({ name, data }, i) => (
            <div key={i}>
              {data.type.startsWith("image/") &&
                i < 24 &&
                (files.length > 1 ? (
                  <Preview file={data} style={{ maxWidth: "160px" }} />
                ) : (
                  <>
                    {original?.type.startsWith("image/") && (
                      <button onClick={() => V(!before)}>
                        {before ? "Show result" : "Show original"}
                      </button>
                    )}
                    <Guided
                      id={before ? 0 : id}
                      o={o}
                      file={before ? original : data}
                    />
                  </>
                ))}
              {(data.type === "application/pdf" || name.endsWith(".pdf")) &&
                files.length <= 3 && <PdfPreview file={data} />}
              <p>
                {name} · {size(data.size)}{" "}
                {[3, 13].includes(id) &&
                  `(${((data.size / total - 1) * 100).toFixed(1)}% vs original)`}
              </p>
              <button onClick={() => save(data, name)}>Download {name}</button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
function Timer({ down }) {
  const [start, S] = useState(0),
    [seconds, D] = useState(60),
    [elapsed, E] = useState(0),
    [laps, L] = useState([]),
    base = useRef(0);
  const value = down ? Math.max(0, seconds * 1000 - elapsed) : elapsed;
  useEffect(() => {
    if (!start) return;
    const interval = setInterval(() => {
      const t = performance.now() - start + base.current;
      E(t);
      if (down && t >= seconds * 1000) S(0);
    }, 30);
    return () => clearInterval(interval);
  }, [start]);
  return (
    <section className="panel work">
      {down && (
        <label>
          Seconds
          <input
            type="number"
            min="1"
            disabled={!!start}
            value={seconds}
            onChange={(e) => {
              D(e.target.value);
              E(0);
            }}
          />
        </label>
      )}
      <h1>
        {Math.floor(value / 60000)}:
        {((value / 1000) % 60).toFixed(2).padStart(5, "0")}
      </h1>
      <div className="row">
        <button
          className="primary"
          disabled={down && !value}
          onClick={() => {
            base.current = elapsed;
            S(start ? 0 : performance.now());
          }}
        >
          {start ? "Pause" : "Start"}
        </button>
        {!down && <button onClick={() => L([...laps, elapsed])}>Lap</button>}
        <button
          onClick={() => {
            S(0);
            E(0);
            L([]);
          }}
        >
          Reset
        </button>
      </div>
      {laps.map((v, i) => (
        <div key={i}>
          Lap {i + 1}: {(v / 1000).toFixed(2)} s
        </div>
      ))}
    </section>
  );
}
function Form({ id, reset }) {
  const [o, O] = useState(() => defaults(id)),
    [s, A] = useState(""),
    [b, B] = useState(""),
    [fs, F] = useState([]),
    [err, E] = useState(""),
    [result, R] = useState(null),
    [busy, P] = useState(false),
    [status, T] = useState(""),
    [thumbs, H] = useState([]),
    format = accept(id),
    multiple = [1, 5, 81, 82, 83, 84, 86, 87, 88, 89, 110, 116, 125, 133].includes(id),
    photo = interactive.includes(id),
    showInput =
      !format && ![34, 54, 64, 69, 70, 71, 72, 73, 74, 75, 79].includes(id);
  function add(list) {
    try {
      if (!list.length) throw Error("Choose a file");
      const a = multiple ? [...fs, ...list] : [list[0]];
      if (a.length > 200 || a.reduce((v, f) => v + f.size, 0) > 150e6)
        throw Error("Maximum 200 files or 150 MB total");
      for (const f of a) {
        if (
          !f.size ||
          (format !== "*" &&
            !format
              .split(",")
              .some((t) =>
                t.startsWith(".")
                  ? f.name.toLowerCase().endsWith(t)
                  : t === f.type,
              ))
        )
          throw Error("Empty or unsupported file: " + f.name);
      }
      F(a);
      E("");
      R(null);
    } catch (e) {
      E(e.message);
    }
  }
  useEffect(() => {
    if (![8, 128].includes(id) || !fs.length) return;
    let alive = true;
    H([]);
    render(fs[0], { id: 8, Mode: "png" }, () => {})
      .then((r) => alive && H(r.files))
      .catch((e) => alive && E(e.message));
    return () => {
      alive = false;
    };
  }, [fs]);
  useEffect(() => {
    if (![28, 35, 59].includes(id)) return;
    let live = true;
    const timer = setTimeout(() => {
      if (!s) R(null);
      else
        utility(id, s, b, o)
          .then((r) => live && R(r))
          .catch((e) => E(e.message));
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [s]);
  async function process() {
    P(true);
    E("");
    T("Processing…");
    R(null);
    try {
      if (format && !fs.length) throw Error("Choose a file first");
      if ([1, 89, 116].includes(id) && fs.length < 2)
        throw Error("Select at least two files");
      if (id === 89 && fs.length !== 2)
        throw Error("Choose exactly two text files");
      if (id === 133 && fs.length !== 2)
        throw Error("Choose exactly two PDF files");
      if (id === 125 && o.Source === "Image (second file)" && fs.length !== 2)
        throw Error("Upload one PDF and one PNG or JPG watermark image");
      if (id === 125 && fs[0]?.type !== "application/pdf")
        throw Error("The first file must be a PDF");
      if (showInput && !s && ![28, 31, 55].includes(id))
        throw Error("Enter input first");
      for (const [k, x] of Object.entries(settings[id] || {}))
        if (
          typeof x === "number" &&
          (o[k] === "" ||
            !Number.isFinite(+o[k]) ||
            Math.abs(+o[k]) > 1e14 ||
            (/^(Rows|Columns|Levels|Size|DPI|Count|Quality|Width|Height|Tile|Pixel|Zoom)$/.test(
              k,
            ) &&
              (!Number.isInteger(+o[k]) || +o[k] < 1)))
        )
          throw Error("Check " + k);
      for (const k of ["Intensity", "Opacity", "Quality", "Fade"])
        if (o[k] !== undefined && (+o[k] < 0 || +o[k] > 100))
          throw Error(k + " must be between 0 and 100");
      if (id === 69 && +o.Count < 12)
        throw Error("Select at least 12 characters");
      const r = await (id >= 117
        ? pdfPro(id, fs, o, T)
        : id <= 12 ||
            (id >= 60 && id <= 67 && id !== 64) ||
            (id >= 81 && id <= 89 && id !== 88)
          ? documents(id, fs, o, T)
          : id <= 27 || id >= 88
            ? images(id, fs, o, s, T)
            : utility(id, s, b, o));
      R(r);
    } catch (e) {
      E(e.message || String(e));
    } finally {
      P(false);
    }
  }
  function change(k, v) {
    if (![35, 28, 59].includes(id)) R(null);
    let next = { ...o, [k]: v };
    if (k === "Group") {
      const u = units[v].split(" ");
      next.From = u[0];
      next.To = u[1];
    }
    if (k === "Preset") {
      next.Temperature = {
        Warm: 25,
        Cool: -25,
        Vintage: 15,
        Natural: 0,
        Moody: -10,
      }[v];
      next.Contrast = v === "Moody" ? 135 : v === "Vintage" ? 85 : 100;
      next.Saturation = v === "Vintage" ? 60 : v === "Moody" ? 70 : 100;
    }
    O(next);
  }
  return (
    <section className="panel work">
      {hints[id] && <small>{hints[id]}</small>}
      {format && (
        <>
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
          >
            <UploadCloud style={{ margin: "auto" }} />
            Drop files here or click to browse
            <small>
              {format === "*" ? "All files" : format} · 150 MB total
            </small>
            <input
              hidden
              type="file"
              accept={format === "*" ? undefined : format}
              multiple={multiple}
              onChange={(e) => {
                if (e.target.files.length) add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {fs.map((f, i) => (
            <div key={i} className="row">
              {f.name} · {size(f.size)}
              {multiple &&
                [-1, 1].map(
                  (d) =>
                    fs[i + d] && (
                      <button
                        key={d}
                        onClick={() => {
                          const next = fs.slice();
                          next.splice(i + d, 0, ...next.splice(i, 1));
                          F(next);
                          R(null);
                        }}
                      >
                        {d < 0 ? "↑" : "↓"}
                      </button>
                    ),
                )}
              <button
                onClick={() => {
                  F(fs.filter((x) => x !== f));
                  R(null);
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </>
      )}
      {photo && fs.length > 0 && (
        <Interactive
          key={fs[0].name + fs[0].lastModified}
          id={id}
          file={fs[0]}
        />
      )}
      {pdfStudio.includes(id) && fs.length > 0 && (
        <PdfStudio
          key={fs[0].name + fs[0].lastModified}
          id={id}
          file={fs[0]}
        />
      )}
      {[8, 128].includes(id) && fs.length > 0 && (
        <div className="row">
          {thumbs.map(({ data }, i) => (
            <button
              key={i}
              onClick={() =>
                change(
                  id === 128 ? "Order" : "Pages",
                  [o[id === 128 ? "Order" : "Pages"], i + 1]
                    .filter(Boolean)
                    .join(","),
                )
              }
            >
              <Preview file={data} style={{ maxHeight: 120 }} />
              {i + 1}
            </button>
          ))}
        </div>
      )}
      {fs[0]?.type === "application/pdf" &&
        !photo &&
        !pdfStudio.includes(id) && <PdfPreview file={fs[0]} />}
      {!photo && fs[0]?.type.startsWith("image/") && format !== "*" && (
        <Guided file={fs[0]} id={id === 109 ? id : 0} o={o} />
      )}
      {showInput && (
        <textarea
          placeholder={
            id === 76 ? "Enter expression" : "Type or paste input here…"
          }
          value={s}
          onChange={(e) => A(e.target.value)}
        />
      )}
      {[31, 45].includes(id) && (
        <textarea
          placeholder="Second input"
          value={b}
          onChange={(e) => B(e.target.value)}
        />
      )}
      <div className="row">
        {Object.entries(settings[id] || {}).map(([k, x]) => {
          if (
            (k === "Password" && o.Mode !== "Wi-Fi") ||
            (k === "Phone" && o.Mode !== "Contact") ||
            (k === "Height" && o.Mode === "Keep ratio") ||
            (k === "End" && o.Mode !== "Difference") ||
            (k === "Value" &&
              ["Difference", "Date to Unix"].includes(o.Mode)) ||
            (k === "Date" && o.Mode === "Unix to date")
          )
            return null;
          let prop = {
            value: o[k],
            onChange: (e) => change(k, e.target.value),
          };
          return (
            <label key={k}>
              {k === "Count" && id === 69
                ? "Length"
                : k === "Pages"
                  ? "Pages (blank = all)"
                  : k}
              {Array.isArray(x) ? (
                <select {...prop}>
                  {(["From", "To"].includes(k)
                    ? units[o.Group].split(" ")
                    : x
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <input
                  {...prop}
                  type={
                    typeof x === "number"
                      ? "number"
                      : x.startsWith("#")
                        ? "color"
                        : ["Date", "End"].includes(k)
                          ? id === 75
                            ? "datetime-local"
                            : "date"
                          : ["Password", "Owner"].includes(k)
                            ? "password"
                            : "text"
                  }
                  placeholder={k === "Pages" ? "1-3,5" : ""}
                />
              )}
            </label>
          );
        })}
      </div>
      <div className="row">
        {!photo && !pdfStudio.includes(id) && (
          <button className="primary" disabled={busy} onClick={process}>
            {busy
              ? status
              : [34, 54, 64, 68, 69, 79, 80].includes(id)
                ? "Generate"
                : id === 41
                  ? "Format JSON"
                  : id === 76
                    ? "Calculate"
                    : "Process"}
          </button>
        )}
        <button onClick={reset}>Reset</button>
      </div>
      {err && (
        <strong className="err" role="alert">
          {err}
        </strong>
      )}
      {result && (
        <Results
          id={id}
          result={result}
          error={E}
          total={fs[0]?.size}
          original={fs[0]}
          o={o}
        />
      )}
    </section>
  );
}
export default function Workspace({ id, component }) {
  const [key, K] = useState(0);
  return (
    <Suspense fallback="Loading workspace…">
      {component === "editor" ? (
        <Editor id={id} />
      ) : component === "timer" ? (
        <Timer down={id === 78} />
      ) : id === 132 ? (
        <PdfStudio id={132} />
      ) : (
        <Form key={key} id={id} reset={() => K(key + 1)} />
      )}
    </Suspense>
  );
}
