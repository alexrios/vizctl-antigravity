package main

import (
	"bufio"
	"bytes"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

//go:embed app.html
var embeddedAppHTML []byte

const (
	appURI          = "ui://vizctl-antigravity/app.html"
	appMimeType     = "text/html;profile=mcp-app"
	serverName      = "vizctl-antigravity"
	serverVersion   = "0.1.0"
	defaultProtoVer = "2025-03-26"
)

const demoChartSpec = `{
  "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
  "title": {
    "text": "Lotes arrematados subiram 40% em abril no FlipCars",
    "subtitle": "Dados ilustrativos renderizados offline via vizctl (vego)"
  },
  "width": 440,
  "height": 210,
  "data": {
    "values": [
      {"mes": "Jan", "status": "Arrematado", "lotes": 10},
      {"mes": "Fev", "status": "Arrematado", "lotes": 13},
      {"mes": "Mar", "status": "Arrematado", "lotes": 11},
      {"mes": "Abr", "status": "Arrematado", "lotes": 14},
      {"mes": "Jan", "status": "Condicional", "lotes": 6},
      {"mes": "Fev", "status": "Condicional", "lotes": 5},
      {"mes": "Mar", "status": "Condicional", "lotes": 7},
      {"mes": "Abr", "status": "Condicional", "lotes": 4},
      {"mes": "Jan", "status": "Descartado", "lotes": 9},
      {"mes": "Fev", "status": "Descartado", "lotes": 8},
      {"mes": "Mar", "status": "Descartado", "lotes": 6},
      {"mes": "Abr", "status": "Descartado", "lotes": 5}
    ]
  },
  "mark": "bar",
  "encoding": {
    "x": {"field": "mes", "type": "nominal", "title": null, "sort": ["Jan", "Fev", "Mar", "Abr"]},
    "xOffset": {"field": "status", "type": "nominal"},
    "y": {"field": "lotes", "type": "quantitative", "title": "Lotes (un)"},
    "color": {"field": "status", "type": "nominal", "title": "Status"}
  }
}`

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type checkRow struct {
	Status string `json:"status"`
	Label  string `json:"label"`
	Detail string `json:"detail"`
}

type paletteResult struct {
	Kind     string     `json:"kind"`
	Colors   []string   `json:"colors"`
	Mode     string     `json:"mode"`
	Pairs    string     `json:"pairs"`
	Ordinal  bool       `json:"ordinal"`
	Surface  string     `json:"surface"`
	ExitCode int        `json:"exitCode"`
	OK       bool       `json:"ok"`
	Summary  string     `json:"summary"`
	Checks   []checkRow `json:"checks"`
	Raw      string     `json:"raw"`
}

type lintItem struct {
	Level   string `json:"level"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

type chartResult struct {
	Title       string     `json:"title"`
	SpecJSON    string     `json:"specJson"`
	LightSVG    string     `json:"lightSvg"`
	DarkSVG     string     `json:"darkSvg"`
	LintOK      bool       `json:"lintOk"`
	LintRaw     string     `json:"lintRaw"`
	LintItems   []lintItem `json:"lintItems"`
	RenderError string     `json:"renderError,omitempty"`
}

type labPayload struct {
	ActiveTab     string         `json:"activeTab,omitempty"`
	Palette       *paletteResult `json:"palette,omitempty"`
	Chart         *chartResult   `json:"chart,omitempty"`
	Tokens        map[string]any `json:"tokens,omitempty"`
	VizctlVersion string         `json:"vizctlVersion,omitempty"`
}

func main() {
	scanner := bufio.NewScanner(os.Stdin)
	scanner.Buffer(make([]byte, 0, 64*1024), 16*1024*1024)
	enc := json.NewEncoder(os.Stdout)

	for scanner.Scan() {
		line := bytes.TrimSpace(scanner.Bytes())
		if len(line) == 0 {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal(line, &req); err != nil {
			_ = enc.Encode(rpcResponse{
				JSONRPC: "2.0",
				ID:      json.RawMessage("null"),
				Error:   &rpcError{Code: -32700, Message: "parse error: " + err.Error()},
			})
			continue
		}
		if len(req.ID) == 0 {
			// Notification; never reply.
			continue
		}
		res, rpcErr := handle(req.Method, req.Params)
		resp := rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result:  res,
			Error:   rpcErr,
		}
		if err := enc.Encode(resp); err != nil {
			fmt.Fprintf(os.Stderr, "vizctl-antigravity: encode error: %v\n", err)
			return
		}
	}
	if err := scanner.Err(); err != nil && !errors.Is(err, io.EOF) {
		fmt.Fprintf(os.Stderr, "vizctl-antigravity: stdin error: %v\n", err)
	}
}

func handle(method string, params json.RawMessage) (any, *rpcError) {
	switch method {
	case "initialize":
		proto := defaultProtoVer
		var initParams struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		if len(params) > 0 {
			_ = json.Unmarshal(params, &initParams)
			if initParams.ProtocolVersion != "" {
				proto = initParams.ProtocolVersion
			}
		}
		return map[string]any{
			"protocolVersion": proto,
			"capabilities": map[string]any{
				"tools":     map[string]any{},
				"resources": map[string]any{},
			},
			"serverInfo": map[string]any{
				"name":    serverName,
				"version": serverVersion,
			},
		}, nil

	case "ping":
		return map[string]any{}, nil

	case "resources/list":
		return map[string]any{
			"resources": []map[string]any{
				{
					"uri":         appURI,
					"name":        "vizctl",
					"description": "Interactive MCP App UI for vizctl palette validation, chart previews (light/dark), and active tokens.",
					"mimeType":    appMimeType,
					"_meta": map[string]any{
						"ui": map[string]any{
							"prefersBorder": true,
						},
					},
				},
			},
		}, nil

	case "resources/read":
		var p struct {
			URI string `json:"uri"`
		}
		if err := json.Unmarshal(params, &p); err != nil {
			return nil, &rpcError{Code: -32602, Message: "invalid params"}
		}
		if p.URI != appURI {
			return nil, &rpcError{Code: -32002, Message: "resource not found: " + p.URI}
		}
		html := loadAppHTML()
		return map[string]any{
			"contents": []map[string]any{
				{
					"uri":      appURI,
					"mimeType": appMimeType,
					"text":     string(html),
					"_meta": map[string]any{
						"ui": map[string]any{
							"prefersBorder": true,
						},
					},
				},
			},
		}, nil

	case "tools/list":
		inlineMeta := map[string]any{
			"ui": map[string]any{
				"resourceUri": appURI,
			},
		}
		paneMeta := map[string]any{
			"ui": map[string]any{
				"resourceUri": appURI,
			},
			"com.google.antigravity/ui": map[string]any{
				"entrypoints": []map[string]any{
					{"type": "aux_pane", "title": "vizctl"},
					{"type": "global", "title": "vizctl"},
				},
			},
		}
		appOnlyMeta := map[string]any{
			"ui": map[string]any{
				"visibility": []string{"app"},
			},
		}
		paletteSchema := map[string]any{
			"type": "object",
			"properties": map[string]any{
				"colors": map[string]any{
					"description": "Hex colors array (e.g. [\"#00826B\",\"#B34323\"]) or comma-separated string. Defaults to active vizctl categorical palette.",
					"oneOf": []map[string]any{
						{"type": "array", "items": map[string]any{"type": "string"}},
						{"type": "string"},
					},
				},
				"mode":    map[string]any{"type": "string", "enum": []string{"light", "dark"}},
				"pairs":   map[string]any{"type": "string", "enum": []string{"adjacent", "all"}},
				"ordinal": map[string]any{"type": "boolean"},
				"surface": map[string]any{"type": "string"},
			},
		}
		chartSchema := map[string]any{
			"type": "object",
			"properties": map[string]any{
				"spec": map[string]any{
					"description": "Vega-Lite v5 JSON spec as string (optional; defaults to FlipCars demo bar chart).",
					"type":        "string",
				},
			},
		}
		return map[string]any{
			"tools": []map[string]any{
				{
					"name":        "preview_palette",
					"title":       "Preview palette (inline MCP App)",
					"description": "Validate a color palette with vizctl and render an interactive inline palette/CVD preview with live editing.",
					"inputSchema": paletteSchema,
					"_meta":       inlineMeta,
				},
				{
					"name":        "preview_chart",
					"title":       "Preview Vega-Lite chart (inline MCP App)",
					"description": "Render a Vega-Lite v5 chart offline via vizctl in light and dark mode with an interactive inline preview and lint diagnostics.",
					"inputSchema": chartSchema,
					"_meta":       inlineMeta,
				},
				{
					"name":        "open_vizctl",
					"title":       "vizctl",
					"description": "Open the interactive vizctl UI (palette validator, chart preview, token browser) in the side pane or sidebar.",
					"inputSchema": paletteSchema,
					"_meta":       paneMeta,
				},
				{
					"name":        "validate_palette_app",
					"title":       "Revalidate palette (app-only)",
					"description": "App-only callback to run vizctl validate-palette live from the UI.",
					"inputSchema": paletteSchema,
					"_meta":       appOnlyMeta,
				},
				{
					"name":        "render_chart_app",
					"title":       "Rerender chart (app-only)",
					"description": "App-only callback to run vizctl render-chart and lint-chart live from the UI.",
					"inputSchema": chartSchema,
					"_meta":       appOnlyMeta,
				},
			},
		}, nil

	case "tools/call":
		var call struct {
			Name      string         `json:"name"`
			Arguments map[string]any `json:"arguments"`
		}
		if err := json.Unmarshal(params, &call); err != nil {
			return nil, &rpcError{Code: -32602, Message: "invalid params: " + err.Error()}
		}
		return handleToolCall(call.Name, call.Arguments), nil

	default:
		return nil, &rpcError{Code: -32601, Message: "method not found: " + method}
	}
}

func loadAppHTML() []byte {
	if p := strings.TrimSpace(os.Getenv("VIZCTL_ANTIGRAVITY_APP_HTML")); p != "" {
		if b, err := os.ReadFile(p); err == nil && len(b) > 0 {
			return b
		}
	}
	return embeddedAppHTML
}

func findVizctl() string {
	if p, err := exec.LookPath("vizctl"); err == nil {
		return p
	}
	if home, err := os.UserHomeDir(); err == nil {
		cand := filepath.Join(home, ".local", "bin", "vizctl")
		if _, err := os.Stat(cand); err == nil {
			return cand
		}
	}
	return "vizctl"
}

func runVizctl(args ...string) (string, string, int) {
	cmd := exec.Command(findVizctl(), args...)
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	err := cmd.Run()
	code := 0
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			code = exitErr.ExitCode()
		} else {
			code = 2
			stderr.WriteString(err.Error())
		}
	}
	return stdout.String(), stderr.String(), code
}

func vizctlVersion() string {
	out, _, code := runVizctl("version")
	if code == 0 {
		return strings.TrimSpace(out)
	}
	return "vizctl (unavailable)"
}

func loadTokens() map[string]any {
	out, _, code := runVizctl("tokens", "--scope", "chart", "--format", "json")
	if code != 0 {
		return map[string]any{"profile": "unknown"}
	}
	var doc map[string]any
	if err := json.Unmarshal([]byte(out), &doc); err != nil {
		return map[string]any{"profile": "unknown"}
	}
	return doc
}

func defaultColorsFromTokens(tokens map[string]any) []string {
	if pal, ok := tokens["chart_palettes"].(map[string]any); ok {
		if cat, ok := pal["categorical"].([]any); ok {
			var out []string
			for _, v := range cat {
				if s, ok := v.(string); ok && s != "" {
					out = append(out, s)
				}
			}
			if len(out) >= 2 {
				return out
			}
		}
	}
	return []string{"#00826B", "#B34323", "#194BE5", "#B87C00", "#0284C7", "#9D174D"}
}

func parseColorsArg(raw any, fallback []string) []string {
	switch v := raw.(type) {
	case string:
		var out []string
		for _, part := range strings.Split(v, ",") {
			if t := strings.TrimSpace(part); t != "" {
				out = append(out, t)
			}
		}
		if len(out) >= 2 {
			return out
		}
	case []any:
		var out []string
		for _, item := range v {
			if s, ok := item.(string); ok {
				if t := strings.TrimSpace(s); t != "" {
					out = append(out, t)
				}
			}
		}
		if len(out) >= 2 {
			return out
		}
	}
	return fallback
}

type vizctlPaletteJSON struct {
	OK      bool     `json:"ok"`
	Mode    string   `json:"mode"`
	Surface string   `json:"surface"`
	Kind    string   `json:"kind"`
	Pairs   string   `json:"pairs"`
	Colors  []string `json:"colors"`
	Checks  []struct {
		Status string `json:"status"`
		Name   string `json:"name"`
		Detail string `json:"detail"`
	} `json:"checks"`
}

func validatePalette(args map[string]any, tokens map[string]any) *paletteResult {
	colors := parseColorsArg(args["colors"], defaultColorsFromTokens(tokens))
	mode := "light"
	if m, ok := args["mode"].(string); ok && (m == "light" || m == "dark") {
		mode = m
	}
	pairs := "adjacent"
	if p, ok := args["pairs"].(string); ok && (p == "adjacent" || p == "all") {
		pairs = p
	}
	ordinal := false
	if o, ok := args["ordinal"].(bool); ok {
		ordinal = o
	}
	surface := "#FFFFFF"
	if mode == "dark" {
		surface = "#0C1516"
	}
	if s, ok := args["surface"].(string); ok && strings.TrimSpace(s) != "" {
		surface = strings.TrimSpace(s)
	}

	cliArgs := []string{"validate-palette", strings.Join(colors, ","), "--mode", mode, "--surface", surface, "--format", "json"}
	if ordinal {
		cliArgs = append(cliArgs, "--ordinal")
	} else {
		cliArgs = append(cliArgs, "--pairs", pairs)
	}
	stdout, stderr, code := runVizctl(cliArgs...)
	raw := strings.TrimSpace(stdout)
	if stderr != "" {
		if raw != "" {
			raw += "\n"
		}
		raw += strings.TrimSpace(stderr)
	}

	checks := []checkRow{}
	ok := code == 0
	var parsed vizctlPaletteJSON
	if err := json.Unmarshal([]byte(stdout), &parsed); err == nil {
		ok = parsed.OK
		for _, c := range parsed.Checks {
			checks = append(checks, checkRow{
				Status: c.Status,
				Label:  c.Name,
				Detail: c.Detail,
			})
		}
	}

	summary := fmt.Sprintf("Paleta (%s, %s, %s): %s", mode, surface, strings.Join(colors, ", "), map[bool]string{true: "OK", false: "FALHA"}[ok])
	return &paletteResult{
		Kind:     "palette",
		Colors:   colors,
		Mode:     mode,
		Pairs:    pairs,
		Ordinal:  ordinal,
		Surface:  surface,
		ExitCode: code,
		OK:       ok,
		Summary:  summary,
		Checks:   checks,
		Raw:      raw,
	}
}

type vizctlChartLintJSON struct {
	OK       bool     `json:"ok"`
	Path     string   `json:"path"`
	Failures []string `json:"failures"`
	Warnings []string `json:"warnings"`
}

func renderChart(args map[string]any) *chartResult {
	spec := demoChartSpec
	if s, ok := args["spec"].(string); ok && strings.TrimSpace(s) != "" {
		spec = s
	}

	tmpDir, err := os.MkdirTemp("", "vizctl-antigravity-*")
	if err != nil {
		return &chartResult{Title: "Erro", SpecJSON: spec, LintItems: []lintItem{}, RenderError: err.Error()}
	}
	defer os.RemoveAll(tmpDir)

	specPath := filepath.Join(tmpDir, "spec.vl.json")
	lightPath := filepath.Join(tmpDir, "light.svg")
	darkPath := filepath.Join(tmpDir, "dark.svg")
	if err := os.WriteFile(specPath, []byte(spec), 0600); err != nil {
		return &chartResult{Title: "Erro", SpecJSON: spec, LintItems: []lintItem{}, RenderError: err.Error()}
	}

	lintOut, lintErr, lintCode := runVizctl("lint-chart", specPath, "--format", "json")
	lintRaw := strings.TrimSpace(lintOut + "\n" + lintErr)
	items := []lintItem{}
	lintOK := lintCode == 0
	var lintParsed vizctlChartLintJSON
	if err := json.Unmarshal([]byte(lintOut), &lintParsed); err == nil {
		lintOK = lintParsed.OK
		for _, f := range lintParsed.Failures {
			code, msg := splitRuleMessage(f)
			items = append(items, lintItem{Level: "FAIL", Code: code, Message: msg})
		}
		for _, w := range lintParsed.Warnings {
			code, msg := splitRuleMessage(w)
			items = append(items, lintItem{Level: "WARN", Code: code, Message: msg})
		}
	} else if lintCode != 0 && lintRaw != "" {
		items = append(items, lintItem{Level: "FAIL", Message: lintRaw})
	}

	_, lErr, lCode := runVizctl("render-chart", specPath, "-o", lightPath, "--no-lint")
	_, dErr, dCode := runVizctl("render-chart", specPath, "-o", darkPath, "--dark", "--no-lint")
	if lCode != 0 || dCode != 0 {
		return &chartResult{
			Title:       "Erro ao renderizar",
			SpecJSON:    spec,
			LintOK:      lintCode == 0 && len(items) == 0,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: strings.TrimSpace(lErr + " " + dErr),
		}
	}

	lightSVG, _ := os.ReadFile(lightPath)
	darkSVG, _ := os.ReadFile(darkPath)

	title := "Gráfico vizctl"
	var parsed map[string]any
	if err := json.Unmarshal([]byte(spec), &parsed); err == nil {
		if tObj, ok := parsed["title"].(map[string]any); ok {
			if txt, ok := tObj["text"].(string); ok && txt != "" {
				title = txt
			}
		} else if tStr, ok := parsed["title"].(string); ok && tStr != "" {
			title = tStr
		}
	}

	return &chartResult{
		Title:     title,
		SpecJSON:  spec,
		LightSVG:  string(lightSVG),
		DarkSVG:   string(darkSVG),
		LintOK:    lintOK && len(items) == 0,
		LintRaw:   lintRaw,
		LintItems: items,
	}
}

func splitRuleMessage(s string) (code, msg string) {
	trimmed := strings.TrimSpace(s)
	head, rest, ok := strings.Cut(trimmed, " ")
	if ok && len(head) >= 2 && head[0] == 'L' && head[1] >= '0' && head[1] <= '9' {
		return strings.TrimSuffix(head, ":"), strings.TrimSpace(rest)
	}
	return "", trimmed
}

func handleToolCall(name string, args map[string]any) map[string]any {
	if args == nil {
		args = map[string]any{}
	}
	tokens := loadTokens()
	ver := vizctlVersion()

	switch name {
	case "preview_palette":
		pal := validatePalette(args, tokens)
		payload := labPayload{
			ActiveTab:     "palette",
			Palette:       pal,
			Tokens:        tokens,
			VizctlVersion: ver,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": pal.Summary + "\n" + pal.Raw}},
			"structuredContent": payload,
		}

	case "validate_palette_app":
		pal := validatePalette(args, tokens)
		payload := labPayload{
			Palette:       pal,
			VizctlVersion: ver,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": pal.Summary}},
			"structuredContent": payload,
		}

	case "preview_chart":
		ch := renderChart(args)
		payload := labPayload{
			ActiveTab:     "chart",
			Chart:         ch,
			Tokens:        tokens,
			VizctlVersion: ver,
		}
		text := fmt.Sprintf("Gráfico renderizado: %s (light %d B, dark %d B, lint ok: %v)", ch.Title, len(ch.LightSVG), len(ch.DarkSVG), ch.LintOK)
		if ch.RenderError != "" {
			text = "Erro ao renderizar gráfico: " + ch.RenderError
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": text}},
			"structuredContent": payload,
		}

	case "render_chart_app":
		ch := renderChart(args)
		payload := labPayload{
			Chart:         ch,
			VizctlVersion: ver,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": ch.Title}},
			"structuredContent": payload,
		}

	case "open_vizctl":
		pal := validatePalette(args, tokens)
		ch := renderChart(args)
		payload := labPayload{
			ActiveTab:     "palette",
			Palette:       pal,
			Chart:         ch,
			Tokens:        tokens,
			VizctlVersion: ver,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": "vizctl UI aberta.\n" + pal.Summary}},
			"structuredContent": payload,
		}

	default:
		return map[string]any{
			"isError": true,
			"content": []map[string]any{{"type": "text", "text": "unknown tool: " + name}},
		}
	}
}
