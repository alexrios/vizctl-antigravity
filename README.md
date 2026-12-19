# vizctl-antigravity

Interactive **MCP App** plugin for Antigravity built on top of [`alexrios/vizctl`](https://github.com/alexrios/vizctl). This repository ships only the TypeScript/HTML UI bundle (`dist/app.html`) and Antigravity plugin manifests — zero Go code and zero compiled binaries — while delegating the MCP stdio runtime directly to `vizctl mcp --app-html`.

## Preview

| Palette & CVD Simulation | Chart (Dark Mode) |
| --- | --- |
| ![Palette tab showing swatches, Viénot CVD simulation strips, and five passing vizctl validate-palette checks](images/ui-palette.png)<br>*Interactive swatches, Viénot CVD strips, and live `validate-palette` checks.* | ![Chart tab in dark mode showing Light/Dark toggle, zoom pills, LINT OK badge, and dark Vega-Lite bar chart](images/ui-chart-dark.png)<br>*Light/Dark toggle, zoom controls, `LINT OK`, and Vega-Lite dark render.* |
| **Excalidraw (`--strict`)** | **D2 (`tala` / `elk` / `dagre`)** |
| ![Excalidraw tab showing --strict toggle, LINT OK badge, and hand-drawn architecture delta diagram](images/ui-excalidraw.png)<br>*Live SVG preview with `--strict` toggle and `E1`–`E7` diagnostics.* | ![D2 tab showing tala layout selector, --sketch toggle, LINT OK badge, and C4 outbox diagram](images/ui-d2.png)<br>*Layout switcher, `--sketch` toggle, and `D1`–`D9` diagnostics.* |

## Scope and Boundary

- **`alexrios/vizctl` (pure-Go CLI + MCP server):** rendering, linting, `leak-check`, CI workflows, file generation, and the native `vizctl mcp` stdio server.
- **`vizctl-antigravity` (this repository):** pure TypeScript/HTML UI (`ui://vizctl/app.html`, SEP-1865 / `@modelcontextprotocol/ext-apps`) plus cross-platform plugin manifests. No Go toolchain or platform-specific binary lives here.

## Requirements

- `vizctl >= 0.8.0` installed on `PATH` (provides `vizctl mcp --app-html`).
- Bun (only when modifying `ui/`; `dist/app.html` is committed so installing the plugin requires no build tools).

## Named Profiles

The UI header includes a live profile selector backed by `vizctl`'s named profile system:

- `default` is always available.
- Any custom profile stored under `~/.config/vizctl/profiles/` (or `$XDG_CONFIG_HOME/vizctl/profiles/`) is automatically discovered.
- Switching profiles invokes `select_profile_app`, updating active design tokens, palette checks, and chart previews in place.

## Tools

Served by `vizctl mcp --app-html ${PLUGIN_ROOT}/dist/app.html`:

| Tool | Visibility | Surface | Purpose |
| --- | --- | --- | --- |
| `preview_palette` | model + app | inline | Interactive palette editor, Viénot CVD simulation, and live `vizctl validate-palette` checks |
| `preview_chart` | model + app | inline | Light/dark Vega-Lite SVG preview with zoom and `vizctl lint-chart` diagnostics |
| `preview_excalidraw` | model + app | inline | Excalidraw JSON v2 SVG preview with `--strict` toggle, zoom, and `E1`–`E7` lint diagnostics |
| `preview_d2` | model + app | inline | D2 diagram SVG preview with layout (`tala`, `elk`, `dagre`), `--sketch` toggle, and `D1`–`D9` lint diagnostics |
| `open_vizctl` | model + app | `aux_pane` / `global` | Side pane and sidebar entrypoints |
| `validate_palette_app` | app-only | callback | Live palette revalidation from the UI |
| `render_chart_app` | app-only | callback | Live Vega-Lite re-render using the active profile |
| `render_excalidraw_app` | app-only | callback | Live Excalidraw re-render and `--strict` lint callback |
| `render_d2_app` | app-only | callback | Live D2 re-render with layout and `--sketch` options |
| `select_profile_app` | app-only | callback | Live named-profile switching across tokens, palette, and charts |

## Dev and Install

```sh
cd ui && bun install   # once, or whenever editing ui/
mise run install       # bundles ui -> dist/app.html and installs the plugin
```

`mise run install` copies `plugin.json`, `mcp_config.json`, `README.md`, `assets/`, and `dist/app.html` into `~/.gemini/config/plugins/vizctl-antigravity` and removes any legacy `bin/` directory.

`dist/app.html` is committed as a single self-contained, cross-platform asset so installing the plugin needs no Node, Bun, or Go toolchain.
