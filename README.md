# vizctl-antigravity

`vizctl-antigravity` is an interactive Model Context Protocol (MCP) App plugin for Antigravity built on [`alexrios/vizctl`](https://github.com/alexrios/vizctl). The plugin renders live previews for color palettes, Vega-Lite charts, Excalidraw diagrams, D2 diagrams, and design tokens. It delegates all rendering, linting, and MCP stdio communication to `vizctl mcp --app-html`.

## Scope and boundary

- **`alexrios/vizctl`:** pure-Go command-line tool and native MCP stdio server. It owns rendering, linting, leak checks, file generation, and the `vizctl mcp` runtime.
- **`vizctl-antigravity`:** a TypeScript and HTML UI bundle served at `ui://vizctl/app.html` under the MCP Apps extension SEP-1865, plus Antigravity plugin manifests. No Go code or compiled binaries live in this repository.

## Prerequisites

- **`vizctl >= 0.8.0` on `PATH`:** install `vizctl` from [`alexrios/vizctl`](https://github.com/alexrios/vizctl). Verify the binary and MCP subcommand before installing the plugin:

  ```sh
  vizctl --version
  vizctl mcp --help
  ```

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
Set up `vizctl-antigravity` (`v0.3.0`, https://github.com/alexrios/vizctl-antigravity) as an Antigravity MCP App plugin on this workstation.

1. Verify `vizctl` is on `PATH` at version `>= 0.8.0` by running `vizctl version` and `vizctl mcp --help`. If `vizctl` is missing or older than `0.8.0`, stop and ask me to install or upgrade `vizctl` from https://github.com/alexrios/vizctl first.
2. Clone the repository at tag `v0.3.0` (detached HEAD is expected; upgrade later with `git fetch --tags && git checkout <new-tag>`):
   - `git clone --branch v0.3.0 https://github.com/alexrios/vizctl-antigravity.git ~/dev/vizctl-antigravity`
3. Install the prebuilt plugin into `~/.gemini/config/plugins/vizctl-antigravity/` from `~/dev/vizctl-antigravity` (no Bun, Node, Go, or `mise` toolchain required):
   - `dest="$HOME/.gemini/config/plugins/vizctl-antigravity"`
   - `mkdir -p "$dest/dist" && rm -rf "$dest/bin" "$dest/assets"`
   - `cp plugin.json mcp_config.json README.md "$dest/" && cp -r assets "$dest/" && cp dist/app.html "$dest/dist/app.html"`
4. Verify the MCP server starts cleanly with `vizctl mcp --app-html ~/.gemini/config/plugins/vizctl-antigravity/dist/app.html` (for example, send an MCP `initialize` request over stdio or confirm it starts without error and exit cleanly), check that `plugin.json`, `mcp_config.json`, `assets/`, and `dist/app.html` exist in `~/.gemini/config/plugins/vizctl-antigravity/`, and report the status to me (including a reminder to enable `vizctl-antigravity` and refresh MCP servers in Antigravity if it does not appear automatically).
```

## Preview

The UI provides five tabs: `Palette`, `Chart`, `Excalidraw`, `D2`, and `Tokens`. The `Tokens` tab displays the active profile name, `vizctl` version, semantic light tokens, light and dark chart surfaces, and categorical, sequential, ordinal, and diverging palettes.

### Palette and color vision deficiency simulation

![Palette tab showing color swatches, Viénot color vision deficiency simulation strips, host context actions, and passing validate-palette checks](images/ui-palette.png)

Interactive swatches preview client-side Viénot color vision deficiency (CVD) strips alongside server-side `vizctl validate-palette` checks using the Machado 2009 model. When the host supports it, the `Palette` tab also exposes `Attach to context` and `Send to chat` actions and syncs host theme variables.

### Chart in dark mode

![Chart tab in dark mode showing Light and Dark toggle, zoom controls, LINT OK badge, and a dark Vega-Lite bar chart](images/ui-chart-dark.png)

The `Chart` tab renders Vega-Lite charts in light or dark mode with zoom controls, a `LINT OK` status badge, and live `vizctl lint-chart` diagnostics.

### Excalidraw with strict linting

![Excalidraw tab showing the strict toggle, LINT OK badge, and a hand-drawn architecture diagram](images/ui-excalidraw.png)

The `Excalidraw` tab renders live SVG previews from Excalidraw JSON v2 scenes with a `--strict` toggle and `E1..E7` diagnostics defined in [`alexrios/vizctl`](https://github.com/alexrios/vizctl).

### D2 with layout switching

![D2 tab showing the tala layout selector, sketch toggle, LINT OK badge, and a C4 architecture outbox diagram](images/ui-d2.png)

The `D2` tab switches between the `tala`, `elk`, and `dagre` layout engines, toggles `--sketch`, and shows `D1, D2, D4..D7, D9` diagnostics defined in [`alexrios/vizctl`](https://github.com/alexrios/vizctl).

## Named profiles

The UI header includes a live profile selector backed by `vizctl` named profiles. See [`alexrios/vizctl` custom org profiles](https://github.com/alexrios/vizctl#custom-org-profiles) for the token schema.

- `default` is always available.
- `vizctl` discovers custom profile directories under `~/.config/vizctl/profiles/` or `$XDG_CONFIG_HOME/vizctl/profiles/` when they contain `tokens.json`, `theme.json`, or `theme-dark.json`.
- Set `VIZCTL_PROFILE` to choose the default profile when callers omit the `profile` argument.
- Switching profiles in the header dropdown reloads design tokens and resets palette swatches to the selected profile's defaults. It also re-renders the built-in sample chart under that profile. Custom ad-hoc chart specs and unsaved palette edits don't carry over across a profile switch.

## Tools

Antigravity starts `vizctl mcp --app-html ${PLUGIN_ROOT}/dist/app.html` and resolves `${PLUGIN_ROOT}` and `ui://vizctl/app.html` automatically. The agent or user can invoke model-visible tools directly. Tools on the `inline` surface render inside the chat turn, while `aux_pane` and `global` open side-pane and sidebar entrypoints.

| Tool | Visibility | Surface | Purpose |
| --- | --- | --- | --- |
| `preview_palette` | model + app | inline | Interactive palette editor, client-side Viénot CVD preview, Machado 2009 `vizctl validate-palette` checks, and host context actions |
| `preview_chart` | model + app | inline | Light and dark Vega-Lite SVG preview with zoom controls and `vizctl lint-chart` diagnostics |
| `preview_excalidraw` | model + app | inline | Excalidraw JSON v2 SVG preview with `--strict` toggle, zoom controls, and `E1..E7` diagnostics |
| `preview_d2` | model + app | inline | D2 diagram SVG preview with `tala`, `elk`, and `dagre` layout engines, `--sketch` toggle, and `D1, D2, D4..D7, D9` diagnostics |
| `open_vizctl` | model + app | `aux_pane` / `global` | Antigravity side-pane and sidebar entrypoints for all five tabs, including `Tokens` |

The UI also uses five internal `app-only` callback tools served by `vizctl mcp`: `validate_palette_app`, `render_chart_app`, `render_excalidraw_app`, `render_d2_app`, and `select_profile_app`. Their schemas and behavior live in [`alexrios/vizctl`](https://github.com/alexrios/vizctl).

## Limitations and security

- **Sandboxed offline UI:** `ui://vizctl/app.html` runs inside the host's sandboxed iframe with zero external network requests. Rendered SVGs display as `data:image/svg+xml;base64` images inside `<img>` elements to avoid inline SVG script execution, which requires the host Content Security Policy to allow `data:` in `img-src`.
- **Verifying the prebuilt bundle:** `dist/app.html` is a committed minified bundle. To verify that it matches the TypeScript sources, run `(cd ui && bun install --frozen-lockfile) && mise run build-ui && git diff dist/app.html`.
- **Host compatibility:** `aux_pane` and `global` surfaces and `plugin.json` are Antigravity extensions. Other SEP-1865 hosts can load the UI directly with `vizctl mcp --app-html /path/to/dist/app.html` or by setting `VIZCTL_APP_HTML`. Plain MCP hosts without UI support still receive text and structured content from `vizctl mcp`.
- **Version coupling:** `vizctl < 0.8.0` lacks `vizctl mcp --app-html` and fails at MCP startup.

## Troubleshooting and uninstall

Run a quick binary check if the MCP server fails to start:

```sh
which vizctl && vizctl --version && vizctl mcp --help
```

- **Command not found in GUI sessions:** symlink `vizctl` into a directory on your desktop session `PATH`, such as `/usr/local/bin/vizctl`, or replace `"vizctl"` with an absolute path in `~/.gemini/config/plugins/vizctl-antigravity/mcp_config.json`.
- **Outdated binary:** upgrade `vizctl` to `0.8.0` or newer so `vizctl mcp --app-html` is available.
- **Uninstall:** remove the installed plugin directory and refresh Antigravity:

  ```sh
  rm -rf ~/.gemini/config/plugins/vizctl-antigravity
  ```

## Development

To modify `ui/` and rebuild `dist/app.html`, install Bun and `mise`, then run these commands from the repository root:

```sh
(cd ui && bun install)      # install UI dependencies without changing your shell directory
(cd ui && bun run typecheck) # type-check ui/src/
mise run build-ui            # bundle ui/ -> dist/app.html
mise run install             # rebuild dist/app.html and install into ~/.gemini/config/plugins/vizctl-antigravity
```

After `mise run install`, refresh MCP servers in Antigravity to load the updated bundle.

## License

Licensed under [GNU AGPL-3.0](LICENSE).
