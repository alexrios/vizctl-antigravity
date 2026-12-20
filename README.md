# vizctl-antigravity

`vizctl-antigravity` is an interactive Model Context Protocol (MCP) App plugin for Antigravity built on [`alexrios/vizctl`](https://github.com/alexrios/vizctl). The plugin renders live previews for color palettes, Vega-Lite charts, Excalidraw diagrams, D2 diagrams, 2.5D isometric interactive diagrams (`Iso 2.5D`), and design tokens. It delegates all rendering, linting, and MCP stdio communication to `vizctl mcp --app-html`.

## Scope and boundary

- **`alexrios/vizctl`:** pure-Go command-line tool and native MCP stdio server. It owns rendering, linting, leak checks, CLI flags, exit codes, `.iso.json` schema, and the `vizctl mcp` runtime.
- **`vizctl-antigravity`:** a TypeScript and HTML UI bundle served at `ui://vizctl/app.html` under the MCP Apps extension SEP-1865 (interactive iframe UI protocol for MCP hosts), plus Antigravity plugin manifests. No Go code or compiled binaries live in this repository.

## Prerequisites

- **`vizctl >= 0.9.0` on `PATH`:** install `vizctl` from [`alexrios/vizctl`](https://github.com/alexrios/vizctl) (version `0.9.0` adds `preview_iso` and `render_iso_app`, required by the `Iso 2.5D` tab; `0.8.0` provides only the base MCP server). Verify the binary path, symlink status, and MCP subcommand before installing the plugin:

  ```sh
  ls -la "$(which vizctl)" && vizctl version && vizctl mcp --help
  ```

  If `~/.local/bin/vizctl` is a stale regular file copy (for example `0.8.0`) instead of a symlink to `~/dev/vizctl/bin/vizctl`, run `mise run install` in `~/dev/vizctl` (see [`alexrios/vizctl` install instructions](https://github.com/alexrios/vizctl#install)).

- **GUI `PATH` availability:** `mcp_config.json` launches `"command": "vizctl"` by bare name. Desktop-launched Antigravity sessions may not load shell profile paths such as `~/.local/bin` or `~/go/bin`. Ensure `vizctl` is on the desktop session `PATH`, or see [Troubleshooting and uninstall](#troubleshooting-and-uninstall).
- **Development only:** you need Bun and `mise` only when editing `ui/` and rebuilding `dist/app.html`.

## Installation

This repository tracks a prebuilt `dist/app.html` bundle, so end-user installation needs no Bun, Node, Go, or `mise` toolchain.

1. Copy the plugin manifests, assets, documentation, and prebuilt bundle into the Antigravity plugins directory from the repository root:

   ```sh
   dest="$HOME/.gemini/config/plugins/vizctl-antigravity"
   mkdir -p "$dest/dist"
   rm -rf "$dest/bin" "$dest/assets"
   cp plugin.json mcp_config.json README.md "$dest/"
   cp -r assets "$dest/"
   cp dist/app.html "$dest/dist/app.html"
   ```

2. Enable `vizctl-antigravity` in Antigravity and refresh MCP servers so Antigravity loads the new manifest and `dist/app.html`.
3. Verify the installation in Antigravity by running the `open_vizctl` tool or any `preview_*` tool.

## Agent setup

Paste this prompt into your coding agent for first-time setup:

```text
Set up `vizctl-antigravity` (`v0.4.1`, https://github.com/alexrios/vizctl-antigravity) as an Antigravity MCP App plugin on this workstation.

1. Check Prerequisites: verify `vizctl` is on `PATH` at version `>= 0.9.0` (`ls -la "$(which vizctl)" && vizctl version && vizctl mcp --help`). If missing, stale (e.g. a non-symlink `0.8.0` copy), or older than `0.9.0`, stop and ask me to install or upgrade `vizctl` from https://github.com/alexrios/vizctl first.
2. Clone the repository at tag `v0.4.1` (detached HEAD is expected; upgrade later with `git fetch --tags && git checkout <new-tag>`):
   `git clone --branch v0.4.1 https://github.com/alexrios/vizctl-antigravity.git ~/dev/vizctl-antigravity`
3. Follow the `## Installation` copy step from `~/dev/vizctl-antigravity` to install `plugin.json`, `mcp_config.json`, `README.md`, `assets/`, and `dist/app.html` into `~/.gemini/config/plugins/vizctl-antigravity/`.
4. Verify the MCP server starts cleanly with `vizctl mcp --app-html ~/.gemini/config/plugins/vizctl-antigravity/dist/app.html` (confirm it starts without error and exits cleanly when stdin closes or after `initialize`), verify all copied files exist, and remind me to enable `vizctl-antigravity` and refresh MCP servers in Antigravity if it does not appear automatically.
```

## Preview

The UI provides **six tabs**: `Palette`, `Chart`, `Excalidraw`, `D2`, `Iso 2.5D`, and `Tokens`. The `Tokens` tab displays the active profile name, `vizctl` version, semantic light tokens, light and dark chart surfaces, and categorical, sequential, ordinal, and diverging palettes. For CLI lint rule definitions and `.iso.json` schema details, see [`alexrios/vizctl` Commands](https://github.com/alexrios/vizctl#commands).

### Palette and color vision deficiency simulation

![Palette tab showing color swatches, Viénot color vision deficiency simulation strips, host context actions, and passing validate-palette checks](images/ui-palette.png)

Interactive swatches preview client-side Viénot color vision deficiency (CVD) strips (for instant browser feedback) alongside authoritative server-side `vizctl validate-palette` checks using the Machado 2009 model. Small visual differences between preview swatches and CLI validation scores are expected because the two models differ slightly. When the host supports it, the `Palette` tab also exposes `Attach to context` and `Send to chat` actions and syncs host theme variables.

### Chart in dark mode

![Chart tab in dark mode showing Light and Dark toggle, zoom controls, LINT OK badge, and a dark Vega-Lite bar chart](images/ui-chart-dark.png)

The `Chart` tab renders Vega-Lite charts in light or dark mode with zoom controls, a `LINT OK` status badge, and live `vizctl lint-chart` diagnostics. Note that `vizctl` applies the `pt-BR` number/date locale (see [`alexrios/vizctl` Limitations & Non-Goals](https://github.com/alexrios/vizctl#limitations--non-goals)).

### Excalidraw with strict linting

![Excalidraw tab showing the strict toggle, LINT OK badge, and a hand-drawn architecture diagram](images/ui-excalidraw.png)

The `Excalidraw` tab renders live SVG previews from Excalidraw JSON v2 scenes with a `--strict` toggle and `vizctl lint-excalidraw` diagnostics (rule definitions in [`alexrios/vizctl`](https://github.com/alexrios/vizctl#commands)).

### D2 with layout switching

![D2 tab showing the tala layout selector, sketch toggle, LINT OK badge, and a C4 architecture outbox diagram](images/ui-d2.png)

The `D2` tab switches between D2's graph layout engines (`tala`, `elk`, `dagre`), toggles `--sketch`, and shows `vizctl lint-d2` diagnostics for C4 (Context, Container, Component, Code) and architecture diagrams (rule definitions in [`alexrios/vizctl`](https://github.com/alexrios/vizctl#commands)).

### Iso 2.5D

The `Iso 2.5D` tab renders interactive 2.5D isometric architecture diagrams produced by `vizctl render-iso` / `preview_iso`:

- Multi-step evolution stepper (`Prev`, numbered step pills, `Next`), change chips (`+`/`~`/`-`/`×`), and per-step metrics.
- Flow filter chips, live animated packet overlay (`getPointAtLength()`), and `Play` / `Pause` toggle.
- On-click component and link inspector, `lang: "en" | "pt-BR"` player chrome, golden dark-mode hover/selection highlight (`#F5B942`), and `I1..I4` lint diagnostics.
- Uses a fixed light `#ffffff` `.diagram-stage` container inside the plugin UI.

<!-- Optional screenshot/GIF of the Iso 2.5D tab can be captured under images/ and linked here later. -->

## Named profiles

The UI header includes a live profile selector backed by `vizctl` named profiles. See [`alexrios/vizctl` Custom Org Profiles](https://github.com/alexrios/vizctl#custom-org-profiles) for the token schema, directory layout, and resolution order.

- Switching profiles in the header dropdown reloads design tokens, resets palette swatches to the selected profile's defaults, and re-renders the built-in sample chart under that profile.
- Custom ad-hoc chart specs and unsaved palette edits do not carry over across a profile switch.
- **Exception for `Iso 2.5D`:** `internal/iso` uses a closed semantic palette and ignores named profiles (`tokens.json` / `theme*.json` / `VIZCTL_PROFILE`), even though `preview_iso` accepts a `profile` argument.

## Tools

Antigravity starts `vizctl mcp --app-html ${PLUGIN_ROOT}/dist/app.html` and resolves `${PLUGIN_ROOT}` and `ui://vizctl/app.html` automatically. `model + app` tools can be called by both the agent/model and the UI; `app-only` tools are internal callbacks invoked solely by the UI. Tools on the `inline` surface render inside the chat turn, while `aux_pane` and `global` open side-pane and sidebar entrypoints.

| Tool | Visibility | Surface | Purpose |
| --- | --- | --- | --- |
| `preview_palette` | model + app | inline | Interactive palette editor, client-side Viénot CVD preview, Machado 2009 `vizctl validate-palette` checks, and host context actions |
| `preview_chart` | model + app | inline | Light and dark Vega-Lite SVG preview with zoom controls and `vizctl lint-chart` diagnostics |
| `preview_excalidraw` | model + app | inline | Excalidraw JSON v2 SVG preview with `--strict` toggle, zoom controls, and `vizctl lint-excalidraw` diagnostics |
| `preview_d2` | model + app | inline | D2 diagram SVG preview with `tala`, `elk`, and `dagre` layout engines, `--sketch` toggle, and `vizctl lint-d2` diagnostics |
| `preview_iso` | model + app | inline | 2.5D isometric interactive diagram preview with multi-step stepper, flow animation, component inspector, and `vizctl lint-iso` diagnostics |
| `open_vizctl` | model + app | `aux_pane` / `global` | Antigravity side-pane and sidebar entrypoints for all six tabs, including `Iso 2.5D` and `Tokens` |

The UI also uses **six** internal `app-only` callback tools served by `vizctl mcp`: `validate_palette_app`, `render_chart_app`, `render_excalidraw_app`, `render_d2_app`, `render_iso_app`, and `select_profile_app` (12 tools total with `--app-html`). Their schemas and behavior live in [`alexrios/vizctl`](https://github.com/alexrios/vizctl).

## Limitations and security

- **Offline UI and SVG isolation asymmetry:** `ui://vizctl/app.html` runs inside the host's sandboxed iframe with zero external network requests.
  - `Chart`, `Excalidraw`, and `D2` display rendered SVGs as `data:image/svg+xml;base64` images inside `<img>` elements to prevent inline SVG script execution (requires the host Content Security Policy to allow `data:` in `img-src`).
  - `Iso 2.5D` parses inline `<svg>` via `DOMParser` (`image/svg+xml`) and strips non-allow-listed elements (such as `<script>` and `<foreignObject>`), `on*` event handlers, non-fragment `href`/`xlink:href`, and external `style` URLs before importing the SVG DOM into `#iso-svg-host`. This preserves DOM click inspection, `getPointAtLength()` packet animation, and CSS glow filters without raw `innerHTML` SVG injection.
- **MCP `leak-check`:** `preview_chart`, `preview_excalidraw`, `preview_d2`, and `preview_iso` all run `leak-check` in-process and block leaked previews with a render error.
- **Local file path handling in `spec`:** `preview_excalidraw`, `preview_d2`, and `preview_iso` accept local file paths readable by the `vizctl` process (same trust level as the user shell). `renderIso` surfaces `os.ReadFile` errors directly instead of falling back to JSON parsing.
- **Verifying the prebuilt bundle:** `dist/app.html` is a committed minified bundle. To verify that it matches the TypeScript sources, run `(cd ui && bun install --frozen-lockfile) && mise run build-ui && git diff dist/app.html`.
- **Host compatibility:** `aux_pane` and `global` surfaces and `plugin.json` are Antigravity extensions. Other SEP-1865 hosts can load the UI directly with `vizctl mcp --app-html /path/to/dist/app.html` or by setting `VIZCTL_APP_HTML`. Plain MCP hosts without UI support still receive text and structured content from `vizctl mcp`.
- **Version coupling:** `vizctl < 0.8.0` lacks `vizctl mcp --app-html` and fails at MCP startup. `vizctl 0.8.0` lacks `preview_iso` and `render_iso_app`, so the `Iso 2.5D` tab fails with `unknown tool: render_iso_app`. Use `vizctl >= 0.9.0`.
- **Shared CLI limitations:** see [`alexrios/vizctl` Limitations & Non-Goals](https://github.com/alexrios/vizctl#limitations--non-goals) for font fallback, `pt-BR` chart locale, `render-iso` closed palettes/locales, and `postMessage` resize caveats.

## Troubleshooting and uninstall

Run a quick binary and symlink check if the MCP server or `Iso 2.5D` tab fails:

```sh
which -a vizctl && ls -la "$(which vizctl)" && vizctl version && vizctl mcp --help
```

- **Command not found in GUI sessions:** symlink `vizctl` into a directory on your desktop session `PATH`, such as `/usr/local/bin/vizctl`, or replace `"vizctl"` with an absolute path in `~/.gemini/config/plugins/vizctl-antigravity/mcp_config.json`.
- **Stale non-symlink copy or outdated binary:** if `~/.local/bin/vizctl` is a regular copy (such as `0.8.0`) shadowing a newer build in `~/dev/vizctl/bin/vizctl`, run `mise run install` in `~/dev/vizctl` or upgrade `vizctl` to `0.9.0` or newer.
- **Uninstall:** remove the installed plugin directory and refresh Antigravity:

  ```sh
  rm -rf ~/.gemini/config/plugins/vizctl-antigravity
  ```

## Development

To modify `ui/` and rebuild `dist/app.html`, install Bun and `mise`, then run these commands from the repository root:

```sh
(cd ui && bun install)       # install UI dependencies without changing your shell directory
(cd ui && bun run typecheck) # type-check ui/src/
mise run build-ui            # bundle ui/ -> dist/app.html
mise run install             # rebuild dist/app.html and install into ~/.gemini/config/plugins/vizctl-antigravity
```

After `mise run install`, refresh MCP servers in Antigravity to load the updated bundle.

## License

Licensed under [GNU AGPL-3.0](LICENSE).
