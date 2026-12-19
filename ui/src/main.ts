import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

type TabId = "palette" | "chart" | "excalidraw" | "d2" | "tokens";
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

const app = new App({ name: "vizctl-antigravity", version: "0.2.0" }, {});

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
