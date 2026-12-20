import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

type TabId = "palette" | "chart" | "excalidraw" | "d2" | "iso" | "tokens";
type ZoomLevel = "fit" | "100" | "125" | "150";
type D2Layout = "tala" | "elk" | "dagre";

type CheckRow = {
  status: "PASS" | "WARN" | "FAIL";
  label: string;
  detail: string;
};

type PaletteResult = {
  kind?: "palette" | "combined";
  colors: string[];
  mode: "light" | "dark";
  pairs: "adjacent" | "all";
  ordinal: boolean;
  surface: string;
  exitCode: number;
  ok: boolean;
  summary: string;
  checks: CheckRow[];
  raw: string;
};

type LintItem = {
  level: string;
  code: string;
  message: string;
};

type ChartResult = {
  title: string;
  specJson: string;
  lightSvg: string;
  darkSvg: string;
  lintOk: boolean;
  lintRaw: string;
  lintItems: LintItem[];
  renderError?: string;
};

type ExcalidrawResult = {
  title: string;
  sceneJson: string;
  svg: string;
  strict: boolean;
  lintOk: boolean;
  lintRaw: string;
  lintItems: LintItem[];
  renderError?: string;
};

type D2Result = {
  title: string;
  source: string;
  layout: D2Layout;
  sketch: boolean;
  svg: string;
  lintOk: boolean;
  lintRaw: string;
  lintItems: LintItem[];
  renderError?: string;
};

type TokenProfile = {
  profile?: string;
  semantic_light?: Record<string, string>;
  state?: Record<string, unknown>;
  chart_surfaces?: Record<string, { light?: string; dark?: string }>;
  chart_palettes?: Record<string, unknown>;
  table_dark?: Record<string, string>;
};

type IsoEntity = {
  id: string;
  kind: string;
  label: string;
  sublabel?: string;
  badge?: { text: string; tone?: string };
  replicas?: number;
  delta?: string;
  detail?: string;
};

type IsoLink = {
  id: string;
  from: string;
  to: string;
  protocol?: string;
  style?: string;
  detail?: string;
};

type IsoFlow = {
  id: string;
  label: string;
  route: string[];
  tone?: string;
  rate?: number;
  bounce?: boolean;
};

type IsoScene = {
  entities?: IsoEntity[];
  links?: IsoLink[];
  flows?: IsoFlow[];
};

type IsoSpec = {
  lang?: string;
  layout?: string;
  metrics?: Array<{ label: string; value: string; tone?: string }>;
  legend?: Array<{ kind: string; label: string }>;
  scene?: IsoScene;
};

type IsoStep = {
  id: string;
  label: string;
  title: string;
  summary?: string;
  metrics?: Array<{ label: string; value: string; tone?: string }>;
  legend?: Array<{ kind: string; label: string }>;
  changes?: string[];
  svg: string;
  spec?: IsoSpec;
  scene?: IsoScene;
};

type IsoResult = {
  title: string;
  summary?: string;
  lang?: string;
  specJson: string;
  spec?: IsoSpec;
  svg: string;
  steps?: IsoStep[];
  lintOk: boolean;
  lintRaw: string;
  lintItems: LintItem[];
  renderError?: string;
};

type LabPayload = {
  activeTab?: TabId;
  activeProfile?: string;
  availableProfiles?: string[];
  vizctlVersion?: string;
  tokens?: TokenProfile;
  palette?: PaletteResult;
  chart?: ChartResult;
  excalidraw?: ExcalidrawResult;
  d2?: D2Result;
  iso?: IsoResult;
};

const PRESETS: Record<
  string,
  { label: string; mode: "light" | "dark"; surface: string; colors: string[] }
> = {
  defaultLight: {
    label: "Default Light",
    mode: "light",
    surface: "#FFFFFF",
    colors: ["#0072B2", "#D55E00", "#009E73", "#C026D3", "#A16207", "#0284C7"],
  },
  neutralDark: {
    label: "Neutral Dark",
    mode: "dark",
    surface: "#0F172A",
    colors: ["#109B80", "#D45A37", "#4F7DF7", "#BA8100", "#0B9AD8", "#BE3B73"],
  },
  okabeIto: {
    label: "Okabe-Ito",
    mode: "light",
    surface: "#FFFFFF",
    colors: ["#0072B2", "#D55E00", "#009E73", "#9A6700", "#CC79A7"],
  },
};

const state = {
  tab: "palette" as TabId,
  activeProfile: "default",
  availableProfiles: ["default"] as string[],
  colors: [...PRESETS.defaultLight.colors],
  mode: "light" as "light" | "dark",
  pairs: "adjacent" as "adjacent" | "all",
  ordinal: false,
  surface: "#FFFFFF",
  paletteResult: null as PaletteResult | null,
  chart: null as ChartResult | null,
  chartTheme: "light" as "light" | "dark",
  chartZoom: "fit" as ZoomLevel,
  excalidraw: null as ExcalidrawResult | null,
  excalidrawStrict: false,
  excalidrawZoom: "fit" as ZoomLevel,
  d2: null as D2Result | null,
  d2Layout: "tala" as D2Layout,
  d2Sketch: false,
  d2Zoom: "fit" as ZoomLevel,
  iso: null as IsoResult | null,
  isoActiveStep: 0,
  isoActiveFlow: "all",
  isoPlaying: true,
  isoRafId: 0,
  tokens: null as TokenProfile | null,
  vizctlVersion: "",
  busy: false,
  statusMsg: "",
  caps: {
    message: false,
    updateModelContext: false,
    serverTools: false,
  },
};

// Standard Viénot 1999 linear-RGB CVD simulation matrices.
const CVD_MATRICES: Record<string, number[][]> = {
  normal: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

function srgbToLin(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function linToSrgb(c: number): number {
  const x = Math.max(0, Math.min(1, c));
  const s = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, s)) * 255);
}
function simulateHex(hex: string, kind: keyof typeof CVD_MATRICES): string {
  const clean = normalizeHex(hex);
  if (!clean) return "#888888";
  const r = srgbToLin(parseInt(clean.slice(1, 3), 16));
  const g = srgbToLin(parseInt(clean.slice(3, 5), 16));
  const b = srgbToLin(parseInt(clean.slice(5, 7), 16));
  const m = CVD_MATRICES[kind];
  const nr = linToSrgb(m[0][0] * r + m[0][1] * g + m[0][2] * b);
  const ng = linToSrgb(m[1][0] * r + m[1][1] * g + m[1][2] * b);
  const nb = linToSrgb(m[2][0] * r + m[2][1] * g + m[2][2] * b);
  return `#${nr.toString(16).padStart(2, "0")}${ng.toString(16).padStart(2, "0")}${nb.toString(16).padStart(2, "0")}`.toUpperCase();
}
function normalizeHex(raw: string): string | null {
  const t = String(raw ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(t)) return `#${t.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(t)) {
    return `#${t[0]}${t[0]}${t[1]}${t[1]}${t[2]}${t[2]}`.toUpperCase();
  }
  return null;
}
function svgDataUri(svg: string): string {
  if (!svg) return "";
  const bytes = new TextEncoder().encode(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}
function esc(s: unknown): string {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function zoomImgStyle(zoom: ZoomLevel): string {
  return zoom === "fit"
    ? "max-width:100%; height:auto;"
    : `width:${zoom}%; max-width:none; height:auto;`;
}
function getProfileOptions(): string[] {
  const seen = new Set<string>(["default"]);
  const out: string[] = ["default"];
  const add = (p?: string) => {
    const clean = String(p ?? "").trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  for (const p of state.availableProfiles ?? []) add(p);
  add(state.activeProfile);
  add(state.tokens?.profile);
  return out;
}

const app = new App({ name: "vizctl-antigravity", version: "0.4.0" }, {});

function applyPayload(data: LabPayload | undefined, preserveTab = false) {
  if (!data) return;
  if (data.vizctlVersion) state.vizctlVersion = data.vizctlVersion;
  if (Array.isArray(data.availableProfiles)) {
    state.availableProfiles = data.availableProfiles.filter(Boolean);
  }
  if (data.activeProfile) {
    state.activeProfile = data.activeProfile;
  } else if (data.tokens?.profile) {
    state.activeProfile = data.tokens.profile;
  }
  if (data.tokens) state.tokens = data.tokens;
  if (data.palette) {
    state.paletteResult = data.palette;
    const cols = data.palette.colors ?? [];
    if (cols.length) state.colors = [...cols];
    state.mode = data.palette.mode === "dark" ? "dark" : "light";
    state.pairs = data.palette.pairs === "all" ? "all" : "adjacent";
    state.ordinal = Boolean(data.palette.ordinal);
    state.surface =
      data.palette.surface ||
      (state.mode === "dark"
        ? state.tokens?.chart_surfaces?.surface?.dark || "#0F172A"
        : state.tokens?.chart_surfaces?.surface?.light || "#FFFFFF");
  }
  if (data.chart) {
    state.chart = data.chart;
  }
  if (data.excalidraw) {
    state.excalidraw = data.excalidraw;
    state.excalidrawStrict = Boolean(data.excalidraw.strict);
  }
  if (data.d2) {
    state.d2 = data.d2;
    if (
      data.d2.layout === "tala" ||
      data.d2.layout === "elk" ||
      data.d2.layout === "dagre"
    ) {
      state.d2Layout = data.d2.layout;
    }
    state.d2Sketch = Boolean(data.d2.sketch);
  }
  if (data.iso) {
    state.iso = data.iso;
    state.isoActiveStep = 0;
    state.isoActiveFlow = "all";
  }
  if (!preserveTab && data.activeTab) {
    state.tab = data.activeTab;
  }
  render();
}

function setStatus(msg: string) {
  state.statusMsg = msg;
  const el = document.getElementById("status-toast");
  if (el) el.textContent = msg;
  if (msg) {
    window.setTimeout(() => {
      if (state.statusMsg === msg) {
        state.statusMsg = "";
        const cur = document.getElementById("status-toast");
        if (cur) cur.textContent = "";
      }
    }, 3000);
  }
}

async function selectProfile(profile: string) {
  state.activeProfile = profile;
  if (!state.caps.serverTools) {
    render();
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "select_profile_app",
      arguments: { profile },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc) {
      applyPayload(sc, true);
      setStatus(`Profile switched to ${state.activeProfile}.`);
    }
  } catch (err) {
    setStatus(`Failed to switch profile: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function rerenderIso() {
  if (!state.caps.serverTools) {
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "render_iso_app",
      arguments: {
        spec: state.iso?.specJson || "",
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.iso) {
      state.iso = sc.iso;
      state.isoActiveStep = 0;
      state.isoActiveFlow = "all";
      setStatus("2.5D Iso diagram rendered by vizctl.");
    } else if (sc) {
      applyPayload(sc, true);
    }
  } catch (err) {
    setStatus(`Iso render error: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function revalidatePalette() {
  if (!state.caps.serverTools) {
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  const cleanColors = (state.colors ?? [])
    .map(normalizeHex)
    .filter((c): c is string => Boolean(c));
  if (cleanColors.length < 2) {
    setStatus("Provide at least 2 valid hex colors.");
    return;
  }
  state.colors = cleanColors;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "validate_palette_app",
      arguments: {
        colors: cleanColors,
        mode: state.mode,
        pairs: state.pairs,
        ordinal: state.ordinal,
        surface: state.surface,
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.palette) {
      state.paletteResult = sc.palette;
      setStatus("Palette revalidated by vizctl.");
    } else if (sc) {
      applyPayload(sc, true);
    }
  } catch (err) {
    setStatus(`Validation error: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function rerenderChart() {
  if (!state.caps.serverTools) {
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "render_chart_app",
      arguments: {
        spec: state.chart?.specJson || "",
        profile: state.activeProfile,
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.chart) {
      state.chart = sc.chart;
      if (sc.tokens) state.tokens = sc.tokens;
      setStatus("Chart rendered by vizctl.");
    } else if (sc) {
      applyPayload(sc, true);
    }
  } catch (err) {
    setStatus(`Chart render error: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function rerenderExcalidraw() {
  if (!state.caps.serverTools) {
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "render_excalidraw_app",
      arguments: {
        scene: state.excalidraw?.sceneJson || "",
        strict: state.excalidrawStrict,
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.excalidraw) {
      state.excalidraw = sc.excalidraw;
      state.excalidrawStrict = Boolean(sc.excalidraw.strict);
      setStatus("Excalidraw rendered by vizctl.");
    } else if (sc) {
      applyPayload(sc, true);
    }
  } catch (err) {
    setStatus(`Excalidraw render error: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function rerenderD2() {
  if (!state.caps.serverTools) {
    setStatus("Server tools unavailable in this surface.");
    return;
  }
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "render_d2_app",
      arguments: {
        source: state.d2?.source || "",
        layout: state.d2Layout,
        sketch: state.d2Sketch,
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.d2) {
      state.d2 = sc.d2;
      if (
        sc.d2.layout === "tala" ||
        sc.d2.layout === "elk" ||
        sc.d2.layout === "dagre"
      ) {
        state.d2Layout = sc.d2.layout;
      }
      state.d2Sketch = Boolean(sc.d2.sketch);
      setStatus("D2 diagram rendered by vizctl.");
    } else if (sc) {
      applyPayload(sc, true);
    }
  } catch (err) {
    setStatus(`D2 render error: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

function renderLintPill(lintOk: boolean, items: LintItem[]): string {
  const safeItems = items ?? [];
  if (lintOk && safeItems.length === 0) {
    return `<span class="pill pill-pass">LINT OK</span>`;
  }
  const hasFail = safeItems.some(
    (it) => String(it.level ?? "").toUpperCase() === "FAIL"
  );
  const cls = hasFail || !lintOk ? "pill-fail" : "pill-warn";
  const count = safeItems.length;
  const label = count > 0 ? `${count} issue(s)` : "LINT FAIL";
  return `<span class="pill ${cls}">${label}</span>`;
}

function renderLintList(items: LintItem[], toolCmd: string): string {
  const safeItems = items ?? [];
  if (!safeItems.length) {
    return `<div class="muted small">No lint errors or warnings (<code>${esc(toolCmd)}</code>).</div>`;
  }
  return safeItems
    .map((item) => {
      const lvl = String(item.level ?? "").toUpperCase();
      const cls = lvl === "FAIL" ? "pill-fail" : "pill-warn";
      const tag = item.code ? `${item.code}${lvl ? ` ${lvl}` : ""}` : lvl || "WARN";
      return `
        <div class="check-row">
          <span class="pill ${cls}">${esc(tag)}</span>
          <span class="check-detail">${esc(item.message)}</span>
        </div>`;
    })
    .join("");
}

function renderZoomButtons(attr: string, current: ZoomLevel): string {
  return (["fit", "100", "125", "150"] as const)
    .map(
      (z) =>
        `<button class="btn btn-sm ${current === z ? "btn-active" : ""}" ${attr}="${z}">${
          z === "fit" ? "Fit" : `${z}%`
        }</button>`
    )
    .join("");
}

function renderPaletteTab(): string {
  const res = state.paletteResult;
  const colors = state.colors ?? [];
  const rows = res?.checks ?? [];
  const badgeClass = res
    ? res.ok
      ? "pill-pass"
      : "pill-fail"
    : "pill-info";
  const badgeText = res ? (res.ok ? "OK" : "FAIL") : "—";
  const surfaceBg =
    normalizeHex(state.surface) ??
    (state.mode === "dark"
      ? state.tokens?.chart_surfaces?.surface?.dark || "#0F172A"
      : state.tokens?.chart_surfaces?.surface?.light || "#FFFFFF");

  const swatchesHtml = colors
    .map(
      (c, i) => `
      <div class="swatch-editor">
        <input type="color" class="color-picker" data-idx="${i}" value="${esc(
          normalizeHex(c) ?? "#0072B2"
        )}" aria-label="Color ${i + 1}" />
        <input type="text" class="hex-input" data-idx="${i}" value="${esc(c)}" maxlength="7" aria-label="Hex color ${i + 1}" />
        <button class="icon-btn" data-remove="${i}" title="Remove color" ${
          colors.length <= 2 ? "disabled" : ""
        }>×</button>
      </div>`
    )
    .join("");

  const cvdKinds: Array<{ key: keyof typeof CVD_MATRICES; label: string }> = [
    { key: "normal", label: "Normal vision" },
    { key: "protan", label: "Protanopia" },
    { key: "deutan", label: "Deuteranopia" },
    { key: "tritan", label: "Tritanopia" },
  ];

  const cvdHtml = cvdKinds
    .map(
      (k) => `
      <div class="cvd-row">
        <span class="cvd-label">${k.label}</span>
        <div class="cvd-strip" style="background:${surfaceBg}">
          ${colors
            .map((c) => {
              const sim = simulateHex(c, k.key);
              return `<span class="cvd-chip" style="background:${sim}" title="${esc(c)} -> ${sim}"></span>`;
            })
            .join("")}
        </div>
      </div>`
    )
    .join("");

  const checksHtml = rows.length
    ? rows
        .map(
          (r) => `
          <div class="check-row">
            <span class="pill ${
              r.status === "PASS"
                ? "pill-pass"
                : r.status === "WARN"
                ? "pill-warn"
                : "pill-fail"
            }">${esc(r.status)}</span>
            <span class="check-label">${esc(r.label)}</span>
            <span class="check-detail">${esc(r.detail)}</span>
          </div>`
        )
        .join("")
    : `<div class="muted small">Click "Revalidate" to run <code>vizctl validate-palette</code>.</div>`;

  return `
    <section class="panel">
      <div class="toolbar">
        <div class="presets">
          ${Object.entries(PRESETS)
            .map(
              ([id, p]) =>
                `<button class="btn btn-sm" data-preset="${id}">${esc(p.label)}</button>`
            )
            .join("")}
        </div>
        <span class="pill ${badgeClass}">${badgeText}</span>
      </div>

      <div class="controls-row">
        <label class="field">
          <span>Mode</span>
          <select id="sel-mode">
            <option value="light" ${state.mode === "light" ? "selected" : ""}>Light</option>
            <option value="dark" ${state.mode === "dark" ? "selected" : ""}>Dark</option>
          </select>
        </label>
        <label class="field">
          <span>Pairs</span>
          <select id="sel-pairs" ${state.ordinal ? "disabled" : ""}>
            <option value="adjacent" ${state.pairs === "adjacent" ? "selected" : ""}>adjacent</option>
            <option value="all" ${state.pairs === "all" ? "selected" : ""}>all</option>
          </select>
        </label>
        <label class="field check-inline">
          <input type="checkbox" id="chk-ordinal" ${state.ordinal ? "checked" : ""} />
          <span>ordinal</span>
        </label>
        <label class="field">
          <span>Surface</span>
          <input type="text" id="inp-surface" class="hex-input hex-sm" value="${esc(state.surface)}" maxlength="7" />
        </label>
        <button class="btn btn-sm" id="btn-add-color">+ Color</button>
        <button class="btn btn-primary btn-sm" id="btn-revalidate" ${state.busy ? "disabled" : ""}>
          ${state.busy ? "Validating..." : "Revalidate"}
        </button>
      </div>

      <div class="swatches-grid">${swatchesHtml}</div>

      <div class="subcard">
        <div class="subcard-title">Colorblindness simulation (Viénot) on ${esc(surfaceBg)}</div>
        ${cvdHtml}
      </div>

      <div class="subcard">
        <div class="subcard-title"><code>vizctl validate-palette</code> results</div>
        <div class="checks-list">${checksHtml}</div>
      </div>

      <div class="actions-row">
        ${
          state.caps.updateModelContext
            ? `<button class="btn btn-sm" id="btn-attach-ctx">Attach to context</button>`
            : ""
        }
        ${
          state.caps.message
            ? `<button class="btn btn-sm" id="btn-send-msg">Send to chat</button>`
            : ""
        }
      </div>
    </section>
  `;
}

function renderChartTab(): string {
  const ch = state.chart;
  if (!ch) {
    return `
      <section class="panel">
        <div class="empty">
          <p class="muted">No chart loaded yet.</p>
          <button class="btn btn-primary btn-sm" id="btn-rerender-chart" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Rendering..." : "Render demo chart"}
          </button>
        </div>
      </section>
    `;
  }
  const svg = state.chartTheme === "dark" ? ch.darkSvg : ch.lightSvg;
  const lintItems = ch.lintItems ?? [];

  return `
    <section class="panel">
      <div class="toolbar">
        <div class="btn-group">
          <button class="btn btn-sm ${state.chartTheme === "light" ? "btn-active" : ""}" data-chart-theme="light">Light</button>
          <button class="btn btn-sm ${state.chartTheme === "dark" ? "btn-active" : ""}" data-chart-theme="dark">Dark</button>
        </div>
        <div class="btn-group">
          ${renderZoomButtons("data-zoom", state.chartZoom)}
        </div>
        <div class="toolbar-right">
          ${renderLintPill(Boolean(ch.lintOk), lintItems)}
          <button class="btn btn-sm" id="btn-rerender-chart" ${state.busy ? "disabled" : ""}>Re-render</button>
        </div>
      </div>

      ${
        ch.renderError
          ? `<div class="subcard"><span class="pill pill-fail">ERROR</span> ${esc(ch.renderError)}</div>`
          : `<div class="chart-stage" style="background:${
              state.chartTheme === "dark"
                ? state.tokens?.chart_surfaces?.surface?.dark || "#0F172A"
                : state.tokens?.chart_surfaces?.surface?.light || "#FFFFFF"
            }">
              <img src="${svgDataUri(svg)}" alt="${esc(ch.title || "Chart")}" style="${zoomImgStyle(
                state.chartZoom
              )}" />
            </div>`
      }

      <div class="subcard">
        <div class="subcard-title">Diagnostics <code>vizctl lint-chart</code></div>
        <div class="checks-list">${renderLintList(lintItems, "vizctl lint-chart")}</div>
      </div>
    </section>
  `;
}

function renderExcalidrawTab(): string {
  const ex = state.excalidraw;
  if (!ex) {
    return `
      <section class="panel">
        <div class="empty">
          <p class="muted">No Excalidraw diagram loaded yet.</p>
          <button class="btn btn-primary btn-sm" id="btn-rerender-excalidraw" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Rendering..." : "Render demo Excalidraw"}
          </button>
        </div>
      </section>
    `;
  }
  const lintItems = ex.lintItems ?? [];

  return `
    <section class="panel">
      <div class="toolbar">
        <div class="btn-group">
          <label class="field check-inline">
            <input type="checkbox" id="chk-excalidraw-strict" ${state.excalidrawStrict ? "checked" : ""} ${
              state.busy ? "disabled" : ""
            } />
            <span><code>--strict</code></span>
          </label>
        </div>
        <div class="btn-group">
          ${renderZoomButtons("data-excalidraw-zoom", state.excalidrawZoom)}
        </div>
        <div class="toolbar-right">
          ${renderLintPill(Boolean(ex.lintOk), lintItems)}
          <button class="btn btn-sm" id="btn-rerender-excalidraw" ${state.busy ? "disabled" : ""}>Re-render</button>
        </div>
      </div>

      ${
        ex.renderError
          ? `<div class="subcard"><span class="pill pill-fail">ERROR</span> ${esc(ex.renderError)}</div>`
          : `<div class="diagram-stage">
              <img src="${svgDataUri(ex.svg)}" alt="${esc(
                ex.title || "Excalidraw diagram"
              )}" style="${zoomImgStyle(state.excalidrawZoom)}" />
            </div>`
      }

      <div class="subcard">
        <div class="subcard-title">Diagnostics <code>vizctl render-excalidraw</code> (E1–E7)</div>
        <div class="checks-list">${renderLintList(lintItems, "vizctl render-excalidraw")}</div>
      </div>
    </section>
  `;
}

function renderD2Tab(): string {
  const d2 = state.d2;
  if (!d2) {
    return `
      <section class="panel">
        <div class="empty">
          <p class="muted">No D2 diagram loaded yet.</p>
          <button class="btn btn-primary btn-sm" id="btn-rerender-d2" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Rendering..." : "Render demo D2"}
          </button>
        </div>
      </section>
    `;
  }
  const lintItems = d2.lintItems ?? [];

  return `
    <section class="panel">
      <div class="toolbar">
        <div class="btn-group">
          <label class="field">
            <span>Layout</span>
            <select id="sel-d2-layout" ${state.busy ? "disabled" : ""}>
              <option value="tala" ${state.d2Layout === "tala" ? "selected" : ""}>tala</option>
              <option value="elk" ${state.d2Layout === "elk" ? "selected" : ""}>elk</option>
              <option value="dagre" ${state.d2Layout === "dagre" ? "selected" : ""}>dagre</option>
            </select>
          </label>
          <label class="field check-inline">
            <input type="checkbox" id="chk-d2-sketch" ${state.d2Sketch ? "checked" : ""} ${
              state.busy ? "disabled" : ""
            } />
            <span><code>--sketch</code></span>
          </label>
        </div>
        <div class="btn-group">
          ${renderZoomButtons("data-d2-zoom", state.d2Zoom)}
        </div>
        <div class="toolbar-right">
          ${renderLintPill(Boolean(d2.lintOk), lintItems)}
          <button class="btn btn-sm" id="btn-rerender-d2" ${state.busy ? "disabled" : ""}>Re-render</button>
        </div>
      </div>

      ${
        d2.renderError
          ? `<div class="subcard"><span class="pill pill-fail">ERROR</span> ${esc(d2.renderError)}</div>`
          : `<div class="diagram-stage">
              <img src="${svgDataUri(d2.svg)}" alt="${esc(
                d2.title || "D2 diagram"
              )}" style="${zoomImgStyle(state.d2Zoom)}" />
            </div>`
      }

      <div class="subcard">
        <div class="subcard-title">Diagnostics <code>vizctl render-d2</code> (D1–D9)</div>
        <div class="checks-list">${renderLintList(lintItems, "vizctl render-d2")}</div>
      </div>
    </section>
  `;
}

function isoStrings(lang?: string) {
  const pt = String(lang ?? "").toLowerCase().startsWith("pt");
  return pt
    ? {
        allFlows: "Todos os fluxos",
        pause: "Pausar",
        play: "Reproduzir",
        rerender: "Re-renderizar",
        prev: "Anterior",
        next: "Próximo",
        inspector: "Inspetor",
        component: "Componente",
        link: "Conexão",
        hint: "Clique em qualquer componente ou conexão para inspecionar seu papel e protocolo.",
        noNotes: "Sem notas adicionais.",
        connects: "Conecta",
        to: "a",
        changes: "Mudanças",
        diagnostics: "Diagnósticos",
      }
    : {
        allFlows: "All flows",
        pause: "Pause",
        play: "Play",
        rerender: "Re-render",
        prev: "Prev",
        next: "Next",
        inspector: "Inspector",
        component: "Component",
        link: "Link",
        hint: "Click any component or link to inspect its role and protocol.",
        noNotes: "No extra notes provided.",
        connects: "Connects",
        to: "to",
        changes: "Changes",
        diagnostics: "Diagnostics",
      };
}

function getIsoSteps(iso: IsoResult): IsoStep[] {
  if (Array.isArray(iso.steps) && iso.steps.length > 0) {
    return iso.steps;
  }
  return [
    {
      id: "step-1",
      label: iso.title || "Overview",
      title: iso.title || "2.5D Iso",
      summary: iso.summary,
      metrics: iso.spec?.metrics,
      legend: iso.spec?.legend,
      svg: iso.svg,
      spec: iso.spec,
      scene: iso.spec?.scene,
    },
  ];
}

function changeChipClass(change: string): string {
  const t = change.trim();
  if (t.startsWith("+")) return "pill-pass";
  if (t.startsWith("~")) return "pill-info";
  if (t.startsWith("-") || t.startsWith("×")) return "pill-fail";
  return "pill-warn";
}

function renderIsoTab(): string {
  const iso = state.iso;
  if (!iso) {
    return `
      <section class="panel">
        <div class="empty">
          <p class="muted">No 2.5D isometric diagram loaded yet.</p>
          <button class="btn btn-primary btn-sm" id="btn-rerender-iso" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Rendering..." : "Render demo 2.5D Iso"}
          </button>
        </div>
      </section>
    `;
  }
  const steps = getIsoSteps(iso);
  const idx = Math.max(0, Math.min(steps.length - 1, state.isoActiveStep));
  state.isoActiveStep = idx;
  const activeStep = steps[idx];
  const lang = iso.lang || iso.spec?.lang || "en";
  const tr = isoStrings(lang);

  const lintItems = iso.lintItems ?? [];
  const activeScene = activeStep.scene ?? activeStep.spec?.scene ?? iso.spec?.scene;
  const flows = activeScene?.flows ?? [];
  const metrics = activeStep.metrics ?? iso.spec?.metrics ?? [];
  const changes = activeStep.changes ?? [];
  const stepTitle = activeStep.title || iso.title;
  const stepSummary = activeStep.summary ?? iso.summary ?? "";
  const stepSvg = activeStep.svg || iso.svg;

  const stepperHtml =
    steps.length > 1
      ? `<div class="toolbar" id="iso-stepper">
           <div class="btn-group">
             <button class="btn btn-sm" id="btn-iso-prev" ${idx <= 0 ? "disabled" : ""}>← ${tr.prev}</button>
             ${steps
               .map(
                 (s, i) =>
                   `<button class="btn btn-sm ${i === idx ? "btn-active" : ""}" data-iso-step="${i}">${i + 1}. ${esc(s.label || s.title || s.id)}</button>`
               )
               .join("")}
             <button class="btn btn-sm" id="btn-iso-next" ${idx >= steps.length - 1 ? "disabled" : ""}>${tr.next} →</button>
           </div>
           <span class="small muted">${idx + 1} / ${steps.length}</span>
         </div>`
      : "";

  const changesHtml = changes.length
    ? `<div class="actions-row" id="iso-changes">
         <span class="small muted">${tr.changes}:</span>
         ${changes
           .map((c) => `<span class="pill ${changeChipClass(c)}">${esc(c)}</span>`)
           .join("")}
       </div>`
    : "";

  return `
    <section class="panel">
      ${stepperHtml}
      <div class="toolbar">
        <div class="btn-group">
          ${
            flows.length
              ? `<button class="btn btn-sm ${state.isoActiveFlow === "all" ? "btn-active" : ""}" data-iso-flow="all">${tr.allFlows}</button>` +
                flows
                  .map(
                    (f) =>
                      `<button class="btn btn-sm ${state.isoActiveFlow === f.id ? "btn-active" : ""}" data-iso-flow="${esc(f.id)}">${esc(f.label)}</button>`
                  )
                  .join("")
              : ""
          }
        </div>
        <div class="toolbar-right">
          ${flows.length ? `<button class="btn btn-sm" id="btn-iso-play">${state.isoPlaying ? tr.pause : tr.play}</button>` : ""}
          ${renderLintPill(Boolean(iso.lintOk), lintItems)}
          <button class="btn btn-sm" id="btn-rerender-iso" ${state.busy ? "disabled" : ""}>${tr.rerender}</button>
        </div>
      </div>

      ${changesHtml}

      ${
        metrics.length
          ? `<div class="actions-row">${metrics
              .map(
                (m) =>
                  `<span class="token-chip"><strong>${esc(m.label)}:</strong> <code>${esc(m.value)}</code></span>`
              )
              .join("")}</div>`
          : ""
      }

      ${
        iso.renderError
          ? `<div class="subcard"><span class="pill pill-fail">ERROR</span> ${esc(iso.renderError)}</div>`
          : `<div class="diagram-stage" id="iso-svg-host" data-step-index="${idx}" style="padding:8px;overflow:auto;"></div>
             <div class="subcard" id="iso-inspector">
               <div class="subcard-title" id="iso-ins-kicker">${tr.inspector}</div>
               <strong id="iso-ins-title">${esc(stepTitle)}</strong>
               <span class="small muted" id="iso-ins-body">${esc(stepSummary || tr.hint)}</span>
             </div>`
      }

      <div class="subcard">
        <div class="subcard-title">${tr.diagnostics} <code>vizctl render-iso</code> (I1–I4)</div>
        <div class="checks-list">${renderLintList(lintItems, "vizctl render-iso")}</div>
      </div>
    </section>
  `;
}

function renderTokensTab(): string {
  const t = state.tokens;
  if (!t) {
    return `<section class="panel"><p class="muted">No tokens loaded yet.</p></section>`;
  }
  const sem = t.semantic_light ?? {};
  const surfaces = t.chart_surfaces ?? {};
  const pal = (t.chart_palettes ?? {}) as Record<string, unknown>;

  const swatchRow = (label: string, colors: string[]) => `
    <div class="token-row">
      <span class="token-label">${esc(label)}</span>
      <div class="token-swatches">
        ${(colors ?? [])
          .map(
            (c) => `
            <span class="token-chip" title="${esc(c)}">
              <span class="token-dot" style="background:${esc(c)}"></span>
              <code>${esc(c)}</code>
            </span>`
          )
          .join("")}
      </div>
    </div>`;

  const cat = Array.isArray(pal.categorical) ? (pal.categorical as string[]) : [];
  const seq = Array.isArray(pal.sequential) ? (pal.sequential as string[]) : [];
  const ord = (pal.ordinal ?? {}) as { light?: string[]; dark?: string[] };
  const div = (pal.diverging ?? {}) as { light?: string[]; dark?: string[] };
  const ordLight = ord.light ?? [];
  const ordDark = ord.dark ?? [];
  const divLight = div.light ?? [];
  const divDark = div.dark ?? [];

  return `
    <section class="panel">
      <div class="toolbar">
        <strong>Active profile: <code>${esc(t.profile ?? state.activeProfile ?? "default")}</code></strong>
        <span class="muted small">${esc(state.vizctlVersion)}</span>
      </div>
      <div class="subcard">
        <div class="subcard-title">Semantic (light)</div>
        ${Object.entries(sem)
          .map(([k, v]) => swatchRow(k, [v]))
          .join("")}
      </div>
      <div class="subcard">
        <div class="subcard-title">Chart surfaces (light / dark)</div>
        ${Object.entries(surfaces)
          .map(([k, v]) =>
            swatchRow(k, [v?.light ?? "", v?.dark ?? ""].filter(Boolean))
          )
          .join("")}
      </div>
      <div class="subcard">
        <div class="subcard-title">Palettes</div>
        ${cat.length ? swatchRow("categorical", cat) : ""}
        ${seq.length ? swatchRow("sequential", seq) : ""}
        ${ordLight.length ? swatchRow("ordinal.light", ordLight) : ""}
        ${ordDark.length ? swatchRow("ordinal.dark", ordDark) : ""}
        ${divLight.length ? swatchRow("diverging.light", divLight) : ""}
        ${divDark.length ? swatchRow("diverging.dark", divDark) : ""}
      </div>
    </section>
  `;
}

function renderActiveTab(): string {
  switch (state.tab) {
    case "palette":
      return renderPaletteTab();
    case "chart":
      return renderChartTab();
    case "excalidraw":
      return renderExcalidrawTab();
    case "d2":
      return renderD2Tab();
    case "iso":
      return renderIsoTab();
    case "tokens":
      return renderTokensTab();
  }
}

function render() {
  const root = document.getElementById("root");
  if (!root) return;
  const profiles = getProfileOptions();
  const currentProfile = state.activeProfile || state.tokens?.profile || "default";

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "palette", label: "Palette" },
    { id: "chart", label: "Chart" },
    { id: "excalidraw", label: "Excalidraw" },
    { id: "d2", label: "D2" },
    { id: "iso", label: "Iso 2.5D" },
    { id: "tokens", label: "Tokens" },
  ];

  root.innerHTML = `
    <div class="shell">
      <header class="hdr">
        <div class="hdr-left">
          <span class="brand-dot"></span>
          <strong>vizctl</strong>
          <select id="sel-profile" class="profile-select" aria-label="Token profile" ${
            state.busy ? "disabled" : ""
          }>
            ${profiles
              .map(
                (p) =>
                  `<option value="${esc(p)}" ${
                    p === currentProfile ? "selected" : ""
                  }>${esc(p)}</option>`
              )
              .join("")}
          </select>
        </div>
        <nav class="tabs" role="tablist">
          ${tabs
            .map(
              (t) =>
                `<button class="tab ${
                  state.tab === t.id ? "tab-active" : ""
                }" data-tab="${t.id}" role="tab" aria-selected="${
                  state.tab === t.id
                }">${t.label}</button>`
            )
            .join("")}
        </nav>
      </header>
      <main>
        ${renderActiveTab()}
      </main>
      <footer class="ftr">
        <span id="status-toast" class="small muted">${esc(state.statusMsg)}</span>
        <span class="small muted">MCP App · <code>ext-apps</code></span>
      </footer>
    </div>
  `;
  bindEvents();
}

function bindEvents() {
  const selProfile = document.getElementById(
    "sel-profile"
  ) as HTMLSelectElement | null;
  if (selProfile) {
    selProfile.onchange = () => {
      void selectProfile(selProfile.value);
    };
  }

  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
    btn.onclick = () => {
      const next = btn.dataset.tab as TabId;
      state.tab = next;
      render();
      if (state.caps.serverTools) {
        if (next === "chart" && !state.chart) {
          void rerenderChart();
        } else if (next === "excalidraw" && !state.excalidraw) {
          void rerenderExcalidraw();
        } else if (next === "d2" && !state.d2) {
          void rerenderD2();
        } else if (next === "iso" && !state.iso) {
          void rerenderIso();
        }
      }
    };
  });

  document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((btn) => {
    btn.onclick = () => {
      const p = PRESETS[btn.dataset.preset ?? ""];
      if (!p) return;
      state.colors = [...p.colors];
      state.mode = p.mode;
      state.surface = p.surface;
      state.ordinal = false;
      void revalidatePalette();
    };
  });

  document.querySelectorAll<HTMLInputElement>(".color-picker").forEach((inp) => {
    inp.oninput = () => {
      const idx = Number(inp.dataset.idx);
      state.colors[idx] = inp.value.toUpperCase();
      const txt = document.querySelector<HTMLInputElement>(
        `.hex-input[data-idx="${idx}"]`
      );
      if (txt) txt.value = state.colors[idx];
      renderCvdOnly();
    };
    inp.onchange = () => {
      void revalidatePalette();
    };
  });

  document.querySelectorAll<HTMLInputElement>(".hex-input[data-idx]").forEach((inp) => {
    inp.onchange = () => {
      const idx = Number(inp.dataset.idx);
      const norm = normalizeHex(inp.value);
      if (norm) {
        state.colors[idx] = norm;
        void revalidatePalette();
      }
    };
  });

  document.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.remove);
      if ((state.colors ?? []).length <= 2) return;
      state.colors.splice(idx, 1);
      void revalidatePalette();
    };
  });

  const selMode = document.getElementById("sel-mode") as HTMLSelectElement | null;
  if (selMode) {
    selMode.onchange = () => {
      state.mode = selMode.value === "dark" ? "dark" : "light";
      state.surface =
        state.mode === "dark"
          ? state.tokens?.chart_surfaces?.surface?.dark || "#0F172A"
          : state.tokens?.chart_surfaces?.surface?.light || "#FFFFFF";
      void revalidatePalette();
    };
  }
  const selPairs = document.getElementById("sel-pairs") as HTMLSelectElement | null;
  if (selPairs) {
    selPairs.onchange = () => {
      state.pairs = selPairs.value === "all" ? "all" : "adjacent";
      void revalidatePalette();
    };
  }
  const chkOrd = document.getElementById("chk-ordinal") as HTMLInputElement | null;
  if (chkOrd) {
    chkOrd.onchange = () => {
      state.ordinal = chkOrd.checked;
      void revalidatePalette();
    };
  }
  const inpSurface = document.getElementById("inp-surface") as HTMLInputElement | null;
  if (inpSurface) {
    inpSurface.onchange = () => {
      const norm = normalizeHex(inpSurface.value);
      if (norm) {
        state.surface = norm;
        void revalidatePalette();
      }
    };
  }
  const btnAdd = document.getElementById("btn-add-color");
  if (btnAdd) {
    btnAdd.onclick = () => {
      state.colors.push("#0072B2");
      void revalidatePalette();
    };
  }
  const btnRev = document.getElementById("btn-revalidate");
  if (btnRev) {
    btnRev.onclick = () => {
      void revalidatePalette();
    };
  }

  const btnAttach = document.getElementById("btn-attach-ctx");
  if (btnAttach) {
    btnAttach.onclick = async () => {
      const summary = `vizctl palette (${state.mode}, ${
        state.ordinal ? "ordinal" : state.pairs
      }, surface ${state.surface}): ${(state.colors ?? []).join(", ")} — ${
        state.paletteResult?.ok ? "OK" : "FAIL"
      }`;
      await app.updateModelContext({
        content: [
          {
            type: "text",
            text: summary,
            _meta: {
              "com.google.antigravity/ui": {
                label: `Palette (${(state.colors ?? []).length} colors)`,
              },
            },
          },
        ],
      });
      setStatus("Palette attached to context.");
    };
  }

  const btnSend = document.getElementById("btn-send-msg");
  if (btnSend) {
    btnSend.onclick = async () => {
      const status = state.paletteResult?.ok ? "PASS" : "FAIL";
      await app.sendMessage({
        role: "user",
        content: [
          {
            type: "text",
            text: `Validated this palette in vizctl (${state.mode}, ${
              state.ordinal ? "ordinal" : state.pairs
            }, surface ${state.surface}): ${(state.colors ?? []).join(
              ", "
            )} — status: ${status}. Thoughts?`,
          },
        ],
      });
      setStatus("Sent to chat.");
    };
  }

  // Chart controls
  document
    .querySelectorAll<HTMLButtonElement>("[data-chart-theme]")
    .forEach((btn) => {
      btn.onclick = () => {
        state.chartTheme = btn.dataset.chartTheme === "dark" ? "dark" : "light";
        render();
      };
    });
  document.querySelectorAll<HTMLButtonElement>("[data-zoom]").forEach((btn) => {
    btn.onclick = () => {
      state.chartZoom = btn.dataset.zoom as ZoomLevel;
      render();
    };
  });
  const btnRerenderChart = document.getElementById("btn-rerender-chart");
  if (btnRerenderChart) {
    btnRerenderChart.onclick = () => {
      void rerenderChart();
    };
  }

  // Excalidraw controls
  const chkExStrict = document.getElementById(
    "chk-excalidraw-strict"
  ) as HTMLInputElement | null;
  if (chkExStrict) {
    chkExStrict.onchange = () => {
      state.excalidrawStrict = chkExStrict.checked;
      void rerenderExcalidraw();
    };
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-excalidraw-zoom]")
    .forEach((btn) => {
      btn.onclick = () => {
        state.excalidrawZoom = btn.dataset.excalidrawZoom as ZoomLevel;
        render();
      };
    });
  const btnRerenderEx = document.getElementById("btn-rerender-excalidraw");
  if (btnRerenderEx) {
    btnRerenderEx.onclick = () => {
      void rerenderExcalidraw();
    };
  }

  // D2 controls
  const selD2Layout = document.getElementById(
    "sel-d2-layout"
  ) as HTMLSelectElement | null;
  if (selD2Layout) {
    selD2Layout.onchange = () => {
      state.d2Layout = selD2Layout.value as D2Layout;
      void rerenderD2();
    };
  }
  const chkD2Sketch = document.getElementById(
    "chk-d2-sketch"
  ) as HTMLInputElement | null;
  if (chkD2Sketch) {
    chkD2Sketch.onchange = () => {
      state.d2Sketch = chkD2Sketch.checked;
      void rerenderD2();
    };
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-d2-zoom]")
    .forEach((btn) => {
      btn.onclick = () => {
        state.d2Zoom = btn.dataset.d2Zoom as ZoomLevel;
        render();
      };
    });
  const btnRerenderD2 = document.getElementById("btn-rerender-d2");
  if (btnRerenderD2) {
    btnRerenderD2.onclick = () => {
      void rerenderD2();
    };
  }

  // Iso 2.5D controls + live packet animation
  if (state.isoRafId) {
    window.cancelAnimationFrame(state.isoRafId);
    state.isoRafId = 0;
  }
  const btnRerenderIso = document.getElementById("btn-rerender-iso");
  if (btnRerenderIso) {
    btnRerenderIso.onclick = () => {
      void rerenderIso();
    };
  }
  const btnIsoPlay = document.getElementById("btn-iso-play");
  if (btnIsoPlay) {
    const tr = isoStrings(state.iso?.lang || state.iso?.spec?.lang);
    btnIsoPlay.onclick = () => {
      state.isoPlaying = !state.isoPlaying;
      btnIsoPlay.textContent = state.isoPlaying ? tr.pause : tr.play;
    };
  }
  const btnIsoPrev = document.getElementById("btn-iso-prev");
  if (btnIsoPrev) {
    btnIsoPrev.onclick = () => {
      if (state.isoActiveStep > 0) {
        state.isoActiveStep -= 1;
        state.isoActiveFlow = "all";
        render();
      }
    };
  }
  const btnIsoNext = document.getElementById("btn-iso-next");
  if (btnIsoNext) {
    btnIsoNext.onclick = () => {
      const count = state.iso ? getIsoSteps(state.iso).length : 0;
      if (state.isoActiveStep < count - 1) {
        state.isoActiveStep += 1;
        state.isoActiveFlow = "all";
        render();
      }
    };
  }
  document.querySelectorAll<HTMLButtonElement>("[data-iso-step]").forEach((btn) => {
    btn.onclick = () => {
      const nextIdx = Number(btn.dataset.isoStep);
      if (!Number.isNaN(nextIdx)) {
        state.isoActiveStep = nextIdx;
        state.isoActiveFlow = "all";
        render();
      }
    };
  });
  document.querySelectorAll<HTMLButtonElement>("[data-iso-flow]").forEach((btn) => {
    btn.onclick = () => {
      state.isoActiveFlow = btn.dataset.isoFlow || "all";
      render();
    };
  });
  if (state.tab === "iso" && state.iso && !state.iso.renderError) {
    startIsoRuntime();
  }
}

const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "g",
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "filter",
  "fegaussianblur",
  "fedropshadow",
  "feoffset",
  "fecolormatrix",
  "feflood",
  "fecomposite",
  "femerge",
  "femergenode",
  "clippath",
  "mask",
  "pattern",
  "path",
  "polygon",
  "polyline",
  "rect",
  "circle",
  "ellipse",
  "line",
  "text",
  "tspan",
  "title",
  "desc",
]);

function sanitizeSvgFragment(raw: string): SVGSVGElement | null {
  if (!raw || typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(raw, "image/svg+xml");
  if (doc.querySelector("parsererror")) return null;
  const root = doc.documentElement;
  if (!root || root.localName.toLowerCase() !== "svg") return null;

  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.localName.toLowerCase();
      if (!ALLOWED_SVG_TAGS.has(tag)) {
        child.remove();
        continue;
      }
      walk(child);
    }
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;
      if (name.startsWith("on")) {
        node.removeAttribute(attr.name);
        continue;
      }
      if ((name === "href" || name === "xlink:href") && !val.trim().startsWith("#")) {
        node.removeAttribute(attr.name);
        continue;
      }
      if (name === "style" && /url\s*\(\s*['"]?\s*(?!#)/i.test(val)) {
        node.removeAttribute(attr.name);
        continue;
      }
    }
  };
  walk(root);
  return root as unknown as SVGSVGElement;
}

function startIsoRuntime() {
  const host = document.getElementById("iso-svg-host");
  if (!host || !state.iso) return;
  const steps = getIsoSteps(state.iso);
  const activeStep = steps[Math.max(0, Math.min(steps.length - 1, state.isoActiveStep))];
  const stepSvg = activeStep.svg || state.iso.svg || "";
  const cleanSvg = sanitizeSvgFragment(stepSvg);
  host.replaceChildren();
  if (cleanSvg) {
    host.appendChild(document.importNode(cleanSvg, true));
  }
  const svg = host.querySelector<SVGSVGElement>("svg");
  const packetLayer = host.querySelector<SVGGElement>("#viz-packets, .iso-packets");
  const scene = activeStep.scene ?? activeStep.spec?.scene ?? state.iso.spec?.scene;
  const tr = isoStrings(state.iso.lang || state.iso.spec?.lang);
  if (!svg || !scene) return;
  svg.style.width = "100%";
  svg.style.height = "auto";
  svg.style.maxHeight = "440px";

  if (!host.querySelector("#iso-glow-style")) {
    const st = document.createElement("style");
    st.id = "iso-glow-style";
    st.textContent = `
      #iso-svg-host .iso-packets,
      #iso-svg-host .iso-shadow,
      #iso-svg-host .iso-grid,
      #iso-svg-host .iso-link-casing,
      #iso-svg-host .iso-rim-highlight,
      #iso-svg-host .iso-screen-glare { pointer-events: none; }
      #iso-svg-host .iso-entity-body { pointer-events: bounding-box; outline: none; }
      #iso-svg-host [data-entity-id]:focus,
      #iso-svg-host [data-link-id]:focus { outline: none; }
      #iso-svg-host .iso-entity-body,
      #iso-svg-host .iso-link { cursor: pointer; transition: opacity 160ms ease; }
      #iso-svg-host .iso-entity-body:hover { filter: drop-shadow(0 0 6px rgba(0, 107, 166, 0.50)); }
      #iso-svg-host .iso-entity-body.is-selected,
      #iso-svg-host .iso-entity-body:focus-visible {
        filter: drop-shadow(0 0 9px rgba(0, 107, 166, 0.78)) drop-shadow(0 0 2.5px rgba(0, 107, 166, 0.90));
      }
      #iso-svg-host .iso-link:hover { filter: drop-shadow(0 0 4px rgba(0, 107, 166, 0.55)); }
      #iso-svg-host .iso-link.is-selected,
      #iso-svg-host .iso-link:focus-visible {
        filter: drop-shadow(0 0 5px rgba(0, 107, 166, 0.88));
        stroke: #006BA6;
        stroke-width: 2.9;
      }
      @media (prefers-color-scheme: dark) {
        #iso-svg-host .iso-entity-body:hover { filter: drop-shadow(0 0 7px rgba(245, 185, 66, 0.58)); }
        #iso-svg-host .iso-entity-body.is-selected,
        #iso-svg-host .iso-entity-body:focus-visible {
          filter: drop-shadow(0 0 10px rgba(245, 185, 66, 0.85)) drop-shadow(0 0 3px rgba(251, 191, 36, 0.95));
        }
        #iso-svg-host .iso-link:hover { filter: drop-shadow(0 0 5px rgba(245, 185, 66, 0.65)); }
        #iso-svg-host .iso-link.is-selected,
        #iso-svg-host .iso-link:focus-visible {
          filter: drop-shadow(0 0 6px rgba(245, 185, 66, 0.92));
          stroke: #F5B942;
          stroke-width: 2.9;
        }
      }
      html[data-theme="dark"] #iso-svg-host .iso-entity-body:hover { filter: drop-shadow(0 0 7px rgba(245, 185, 66, 0.58)); }
      html[data-theme="dark"] #iso-svg-host .iso-entity-body.is-selected,
      html[data-theme="dark"] #iso-svg-host .iso-entity-body:focus-visible {
        filter: drop-shadow(0 0 10px rgba(245, 185, 66, 0.85)) drop-shadow(0 0 3px rgba(251, 191, 36, 0.95));
      }
      html[data-theme="dark"] #iso-svg-host .iso-link:hover { filter: drop-shadow(0 0 5px rgba(245, 185, 66, 0.65)); }
      html[data-theme="dark"] #iso-svg-host .iso-link.is-selected,
      html[data-theme="dark"] #iso-svg-host .iso-link:focus-visible {
        filter: drop-shadow(0 0 6px rgba(245, 185, 66, 0.92));
        stroke: #F5B942;
        stroke-width: 2.9;
      }
    `;
    host.prepend(st);
  }

  const entityById = new Map((scene.entities ?? []).map((e) => [e.id, e]));
  const linkById = new Map((scene.links ?? []).map((l) => [l.id, l]));

  const kicker = document.getElementById("iso-ins-kicker");
  const title = document.getElementById("iso-ins-title");
  const body = document.getElementById("iso-ins-body");

  const clearSel = () => svg.querySelectorAll(".is-selected").forEach((n) => n.classList.remove("is-selected"));
  svg.onclick = (ev) => {
    const el = (ev.target as Element | null)?.closest("[data-entity-id],[data-link-id]");
    if (!el || !kicker || !title || !body) {
      clearSel();
      return;
    }
    const eid = el.getAttribute("data-entity-id");
    const lid = el.getAttribute("data-link-id");
    if (eid && entityById.has(eid)) {
      clearSel();
      svg.querySelectorAll(`.iso-entity-body[data-entity-id="${CSS.escape(eid)}"]`).forEach((n) => n.classList.add("is-selected"));
      const e = entityById.get(eid)!;
      kicker.textContent = `${tr.component} · ${e.kind}${e.replicas && e.replicas > 1 ? ` (x${e.replicas})` : ""}`;
      title.textContent = e.label;
      body.textContent = e.detail || tr.noNotes;
    } else if (lid && linkById.has(lid)) {
      clearSel();
      svg.querySelectorAll(`.iso-link[data-link-id="${CSS.escape(lid)}"]`).forEach((n) => n.classList.add("is-selected"));
      const l = linkById.get(lid)!;
      const from = entityById.get(l.from)?.label || l.from;
      const to = entityById.get(l.to)?.label || l.to;
      kicker.textContent = `${tr.link} · ${l.style || "sync"}${l.protocol ? ` · ${l.protocol}` : ""}`;
      title.textContent = `${from} -> ${to}`;
      body.textContent = l.detail || `${tr.connects} ${from} ${tr.to} ${to}.`;
    }
  };

  if (state.isoActiveFlow !== "all") {
    const active = (scene.flows ?? []).find((f) => f.id === state.isoActiveFlow);
    const keepLinks = new Set(active?.route ?? []);
    const keepEntities = new Set<string>();
    keepLinks.forEach((lid) => {
      const l = linkById.get(lid);
      if (l) {
        keepEntities.add(l.from);
        keepEntities.add(l.to);
      }
    });
    svg.querySelectorAll<SVGElement>("[data-entity-id]").forEach((n) => {
      n.style.opacity = keepEntities.has(n.getAttribute("data-entity-id") || "") ? "1" : "0.22";
    });
    svg.querySelectorAll<SVGElement>("[data-link-id]").forEach((n) => {
      n.style.opacity = keepLinks.has(n.getAttribute("data-link-id") || "") ? "1" : "0.22";
    });
  }

  const flows = scene.flows ?? [];
  if (!packetLayer || flows.length === 0) return;
  const ns = "http://www.w3.org/2000/svg";
  const toneColors: Record<string, string> = {
    primary: "#0072B2",
    secondary: "#D55E00",
    ok: "#007A5A",
    warn: "#9A5B00",
    danger: "#B91C1C",
  };
  type Packet = {
    flowId: string;
    halo: SVGCircleElement;
    el: SVGCircleElement;
    segs: SVGPathElement[];
    bounce: boolean;
    phase: number;
    speed: number;
  };
  const packets: Packet[] = [];
  packetLayer.innerHTML = "";
  flows.forEach((f) => {
    const segs = (f.route ?? [])
      .map(
        (lid) =>
          svg.querySelector<SVGPathElement>(`[id="link-${CSS.escape(lid)}"]`) ||
          svg.querySelector<SVGPathElement>(`path.iso-link[data-link-id="${CSS.escape(lid)}"]`)
      )
      .filter((x): x is SVGPathElement => Boolean(x));
    if (segs.length === 0) return;
    const count = Math.max(1, Math.round((f.rate ?? 0.5) * 4));
    for (let i = 0; i < count; i++) {
      const col = toneColors[f.tone || "primary"] || "#006BA6";
      const halo = document.createElementNS(ns, "circle");
      halo.setAttribute("r", "8.2");
      halo.setAttribute("fill", col);
      halo.setAttribute("fill-opacity", "0.24");
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("r", "4.3");
      dot.setAttribute("fill", col);
      dot.setAttribute("stroke", "#FFFFFF");
      dot.setAttribute("stroke-width", "1.5");
      packetLayer.appendChild(halo);
      packetLayer.appendChild(dot);
      packets.push({
        flowId: f.id,
        halo,
        el: dot,
        segs,
        bounce: Boolean(f.bounce),
        phase: i / count,
        speed: 0.22 + (f.rate ?? 0.5) * 0.14,
      });
    }
  });

  let lastTs = 0;
  const tick = (ts: number) => {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    for (const p of packets) {
      const visible = state.isoActiveFlow === "all" || state.isoActiveFlow === p.flowId;
      p.el.style.display = visible ? "" : "none";
      p.halo.style.display = visible ? "" : "none";
      if (!visible) continue;
      if (state.isoPlaying) {
        p.phase = (p.phase + dt * p.speed) % 1;
      }
      let t = p.phase;
      let reverse = false;
      if (p.bounce) {
        if (t >= 0.5) {
          reverse = true;
          t = (1 - t) * 2;
        } else {
          t = t * 2;
        }
      }
      const total = p.segs.length;
      const scaled = Math.min(total - 1e-6, Math.max(0, t * total));
      const idx = Math.floor(scaled);
      const localT = scaled - idx;
      const seg = p.segs[idx];
      const len = seg.getTotalLength();
      const pt = seg.getPointAtLength(len * localT);
      p.el.setAttribute("cx", pt.x.toFixed(1));
      p.el.setAttribute("cy", pt.y.toFixed(1));
      p.el.setAttribute("opacity", reverse ? "0.78" : "1");
      p.halo.setAttribute("cx", pt.x.toFixed(1));
      p.halo.setAttribute("cy", pt.y.toFixed(1));
      p.halo.setAttribute("opacity", reverse ? "0.55" : "0.95");
    }
    state.isoRafId = window.requestAnimationFrame(tick);
  };
  state.isoRafId = window.requestAnimationFrame(tick);
}

function renderCvdOnly() {
  const strips = document.querySelectorAll<HTMLDivElement>(".cvd-strip");
  const keys: Array<keyof typeof CVD_MATRICES> = [
    "normal",
    "protan",
    "deutan",
    "tritan",
  ];
  const colors = state.colors ?? [];
  strips.forEach((strip, rowIdx) => {
    const key = keys[rowIdx];
    strip.innerHTML = colors
      .map((c) => {
        const sim = simulateHex(c, key);
        return `<span class="cvd-chip" style="background:${sim}" title="${esc(
          c
        )} -> ${sim}"></span>`;
      })
      .join("");
  });
}

// Register handlers BEFORE connect() so no notification is missed.
app.ontoolinput = ({ arguments: args }) => {
  if (!args) return;
  if (typeof args.mode === "string") {
    state.mode = args.mode === "dark" ? "dark" : "light";
  }
  if (typeof args.profile === "string" && args.profile.trim()) {
    state.activeProfile = args.profile.trim();
  }
  render();
};

app.ontoolresult = (result) => {
  const sc = (result as { structuredContent?: LabPayload }).structuredContent;
  applyPayload(sc);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

(async () => {
  render();
  await app.connect();
  const caps = app.getHostCapabilities();
  state.caps = {
    message: Boolean(caps?.message),
    updateModelContext: Boolean(caps?.updateModelContext),
    serverTools: Boolean(caps?.serverTools),
  };
  const ctx = app.getHostContext();
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    state.chartTheme = ctx.theme === "dark" ? "dark" : "light";
  }
  if (ctx?.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  render();
})();
