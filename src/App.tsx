import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  BrowserRouter,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Sun,
  Moon,
  Menu,
  X,
  Sparkles,
  Star,
  Search,
  ArrowRight,
  Flame,
  LayoutGrid,
  ShieldCheck,
  History,
  ChevronRight,
  BriefcaseBusiness,
  Heart,
} from "lucide-react";
import { categories, icons, hues, tools, type Tool } from "./registry";
const Workspace = lazy(() => import("./Workspace"));
const Support = lazy(() => import("./Support"));
const nav = [
  ["/", "Home"],
  ["/tools", "All Tools"],
  ["/categories", "Categories"],
  ["/favorites", "Favorites"],
  ["/support", "Support"],
  ["/about", "About"],
];
const catPath = (i: number) =>
  "/categories/" + categories[i].toLowerCase().replace(/ /g, "-");
function Logo() {
  return (
    <Link to="/" className="logo">
      <BriefcaseBusiness size={32} strokeWidth={2.6} />
      TOOLBOX
    </Link>
  );
}
function Credit() {
  return (
    <>
      Built by{" "}
      <a
        href="https://www.instagram.com/steeve.reddy/"
        target="_blank"
        rel="noopener noreferrer"
      >
        @steeve.reddy
      </a>
    </>
  );
}
const SUPPORT_URL = "https://rzp.io/rzp/steeve";
function SupportButton() {
  return (
    <a
      className="support-btn"
      href={SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span aria-hidden>☕</span> Support TOOLBOX
    </a>
  );
}
function SupportCta() {
  return (
    <section className="panel support-strip">
      <div>
        <h2>
          <Heart />
          Support TOOLBOX
        </h2>
        <p>
          Enjoying TOOLBOX? Support its development and help us keep these tools
          free for everyone.
        </p>
      </div>
      <SupportButton />
    </section>
  );
}
function Doodles() {
  return (
    <svg
      aria-hidden
      className="doodles"
      viewBox="0 0 1200 410"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    >
      <defs>
        <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.6" fill="currentColor" stroke="none" />
        </pattern>
        <path
          id="spark"
          d="M0 -15Q1 -2 12 0Q1 1 0 15Q-2 1 -12 0Q-1 -2 0 -15Z"
        />
      </defs>
      <g opacity=".46" fill="url(#dots)" stroke="none">
        <path d="M26 52h100v76H26zM1060 260h115v80h-115z" />
      </g>
      <path
        strokeDasharray="6 8"
        d="M-15 249C64 281 160 159 102 175C40 192 119 302 232 266M1215 167C1166 217 1058 237 1078 192C1097 153 1154 238 986 219"
      />
      <path d="M215 251l21 14-17 20" />
      <g stroke="var(--accent)">
        <use href="#spark" x="213" y="111" />
        <use href="#spark" x="974" y="297" />
        <path d="M249 58l-12-19m27 13-1-20m-28 40-18-7" strokeWidth="3" />
        <g
          transform="translate(985 86) rotate(-9)"
          strokeWidth="2.6"
          strokeLinejoin="round"
        >
          <path d="M0 19L68 0 47 58 28 35 16 47 18 30Z M18 30L68 0 28 35M16 47l12-12" />
        </g>
      </g>
      <use href="#spark" x="946" y="46" />
      <use href="#spark" x="159" y="335" />
      <path d="M74 312h12m-6-6v12M1118 72h14m-7-7v14M944 158h10m-5-5v10M289 191h12m-6-6v12" />
    </svg>
  );
}
function stored(key: string): number[] {
  try {
    return JSON.parse(localStorage[key] || "[]");
  } catch {
    return [];
  }
}
function Site() {
  const { pathname: p } = useLocation(),
    go = useNavigate(),
    [theme, setTheme] = useState(
      localStorage.theme === "light" ? "light" : "dark",
    ),
    [menu, setMenu] = useState(false),
    [fav, F] = useState(() => stored("favorites")),
    [recent, R] = useState(() => stored("recent")),
    [query, Q] = useState(""),
    [category, C] = useState(-1),
    input = useRef<HTMLInputElement>(null);
  const tool = tools.find((t) => t.route === p),
    ci = categories.findIndex((_, i) => catPath(i) === p),
    home = p === "/",
    all = p === "/tools",
    searching = query.trim() !== "";
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    window.scrollTo(0, 0);
    Q("");
    C(-1);
    setMenu(false);
    if (tool) {
      const r = [
        tool.id,
        ...stored("recent").filter((id) => id !== tool.id),
      ].slice(0, 12);
      localStorage.recent = JSON.stringify(r);
      R(r);
    }
    document.title =
      (tool?.name ||
        categories[ci] ||
        nav.find((n) => n[0] === p)?.[1] ||
        "Private browser tools") + " · TOOLBOX";
  }, [p]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        Q("");
        setMenu(false);
      }
      if (
        (e.key === "/" &&
          !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) ||
        ((e.ctrlKey || e.metaKey) && e.key === "k")
      ) {
        e.preventDefault();
        if (!input.current) go("/tools");
        setTimeout(() => input.current?.focus(), 60);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function star(t: Tool) {
    const on = fav.includes(t.id);
    return (
      <button
        className={"star " + (on ? "on" : "")}
        aria-label={(on ? "Remove favorite " : "Favorite ") + t.name}
        onClick={() => {
          const f = on ? fav.filter((id) => id !== t.id) : [...fav, t.id];
          F(f);
          localStorage.favorites = JSON.stringify(f);
        }}
      >
        <Star size={18} fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  function cards(list: Tool[]) {
    return !list.length ? (
      <div className="panel">
        No tools here yet. <Link to="/tools">Browse all tools →</Link>
      </div>
    ) : (
      <div className="grid">
        {list.map((t) => (
          <article key={t.id}>
            <Link to={t.route} title={t.category}>
              <span className={"tile " + t.hue}>
                <t.Icon size={25} />
              </span>
              <h3>{t.name}</h3>
              <p>{t.desc}</p>
            </Link>
            {star(t)}
          </article>
        ))}
      </div>
    );
  }
  function heading(label: string, Icon = Flame, to = "", link = "") {
    return (
      <div className="heading">
        <h2>
          <Icon />
          {label}
        </h2>
        {to && (
          <Link to={to}>
            {link}
            <ArrowRight size={17} />
          </Link>
        )}
      </div>
    );
  }
  const cats = (
    <div className="grid">
      {categories.map((c, i) => {
        const Icon = icons[i];
        return (
          <Link key={c} className="cat" to={catPath(i)}>
            <span className={"tile " + hues[i]}>
              <Icon />
            </span>
            <div>
              {c}
              <p>{tools.filter((t) => t.cat === i).length} tools</p>
            </div>
            <ChevronRight size={17} />
          </Link>
        );
      })}
    </div>
  );
  const matches = tools.filter(
    (t) =>
      (category < 0 || t.cat === category) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((word) => t.keywords.includes(word)),
  );
  const search = (
    <div className="search">
      <Search />
      <input
        ref={input}
        placeholder={`Search ${tools.length} tools...`}
        value={query}
        onChange={(e) => Q(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches.length) go(matches[0].route);
        }}
      />
      {query ? (
        <button onClick={() => Q("")}>
          <X />
        </button>
      ) : (
        <kbd>/</kbd>
      )}
    </div>
  );
  const recents = cards(
      recent.flatMap((id) => tools.filter((t) => t.id === id)),
    ),
    privacy = (
      <section className="panel">
        <h2>
          <ShieldCheck />
          Privacy by Design
        </h2>
        <p>
          Your files are processed in this browser, not uploaded to a server. No
          account or tracking is required. Theme, favorite tools and recent tool
          IDs stay in local storage. Some features download processing
          libraries, OCR data or model weights when needed.
        </p>
      </section>
    );
  return (
    <>
      <header>
        <div className="wrap bar">
          <Logo />
          <nav className={menu ? "open" : ""}>
            {nav.map(([to, n]) => (
              <Link
                key={to}
                className={p === to ? "active" : ""}
                to={to}
                onClick={() => setMenu(false)}
              >
                {n}
              </Link>
            ))}
          </nav>
          <div className="actions">
            <button
              aria-label="Switch theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
            <Link className="studio" to={catPath(7)}>
              <Sparkles size={17} />
              Creative Studio
            </Link>
            <button
              className="hamb"
              aria-label="Menu"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {home && (
          <div className="hero">
            <Doodles />
            <h1>
              Everything you need.
              <br />
              <em>One simple toolbox.</em>
            </h1>
            <p>Free online tools that run privately in your browser.</p>
            {search}
          </div>
        )}
        {all && (
          <>
            <h1>All Tools</h1>
            {search}
            <div className="row filters">
              {["All", ...categories].map((c, i) => (
                <button
                  key={c}
                  className={category === i - 1 ? "primary" : ""}
                  onClick={() => C(i - 1)}
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        )}
        {home && !searching ? (
          <>
            {heading("Popular Tools", Flame, "/tools", "View all tools")}
            {cards(
              tools
                .filter((t) => t.popular >= 0)
                .sort((a, b) => a.popular - b.popular),
            )}
            {heading(
              "Browse Categories",
              LayoutGrid,
              "/categories",
              "View categories",
            )}
            {cats}
            {heading("Featured Tools", Sparkles)}
            {cards(tools.filter((t) => t.featured))}
            {recent.length > 0 && (
              <>
                {heading("Recently Used", History, "/recent", "View recent")}
                {recents}
              </>
            )}
            {privacy}
            <SupportCta />
          </>
        ) : home || all ? (
          <>
            {heading(matches.length + " results", Search)}
            {cards(matches)}
          </>
        ) : tool ? (
          <>
            <div className="crumb">
              <Link to="/">Home</Link> /{" "}
              <Link to={catPath(tool.cat)}>{tool.category}</Link> / {tool.name}
            </div>
            <div className="row tooltitle">
              <span className={"tile " + tool.hue}>
                <tool.Icon />
              </span>
              <h1>{tool.name}</h1>
              {star(tool)}
            </div>
            <p>{tool.desc}</p>
            <Suspense fallback="Loading…">
              <Workspace
                key={tool.id}
                id={tool.id}
                component={tool.component}
              />
            </Suspense>
            <div className="note">
              <ShieldCheck size={19} />
              Private processing · Files stay in your browser. Large files may
              exceed device memory.
            </div>
            <details className="panel">
              <summary>How to use {tool.name}</summary>
              <p>
                {tool.component === "editor"
                  ? "Use the workspace controls for this tool. Upload files where needed, adjust the tool-specific settings and export the result. Each creative tool has its own interface and workflow."
                  : tool.component === "timer"
                    ? "Press Start to begin timing. Pause to hold your time or Reset to start over."
                  : tool.component === "pdfstudio"
                    ? "Upload a PDF, use the page controls and on-page tools, then export the processed PDF. Camera scanning starts directly with no upload."
                    : tool.component === "interactive"
                      ? "Choose a photo and follow the instructions above the canvas. Check the preview before saving your output."
                      : (tool.formats === "Text and values"
                          ? "Enter your values or text. "
                          : "Choose a supported file. ") +
                        "Adjust the available settings and run the tool. Review the result, then copy or download it. Reset clears this workspace."}
              </p>
              <p>
                Input:{" "}
                {tool.formats === "*"
                  ? "Any file type"
                  : tool.formats.replace(/,/g, ", ")}
                .{" "}
                {tool.status === "manual"
                  ? "Uses a manual clone brush, not generative inpainting."
                  : "Use a current browser. Some tools need internet access to load a model or OCR runtime."}
              </p>
            </details>
          </>
        ) : ci >= 0 ? (
          <>
            <h1>{categories[ci]}</h1>
            {ci === 7 && (
              <p>
                Create stunning designs, posters, thumbnails and creative
                visuals directly in your browser.
              </p>
            )}
            {cards(tools.filter((t) => t.cat === ci))}
          </>
        ) : p === "/categories" ? (
          <>
            <h1>Categories</h1>
            {cats}
          </>
        ) : p === "/favorites" ? (
          <>
            <h1>Favorites</h1>
            {cards(tools.filter((t) => fav.includes(t.id)))}
          </>
        ) : p === "/recent" ? (
          <>
            <h1>Recently Used</h1>
            {recents}
          </>
        ) : p === "/support" ? (
          <Suspense fallback="Loading…">
            <Support />
          </Suspense>
        ) : p === "/about" ? (
          <>
            <h1>About TOOLBOX</h1>
            <p>
              Everything you need. One simple toolbox. Explore {tools.length} free
              utilities for documents, images, code, design and everyday tasks.
            </p>
            {privacy}
            <SupportCta />
            <h2>Creator</h2>
            <Credit />
          </>
        ) : p === "/privacy" ? (
          <>
            <h1>Privacy Policy</h1>
            {privacy}
          </>
        ) : (
          <h1>
            Page not found · <Link to="/">Home</Link>
          </h1>
        )}
      </main>
      <footer>
        <div className="wrap row">
          <Logo />
          <Link to="/recent">Recently Used</Link>
          <Link to="/support">Support</Link>
          <SupportButton />
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/about">About</Link>
          <span>
            © 2026 TOOLBOX · <Credit />
          </span>
        </div>
      </footer>
    </>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  );
}
