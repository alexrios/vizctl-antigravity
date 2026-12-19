# vizctl-antigravity

Optional interactive **MCP App** plugin for [Antigravity](https://github.com/alexrios/vizctl) on top of the `vizctl` CLI — keeping `alexrios/vizctl` 100% pure Go with zero JS/TS.

## Scope & Boundary

- **`alexrios/vizctl` (CLI + skills):** primary path for rendering, linting, `leak-check`, CI, and file generation.
- **`vizctl-antigravity` (this repo):** opt-in interactive UI layer (`ui://vizctl-antigravity/app.html`, SEP-1865 / `@modelcontextprotocol/ext-apps`) for visual exploration inside Antigravity.

Requires the `vizctl` binary installed on `PATH` (or `~/.local/bin/vizctl`).

## Tools

| Tool | Visibility | Surface | Purpose |
| --- | --- | --- | --- |
| `preview_palette` | model + app | inline | Interactive palette editor, Viénot CVD simulation, live `vizctl validate-palette` |
| `preview_chart` | model + app | inline | Vega-Lite SVG preview (light/dark toggle, zoom) + `vizctl lint-chart` |
| `open_vizctl` | model + app | `aux_pane` / `global` | Side pane and sidebar entrypoints |
| `validate_palette_app` | app-only | callback | Live revalidation from the UI |
| `render_chart_app` | app-only | callback | Live re-render from the UI |

## Dev & Install

```sh
cd ui && bun install   # once, or whenever editing ui/
mise run install       # bundles ui -> server/app.html, builds Go binary, installs plugin
```

`server/app.html` is committed as a single self-contained generated asset so Go builds need no Node/Bun when the UI hasn't changed.

For fast UI iteration without rebuilding the Go binary, set `VIZCTL_ANTIGRAVITY_APP_HTML` to `server/app.html`.
