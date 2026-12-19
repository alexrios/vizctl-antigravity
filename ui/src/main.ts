import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

type CheckRow = {
  status: "PASS" | "WARN" | "FAIL";
  label: string;
  detail: string;
};

type PaletteResult = {
  kind: "palette" | "combined";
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

type TokenProfile = {
  profile?: string;
  semantic_light?: Record<string, string>;
  state?: Record<string, unknown>;
  chart_surfaces?: Record<string, { light?: string; dark?: string }>;
  chart_palettes?: Record<string, unknown>;
  table_dark?: Record<string, string>;
};

type LabPayload = {
  activeTab?: "palette" | "chart" | "tokens";
  palette?: PaletteResult;
  chart?: ChartResult;
  tokens?: TokenProfile;
  vizctlVersion?: string;
};

const PRESETS: Record<string, { label: string; mode: "light" | "dark"; surface: string; colors: string[] }> = {
  flipcarsLight: {
    label: "FlipCars Light",
    mode: "light",
    surface: "#FFFFFF",
    colors: ["#00826B", "#B34323", "#194BE5", "#B87C00", "#0284C7", "#9D174D"],
  },
  flipcarsDark: {
    label: "FlipCars Dark",
    mode: "dark",
    surface: "#0C1516",
    colors: ["#109B80", "#D45A37", "#4F7DF7", "#BA8100", "#0B9AD8", "#BE3B73"],
  },
  defaultVizctl: {
    label: "Default vizctl",
    mode: "light",
    surface: "#FFFFFF",
    colors: ["#0072B2", "#D55E00", "#009E73", "#C026D3", "#A16207", "#0284C7"],
  },
};

const state = {
  tab: "palette" as "palette" | "chart" | "tokens",
  colors: [...PRESETS.flipcarsLight.colors],
  mode: "light" as "light" | "dark",
  pairs: "adjacent" as "adjacent" | "all",
  ordinal: false,
  surface: "#FFFFFF",
  paletteResult: null as PaletteResult | null,
  chart: null as ChartResult | null,
  chartTheme: "light" as "light" | "dark",
  chartZoom: "fit" as "fit" | "100" | "125" | "150",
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
  const t = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(t)) return `#${t.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(t)) {
    return `#${t[0]}${t[0]}${t[1]}${t[1]}${t[2]}${t[2]}`.toUpperCase();
  }
  return null;
}
function svgDataUri(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}
function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const app = new App({ name: "vizctl-antigravity", version: "0.1.0" }, {});

function applyPayload(data: LabPayload | undefined) {
  if (!data) return;
  if (data.vizctlVersion) state.vizctlVersion = data.vizctlVersion;
  if (data.tokens) state.tokens = data.tokens;
  if (data.palette) {
    state.paletteResult = data.palette;
    state.colors = [...data.palette.colors];
    state.mode = data.palette.mode;
    state.pairs = data.palette.pairs;
    state.ordinal = data.palette.ordinal;
    state.surface = data.palette.surface || (data.palette.mode === "dark" ? "#0C1516" : "#FFFFFF");
  }
  if (data.chart) {
    state.chart = data.chart;
  }
  if (data.activeTab) {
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

async function revalidatePalette() {
  if (!state.caps.serverTools) {
    setStatus("Servidor sem suporte a callServerTool nesta superfície.");
    return;
  }
  const cleanColors = state.colors.map(normalizeHex).filter((c): c is string => Boolean(c));
  if (cleanColors.length < 2) {
    setStatus("Informe pelo menos 2 cores hex válidas.");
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
      setStatus("Paleta revalidada pelo vizctl.");
    } else if (sc) {
      applyPayload(sc);
    }
  } catch (err) {
    setStatus(`Erro ao revalidar: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

async function rerenderChart() {
  if (!state.caps.serverTools) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "render_chart_app",
      arguments: {
        spec: state.chart?.specJson || "",
      },
    });
    const sc = (res as { structuredContent?: LabPayload }).structuredContent;
    if (sc?.chart) {
      state.chart = sc.chart;
      setStatus("Gráfico renderizado pelo vizctl.");
    }
  } catch (err) {
    setStatus(`Erro ao renderizar: ${String(err)}`);
  } finally {
    state.busy = false;
    render();
  }
}

function renderPaletteTab(): string {
  const res = state.paletteResult;
  const rows = res?.checks ?? [];
  const badgeClass = res
    ? res.ok
      ? "pill-pass"
      : "pill-fail"
    : "pill-info";
  const badgeText = res ? (res.ok ? "OK" : "FALHA") : "—";
  const surfaceBg = normalizeHex(state.surface) ?? (state.mode === "dark" ? "#0C1516" : "#FFFFFF");

  const swatchesHtml = state.colors
    .map(
      (c, i) => `
      <div class="swatch-editor">
        <input type="color" class="color-picker" data-idx="${i}" value="${esc(normalizeHex(c) ?? "#00826B")}" aria-label="Cor ${i + 1}" />
        <input type="text" class="hex-input" data-idx="${i}" value="${esc(c)}" maxlength="7" aria-label="Hex cor ${i + 1}" />
        <button class="icon-btn" data-remove="${i}" title="Remover cor" ${state.colors.length <= 2 ? "disabled" : ""}>×</button>
      </div>`
    )
    .join("");

  const cvdKinds: Array<{ key: keyof typeof CVD_MATRICES; label: string }> = [
    { key: "normal", label: "Visão normal" },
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
          ${state.colors
            .map((c) => {
              const sim = simulateHex(c, k.key);
              return `<span class="cvd-chip" style="background:${sim}" title="${c} -> ${sim}"></span>`;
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
            <span class="pill ${r.status === "PASS" ? "pill-pass" : r.status === "WARN" ? "pill-warn" : "pill-fail"}">${r.status}</span>
            <span class="check-label">${esc(r.label)}</span>
            <span class="check-detail">${esc(r.detail)}</span>
          </div>`
        )
        .join("")
    : `<div class="muted small">Clique em "Revalidar" para rodar o <code>vizctl validate-palette</code>.</div>`;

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
          <span>Modo</span>
          <select id="sel-mode">
            <option value="light" ${state.mode === "light" ? "selected" : ""}>light</option>
            <option value="dark" ${state.mode === "dark" ? "selected" : ""}>dark</option>
          </select>
        </label>
        <label class="field">
          <span>Pares</span>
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
          <span>Superfície</span>
          <input type="text" id="inp-surface" class="hex-input hex-sm" value="${esc(state.surface)}" maxlength="7" />
        </label>
        <button class="btn btn-sm" id="btn-add-color">+ Cor</button>
        <button class="btn btn-primary btn-sm" id="btn-revalidate" ${state.busy ? "disabled" : ""}>
          ${state.busy ? "Validando..." : "Revalidar"}
        </button>
      </div>

      <div class="swatches-grid">${swatchesHtml}</div>

      <div class="subcard">
        <div class="subcard-title">Simulação de daltonismo (Viénot) sobre ${esc(surfaceBg)}</div>
        ${cvdHtml}
      </div>

      <div class="subcard">
        <div class="subcard-title">Resultado do <code>vizctl validate-palette</code></div>
        <div class="checks-list">${checksHtml}</div>
      </div>

      <div class="actions-row">
        ${
          state.caps.updateModelContext
            ? `<button class="btn btn-sm" id="btn-attach-ctx">Anexar paleta ao contexto</button>`
            : ""
        }
        ${
          state.caps.message
            ? `<button class="btn btn-sm" id="btn-send-msg">Enviar resumo no chat</button>`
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
          <p class="muted">Nenhum gráfico carregado ainda.</p>
          <button class="btn btn-primary btn-sm" id="btn-rerender-chart" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Renderizando..." : "Renderizar demo FlipCars"}
          </button>
        </div>
      </section>
    `;
  }
  const svg = state.chartTheme === "dark" ? ch.darkSvg : ch.lightSvg;
  const imgStyle =
    state.chartZoom === "fit"
      ? "max-width:100%; height:auto;"
      : `width:${state.chartZoom}%; max-width:none; height:auto;`;
  const lintItems = ch.lintItems ?? [];
  const lintPill = ch.lintOk
    ? `<span class="pill pill-pass">LINT OK</span>`
    : `<span class="pill pill-warn">${lintItems.length} aviso(s)</span>`;

  const lintHtml = lintItems.length
    ? lintItems
        .map(
          (item) => `
          <div class="check-row">
            <span class="pill ${item.level === "FAIL" ? "pill-fail" : "pill-warn"}">${esc(item.code || item.level)}</span>
            <span class="check-detail">${esc(item.message)}</span>
          </div>`
        )
        .join("")
    : `<div class="muted small">Sem erros ou avisos de lint (<code>vizctl lint-chart</code>).</div>`;

  return `
    <section class="panel">
      <div class="toolbar">
        <div class="btn-group">
          <button class="btn btn-sm ${state.chartTheme === "light" ? "btn-active" : ""}" data-chart-theme="light">Claro</button>
          <button class="btn btn-sm ${state.chartTheme === "dark" ? "btn-active" : ""}" data-chart-theme="dark">Escuro</button>
        </div>
        <div class="btn-group">
          ${(["fit", "100", "125", "150"] as const)
            .map(
              (z) =>
                `<button class="btn btn-sm ${state.chartZoom === z ? "btn-active" : ""}" data-zoom="${z}">${z === "fit" ? "Fit" : `${z}%`}</button>`
            )
            .join("")}
        </div>
        <div class="toolbar-right">
          ${lintPill}
          <button class="btn btn-sm" id="btn-rerender-chart" ${state.busy ? "disabled" : ""}>Re-render</button>
        </div>
      </div>

      ${
        ch.renderError
          ? `<div class="subcard"><span class="pill pill-fail">ERRO</span> ${esc(ch.renderError)}</div>`
          : `<div class="chart-stage" style="background:${state.chartTheme === "dark" ? "#0C1516" : "#FFFFFF"}">
              <img src="${svgDataUri(svg)}" alt="${esc(ch.title)}" style="${imgStyle}" />
            </div>`
      }

      <div class="subcard">
        <div class="subcard-title">Diagnóstico <code>vizctl lint-chart</code></div>
        <div class="checks-list">${lintHtml}</div>
      </div>
    </section>
  `;
}

function renderTokensTab(): string {
  const t = state.tokens;
  if (!t) {
    return `<section class="panel"><p class="muted">Tokens ainda não carregados.</p></section>`;
  }
  const sem = t.semantic_light ?? {};
  const surfaces = t.chart_surfaces ?? {};
  const pal = (t.chart_palettes ?? {}) as Record<string, unknown>;

  const swatchRow = (label: string, colors: string[]) => `
    <div class="token-row">
      <span class="token-label">${esc(label)}</span>
      <div class="token-swatches">
        ${colors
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

  return `
    <section class="panel">
      <div class="toolbar">
        <strong>Perfil ativo: <code>${esc(t.profile ?? "default")}</code></strong>
        <span class="muted small">${esc(state.vizctlVersion)}</span>
      </div>
      <div class="subcard">
        <div class="subcard-title">Semânticos (light)</div>
        ${Object.entries(sem)
          .map(([k, v]) => swatchRow(k, [v]))
          .join("")}
      </div>
      <div class="subcard">
        <div class="subcard-title">Superfícies de gráfico (light / dark)</div>
        ${Object.entries(surfaces)
          .map(([k, v]) => swatchRow(k, [v.light ?? "", v.dark ?? ""].filter(Boolean)))
          .join("")}
      </div>
      <div class="subcard">
        <div class="subcard-title">Paletas</div>
        ${cat.length ? swatchRow("categorical", cat) : ""}
        ${seq.length ? swatchRow("sequential", seq) : ""}
        ${ord.light?.length ? swatchRow("ordinal.light", ord.light) : ""}
        ${ord.dark?.length ? swatchRow("ordinal.dark", ord.dark) : ""}
        ${div.light?.length ? swatchRow("diverging.light", div.light) : ""}
        ${div.dark?.length ? swatchRow("diverging.dark", div.dark) : ""}
      </div>
    </section>
  `;
}

function render() {
  const root = document.getElementById("root");
  if (!root) return;
  const profileName = state.tokens?.profile ?? "default";
  root.innerHTML = `
    <div class="shell">
      <header class="hdr">
        <div class="hdr-left">
          <span class="brand-dot"></span>
          <strong>vizctl</strong>
          <span class="muted small">perfil: <code>${esc(profileName)}</code></span>
        </div>
        <nav class="tabs" role="tablist">
          <button class="tab ${state.tab === "palette" ? "tab-active" : ""}" data-tab="palette">Paleta</button>
          <button class="tab ${state.tab === "chart" ? "tab-active" : ""}" data-tab="chart">Gráfico</button>
          <button class="tab ${state.tab === "tokens" ? "tab-active" : ""}" data-tab="tokens">Tokens</button>
        </nav>
      </header>
      <main>
        ${state.tab === "palette" ? renderPaletteTab() : state.tab === "chart" ? renderChartTab() : renderTokensTab()}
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
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
    btn.onclick = () => {
      state.tab = btn.dataset.tab as "palette" | "chart" | "tokens";
      render();
      if (state.tab === "chart" && !state.chart && state.caps.serverTools) {
        void rerenderChart();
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
      const txt = document.querySelector<HTMLInputElement>(`.hex-input[data-idx="${idx}"]`);
      if (txt) txt.value = state.colors[idx];
      document.querySelectorAll<HTMLSpanElement>(".cvd-row").forEach(() => {});
      // Fast live update of CVD strip without losing input focus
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
      if (state.colors.length <= 2) return;
      state.colors.splice(idx, 1);
      void revalidatePalette();
    };
  });

  const selMode = document.getElementById("sel-mode") as HTMLSelectElement | null;
  if (selMode) {
    selMode.onchange = () => {
      state.mode = selMode.value as "light" | "dark";
      state.surface = state.mode === "dark" ? "#0C1516" : "#FFFFFF";
      void revalidatePalette();
    };
  }
  const selPairs = document.getElementById("sel-pairs") as HTMLSelectElement | null;
  if (selPairs) {
    selPairs.onchange = () => {
      state.pairs = selPairs.value as "adjacent" | "all";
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
      const summary = `Paleta vizctl (${state.mode}, ${state.ordinal ? "ordinal" : state.pairs}, superfície ${state.surface}): ${state.colors.join(", ")} — ${state.paletteResult?.ok ? "OK" : "FALHA"}`;
      await app.updateModelContext({
        content: [
          {
            type: "text",
            text: summary,
            _meta: { "com.google.antigravity/ui": { label: `Paleta (${state.colors.length} cores)` } },
          },
        ],
      });
      setStatus("Paleta anexada à próxima mensagem.");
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
            text: `Testei esta paleta no vizctl (${state.mode}, ${state.ordinal ? "ordinal" : state.pairs}, superfície ${state.surface}): ${state.colors.join(", ")} — status: ${status}. O que você acha?`,
          },
        ],
      });
      setStatus("Mensagem enviada no chat.");
    };
  }

  document.querySelectorAll<HTMLButtonElement>("[data-chart-theme]").forEach((btn) => {
    btn.onclick = () => {
      state.chartTheme = btn.dataset.chartTheme as "light" | "dark";
      render();
    };
  });
  document.querySelectorAll<HTMLButtonElement>("[data-zoom]").forEach((btn) => {
    btn.onclick = () => {
      state.chartZoom = btn.dataset.zoom as "fit" | "100" | "125" | "150";
      render();
    };
  });
  const btnRerender = document.getElementById("btn-rerender-chart");
  if (btnRerender) {
    btnRerender.onclick = () => {
      void rerenderChart();
    };
  }
}

function renderCvdOnly() {
  const strips = document.querySelectorAll<HTMLDivElement>(".cvd-strip");
  const keys: Array<keyof typeof CVD_MATRICES> = ["normal", "protan", "deutan", "tritan"];
  strips.forEach((strip, rowIdx) => {
    const key = keys[rowIdx];
    strip.innerHTML = state.colors
      .map((c) => {
        const sim = simulateHex(c, key);
        return `<span class="cvd-chip" style="background:${sim}" title="${c} -> ${sim}"></span>`;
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
