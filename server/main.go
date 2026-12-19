package main

import (
	"bufio"
	"bytes"
	"cmp"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
)

//go:embed app.html
var embeddedAppHTML []byte

const (
	appURI          = "ui://vizctl-antigravity/app.html"
	appMimeType     = "text/html;profile=mcp-app"
	serverName      = "vizctl-antigravity"
	serverVersion   = "0.2.0"
	defaultProtoVer = "2025-03-26"
)

const demoChartSpec = `{
  "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
  "title": {
    "text": "Completed orders rose 40% in April",
    "subtitle": "Illustrative monthly data rendered offline via vizctl"
  },
  "width": 440,
  "height": 210,
  "data": {
    "values": [
      {"month": "Jan", "status": "Completed", "orders": 10},
      {"month": "Feb", "status": "Completed", "orders": 13},
      {"month": "Mar", "status": "Completed", "orders": 11},
      {"month": "Apr", "status": "Completed", "orders": 14},
      {"month": "Jan", "status": "Pending", "orders": 6},
      {"month": "Feb", "status": "Pending", "orders": 5},
      {"month": "Mar", "status": "Pending", "orders": 7},
      {"month": "Apr", "status": "Pending", "orders": 4},
      {"month": "Jan", "status": "Cancelled", "orders": 9},
      {"month": "Feb", "status": "Cancelled", "orders": 8},
      {"month": "Mar", "status": "Cancelled", "orders": 6},
      {"month": "Apr", "status": "Cancelled", "orders": 5}
    ]
  },
  "mark": "bar",
  "encoding": {
    "x": {"field": "month", "type": "nominal", "title": null, "sort": ["Jan", "Feb", "Mar", "Apr"]},
    "xOffset": {"field": "status", "type": "nominal"},
    "y": {"field": "orders", "type": "quantitative", "title": "Orders (count)"},
    "color": {"field": "status", "type": "nominal", "title": "Status"}
  }
}`

const demoExcalidrawScene = `{
  "type": "excalidraw",
  "version": 2,
  "source": "vizctl-antigravity",
  "elements": [
    {
      "id": "title",
      "type": "text",
      "x": 40,
      "y": 24,
      "width": 360,
      "height": 28,
      "angle": 0,
      "strokeColor": "#0f172a",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 0,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": null,
      "seed": 1,
      "version": 1,
      "versionNonce": 1,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "text": "Architecture Delta: Add Outbox Relay",
      "fontSize": 20,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "originalText": "Architecture Delta: Add Outbox Relay",
      "lineHeight": 1.25
    },
    {
      "id": "api",
      "type": "rectangle",
      "x": 40,
      "y": 80,
      "width": 170,
      "height": 72,
      "angle": 0,
      "strokeColor": "#334155",
      "backgroundColor": "#f8fafc",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": {"type": 3},
      "seed": 2,
      "version": 1,
      "versionNonce": 2,
      "isDeleted": false,
      "boundElements": [
        {"id": "api-txt", "type": "text"},
        {"id": "arr-1", "type": "arrow"}
      ],
      "updated": 1,
      "link": null,
      "locked": false
    },
    {
      "id": "api-txt",
      "type": "text",
      "x": 55,
      "y": 104,
      "width": 140,
      "height": 24,
      "angle": 0,
      "strokeColor": "#0f172a",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 0,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": null,
      "seed": 3,
      "version": 1,
      "versionNonce": 3,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "text": "Order Service",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "api",
      "originalText": "Order Service",
      "lineHeight": 1.25
    },
    {
      "id": "relay",
      "type": "rectangle",
      "x": 280,
      "y": 80,
      "width": 190,
      "height": 72,
      "angle": 0,
      "strokeColor": "#047857",
      "backgroundColor": "#ecfdf5",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": {"type": 3},
      "seed": 4,
      "version": 1,
      "versionNonce": 4,
      "isDeleted": false,
      "boundElements": [
        {"id": "relay-txt", "type": "text"},
        {"id": "arr-1", "type": "arrow"},
        {"id": "arr-2", "type": "arrow"}
      ],
      "updated": 1,
      "link": null,
      "locked": false
    },
    {
      "id": "relay-txt",
      "type": "text",
      "x": 295,
      "y": 104,
      "width": 160,
      "height": 24,
      "angle": 0,
      "strokeColor": "#064e3b",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 0,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": null,
      "seed": 5,
      "version": 1,
      "versionNonce": 5,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "text": "+ Outbox Relay",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "relay",
      "originalText": "+ Outbox Relay",
      "lineHeight": 1.25
    },
    {
      "id": "broker",
      "type": "rectangle",
      "x": 540,
      "y": 80,
      "width": 170,
      "height": 72,
      "angle": 0,
      "strokeColor": "#334155",
      "backgroundColor": "#f8fafc",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": {"type": 3},
      "seed": 6,
      "version": 1,
      "versionNonce": 6,
      "isDeleted": false,
      "boundElements": [
        {"id": "broker-txt", "type": "text"},
        {"id": "arr-2", "type": "arrow"}
      ],
      "updated": 1,
      "link": null,
      "locked": false
    },
    {
      "id": "broker-txt",
      "type": "text",
      "x": 555,
      "y": 104,
      "width": 140,
      "height": 24,
      "angle": 0,
      "strokeColor": "#0f172a",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 0,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": null,
      "seed": 7,
      "version": 1,
      "versionNonce": 7,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "text": "Event Broker",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "broker",
      "originalText": "Event Broker",
      "lineHeight": 1.25
    },
    {
      "id": "arr-1",
      "type": "arrow",
      "x": 210,
      "y": 116,
      "width": 70,
      "height": 0,
      "angle": 0,
      "strokeColor": "#334155",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": {"type": 2},
      "seed": 8,
      "version": 1,
      "versionNonce": 8,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "points": [[0, 0], [70, 0]],
      "startBinding": {"elementId": "api", "focus": 0, "gap": 4},
      "endBinding": {"elementId": "relay", "focus": 0, "gap": 4},
      "startArrowhead": null,
      "endArrowhead": "arrow"
    },
    {
      "id": "arr-2",
      "type": "arrow",
      "x": 470,
      "y": 116,
      "width": 70,
      "height": 0,
      "angle": 0,
      "strokeColor": "#047857",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": {"type": 2},
      "seed": 9,
      "version": 1,
      "versionNonce": 9,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "points": [[0, 0], [70, 0]],
      "startBinding": {"elementId": "relay", "focus": 0, "gap": 4},
      "endBinding": {"elementId": "broker", "focus": 0, "gap": 4},
      "startArrowhead": null,
      "endArrowhead": "arrow"
    },
    {
      "id": "legend",
      "type": "text",
      "x": 40,
      "y": 176,
      "width": 320,
      "height": 22,
      "angle": 0,
      "strokeColor": "#334155",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 1,
      "strokeStyle": "solid",
      "roughness": 0,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "roundness": null,
      "seed": 10,
      "version": 1,
      "versionNonce": 10,
      "isDeleted": false,
      "boundElements": null,
      "updated": 1,
      "link": null,
      "locked": false,
      "text": "Legend: + dashed green = Added component",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "originalText": "Legend: + dashed green = Added component",
      "lineHeight": 1.25
    }
  ],
  "appState": {
    "viewBackgroundColor": "#ffffff"
  },
  "files": {}
}`

const demoD2Source = `title: Order Outbox Flow (C4 Container)
direction: right

api: Order API {
  shape: rectangle
}
db: Orders DB {
  shape: cylinder
}
relay: Outbox Relay {
  shape: rectangle
}
broker: Event Broker {
  shape: queue
}

api -> db: Write order + outbox row
relay -> db: Poll unpublished rows
relay -> broker: Publish OrderCreated
`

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
	RenderError string     `json:"renderError"`
}

type excalidrawResult struct {
	Title       string     `json:"title"`
	SceneJSON   string     `json:"sceneJson"`
	SVG         string     `json:"svg"`
	Strict      bool       `json:"strict"`
	LintOK      bool       `json:"lintOk"`
	LintRaw     string     `json:"lintRaw"`
	LintItems   []lintItem `json:"lintItems"`
	RenderError string     `json:"renderError"`
}

type d2Result struct {
	Title       string     `json:"title"`
	Source      string     `json:"source"`
	Layout      string     `json:"layout"`
	Sketch      bool       `json:"sketch"`
	SVG         string     `json:"svg"`
	LintOK      bool       `json:"lintOk"`
	LintRaw     string     `json:"lintRaw"`
	LintItems   []lintItem `json:"lintItems"`
	RenderError string     `json:"renderError"`
}

type labPayload struct {
	ActiveTab         string            `json:"activeTab,omitempty"`
	ActiveProfile     string            `json:"activeProfile"`
	AvailableProfiles []string          `json:"availableProfiles"`
	VizctlVersion     string            `json:"vizctlVersion,omitempty"`
	Tokens            map[string]any    `json:"tokens,omitempty"`
	Palette           *paletteResult    `json:"palette,omitempty"`
	Chart             *chartResult      `json:"chart,omitempty"`
	Excalidraw        *excalidrawResult `json:"excalidraw,omitempty"`
	D2                *d2Result         `json:"d2,omitempty"`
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
			proto = cmp.Or(initParams.ProtocolVersion, proto)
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
					"description": "Interactive MCP App UI for vizctl named profiles, palette/CVD validation, Vega-Lite charts, Excalidraw & D2 previews, and active tokens.",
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
		return buildToolsList(), nil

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

func buildToolsList() map[string]any {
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

	profileProp := map[string]any{
		"description": "Named vizctl profile (e.g. 'default' or a profile under ~/.config/vizctl/profiles/).",
		"type":        "string",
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
			"profile": profileProp,
		},
	}
	chartSchema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"spec": map[string]any{
				"description": "Vega-Lite v5 JSON spec as string (optional; defaults to built-in demo bar chart).",
				"type":        "string",
			},
			"profile": profileProp,
		},
	}
	excalidrawSchema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"scene": map[string]any{
				"description": "Excalidraw JSON v2 string or file path (optional; defaults to built-in neutral delta diagram).",
				"type":        "string",
			},
			"strict": map[string]any{
				"description": "Treat E2..E7 scene warnings as lint failures (default: true).",
				"type":        "boolean",
			},
			"profile": profileProp,
		},
	}
	d2Schema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"source": map[string]any{
				"description": "D2 diagram source text or file path (optional; defaults to built-in neutral C4 outbox diagram).",
				"type":        "string",
			},
			"layout": map[string]any{
				"description": "D2 layout engine (default: tala).",
				"type":        "string",
				"enum":        []string{"tala", "elk", "dagre"},
			},
			"sketch": map[string]any{
				"description": "Render in hand-drawn sketch style (default: false).",
				"type":        "boolean",
			},
			"profile": profileProp,
		},
	}
	selectProfileSchema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"profile": profileProp,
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
				"name":        "preview_excalidraw",
				"title":       "Preview Excalidraw diagram (inline MCP App)",
				"description": "Lint and render an Excalidraw JSON v2 scene offline via vizctl with an interactive inline SVG preview and E1..E7 diagnostics.",
				"inputSchema": excalidrawSchema,
				"_meta":       inlineMeta,
			},
			{
				"name":        "preview_d2",
				"title":       "Preview D2 diagram (inline MCP App)",
				"description": "Lint and render a D2 diagram offline via vizctl (tala/elk/dagre, optional sketch) with an interactive inline SVG preview and D1..D9 diagnostics.",
				"inputSchema": d2Schema,
				"_meta":       inlineMeta,
			},
			{
				"name":        "open_vizctl",
				"title":       "vizctl",
				"description": "Open the interactive vizctl UI (named profiles, palette validator, chart/Excalidraw/D2 previews, token browser) in the side pane or sidebar.",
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
			{
				"name":        "render_excalidraw_app",
				"title":       "Rerender Excalidraw (app-only)",
				"description": "App-only callback to run vizctl lint-excalidraw and render-excalidraw live from the UI.",
				"inputSchema": excalidrawSchema,
				"_meta":       appOnlyMeta,
			},
			{
				"name":        "render_d2_app",
				"title":       "Rerender D2 (app-only)",
				"description": "App-only callback to run vizctl lint-d2 and render-d2 live from the UI.",
				"inputSchema": d2Schema,
				"_meta":       appOnlyMeta,
			},
			{
				"name":        "select_profile_app",
				"title":       "Switch named profile (app-only)",
				"description": "App-only callback to switch the active vizctl profile and refresh tokens, palette, and chart.",
				"inputSchema": selectProfileSchema,
				"_meta":       appOnlyMeta,
			},
		},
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
		if exitErr, ok := errors.AsType[*exec.ExitError](err); ok {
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

func listAvailableProfiles() []string {
	base := strings.TrimSpace(os.Getenv("XDG_CONFIG_HOME"))
	if base == "" {
		if home, err := os.UserHomeDir(); err == nil && home != "" {
			base = filepath.Join(home, ".config")
		}
	}
	if base == "" {
		return []string{"default"}
	}
	profilesDir := filepath.Join(base, "vizctl", "profiles")
	entries, err := os.ReadDir(profilesDir)
	if err != nil {
		return []string{"default"}
	}

	markerFiles := []string{"tokens.json", "theme.json", "theme-dark.json"}
	var custom []string
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		name := entry.Name()
		if name == "default" || strings.HasPrefix(name, ".") {
			continue
		}
		dir := filepath.Join(profilesDir, name)
		for _, f := range markerFiles {
			if info, err := os.Stat(filepath.Join(dir, f)); err == nil && !info.IsDir() {
				custom = append(custom, name)
				break
			}
		}
	}
	slices.Sort(custom)
	return append([]string{"default"}, custom...)
}

func ensureProfileListed(available []string, active string) []string {
	if len(available) == 0 {
		available = []string{"default"}
	}
	active = strings.TrimSpace(active)
	if active == "" || active == "unknown" || slices.Contains(available, active) {
		return available
	}
	return append(slices.Clone(available), active)
}

func loadTokens(profile string) (map[string]any, string) {
	prof := strings.TrimSpace(profile)
	cliArgs := []string{"tokens", "--scope", "chart", "--format", "json"}
	if prof != "" {
		cliArgs = append(cliArgs, "--profile", prof)
	}
	out, _, code := runVizctl(cliArgs...)
	if code != 0 {
		active := cmp.Or(prof, "default")
		return map[string]any{"profile": active}, active
	}
	var doc map[string]any
	if err := json.Unmarshal([]byte(out), &doc); err != nil {
		active := cmp.Or(prof, "default")
		return map[string]any{"profile": active}, active
	}
	docProfile, _ := doc["profile"].(string)
	active := cmp.Or(strings.TrimSpace(docProfile), prof, "default")
	return doc, active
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

func defaultSurfaceFromTokens(tokens map[string]any, mode string) string {
	if cs, ok := tokens["chart_surfaces"].(map[string]any); ok {
		if surf, ok := cs["surface"].(map[string]any); ok {
			if s, ok := surf[mode].(string); ok && strings.TrimSpace(s) != "" {
				return strings.TrimSpace(s)
			}
		}
	}
	if mode == "dark" {
		return "#0C1516"
	}
	return "#FFFFFF"
}

func parseColorsArg(raw any, fallback []string) []string {
	switch v := raw.(type) {
	case string:
		var out []string
		for part := range strings.SplitSeq(v, ",") {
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
	if fallback == nil {
		return []string{}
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
	surface := defaultSurfaceFromTokens(tokens, mode)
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
	raw := joinOutput(stdout, stderr)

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

	statusLabel := "FAIL"
	if ok {
		statusLabel = "OK"
	}
	summary := fmt.Sprintf("Palette (%s, %s, %s): %s", mode, surface, strings.Join(colors, ", "), statusLabel)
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

type vizctlMultiFileLintJSON struct {
	OK    bool `json:"ok"`
	Files []struct {
		Path     string            `json:"path"`
		OK       bool              `json:"ok"`
		Failures []json.RawMessage `json:"failures"`
		Warnings []json.RawMessage `json:"warnings"`
	} `json:"files"`
}

func renderChart(args map[string]any) *chartResult {
	spec := demoChartSpec
	if s, ok := args["spec"].(string); ok && strings.TrimSpace(s) != "" {
		spec = s
	}
	profile, _ := args["profile"].(string)
	profile = strings.TrimSpace(profile)

	tmpDir, err := os.MkdirTemp("", "vizctl-antigravity-*")
	if err != nil {
		return &chartResult{Title: "Error", SpecJSON: spec, LintItems: []lintItem{}, RenderError: err.Error()}
	}
	defer os.RemoveAll(tmpDir)

	specPath := filepath.Join(tmpDir, "spec.vl.json")
	lightPath := filepath.Join(tmpDir, "light.svg")
	darkPath := filepath.Join(tmpDir, "dark.svg")
	if err := os.WriteFile(specPath, []byte(spec), 0600); err != nil {
		return &chartResult{Title: "Error", SpecJSON: spec, LintItems: []lintItem{}, RenderError: err.Error()}
	}

	lintOut, lintErr, lintCode := runVizctl("lint-chart", specPath, "--format", "json")
	lintRaw := joinOutput(lintOut, lintErr)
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

	lightArgs := []string{"render-chart", specPath, "-o", lightPath, "--no-lint"}
	darkArgs := []string{"render-chart", specPath, "-o", darkPath, "--dark", "--no-lint"}
	if profile != "" {
		lightArgs = append(lightArgs, "--profile", profile)
		darkArgs = append(darkArgs, "--profile", profile)
	}
	_, lErr, lCode := runVizctl(lightArgs...)
	_, dErr, dCode := runVizctl(darkArgs...)
	if lCode != 0 || dCode != 0 {
		return &chartResult{
			Title:       "Render error",
			SpecJSON:    spec,
			LintOK:      lintOK && len(items) == 0,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: strings.TrimSpace(lErr + " " + dErr),
		}
	}

	lightSVG, _ := os.ReadFile(lightPath)
	darkSVG, _ := os.ReadFile(darkPath)

	title := "vizctl chart"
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

func renderExcalidraw(args map[string]any) *excalidrawResult {
	sceneJSON := demoExcalidrawScene
	fallbackTitle := "Excalidraw diagram"
	if s, ok := args["scene"].(string); ok && strings.TrimSpace(s) != "" {
		trimmed := strings.TrimSpace(s)
		if !strings.HasPrefix(trimmed, "{") {
			if b, err := os.ReadFile(trimmed); err == nil {
				sceneJSON = string(b)
				fallbackTitle = filepath.Base(trimmed)
			} else {
				sceneJSON = s
			}
		} else {
			sceneJSON = s
		}
	}

	strict := true
	if v, ok := args["strict"].(bool); ok {
		strict = v
	}

	title := extractExcalidrawTitle(sceneJSON, fallbackTitle)

	tmpDir, err := os.MkdirTemp("", "vizctl-antigravity-excalidraw-*")
	if err != nil {
		return &excalidrawResult{
			Title:       title,
			SceneJSON:   sceneJSON,
			Strict:      strict,
			LintItems:   []lintItem{},
			RenderError: err.Error(),
		}
	}
	defer os.RemoveAll(tmpDir)

	scenePath := filepath.Join(tmpDir, "scene.excalidraw")
	svgPath := filepath.Join(tmpDir, "scene.svg")
	if err := os.WriteFile(scenePath, []byte(sceneJSON), 0600); err != nil {
		return &excalidrawResult{
			Title:       title,
			SceneJSON:   sceneJSON,
			Strict:      strict,
			LintItems:   []lintItem{},
			RenderError: err.Error(),
		}
	}

	lintArgs := []string{"lint-excalidraw", scenePath}
	if strict {
		lintArgs = append(lintArgs, "--strict")
	}
	lintArgs = append(lintArgs, "--format", "json")
	lintOut, lintErr, lintCode := runVizctl(lintArgs...)
	lintRaw := joinOutput(lintOut, lintErr)
	lintOK, items := parseMultiFileLint(lintOut, lintRaw, lintCode)

	rOut, rErr, rCode := runVizctl("render-excalidraw", scenePath, "-o", svgPath, "--no-lint", "--no-leak-check")
	if rCode != 0 {
		return &excalidrawResult{
			Title:       title,
			SceneJSON:   sceneJSON,
			Strict:      strict,
			LintOK:      lintOK,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: cmp.Or(strings.TrimSpace(rErr), strings.TrimSpace(rOut), "render-excalidraw failed"),
		}
	}

	svgBytes, err := os.ReadFile(svgPath)
	if err != nil {
		return &excalidrawResult{
			Title:       title,
			SceneJSON:   sceneJSON,
			Strict:      strict,
			LintOK:      lintOK,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: err.Error(),
		}
	}

	return &excalidrawResult{
		Title:     title,
		SceneJSON: sceneJSON,
		SVG:       string(svgBytes),
		Strict:    strict,
		LintOK:    lintOK,
		LintRaw:   lintRaw,
		LintItems: items,
	}
}

func renderD2(args map[string]any) *d2Result {
	source := demoD2Source
	fallbackTitle := "D2 diagram"
	if s, ok := args["source"].(string); ok && strings.TrimSpace(s) != "" {
		trimmed := strings.TrimSpace(s)
		if !strings.Contains(trimmed, "\n") {
			if info, err := os.Stat(trimmed); err == nil && !info.IsDir() {
				if b, err := os.ReadFile(trimmed); err == nil {
					source = string(b)
					fallbackTitle = filepath.Base(trimmed)
				} else {
					source = s
				}
			} else {
				source = s
			}
		} else {
			source = s
		}
	}

	layout := "tala"
	if l, ok := args["layout"].(string); ok && (l == "tala" || l == "elk" || l == "dagre") {
		layout = l
	}
	sketch := false
	if sk, ok := args["sketch"].(bool); ok {
		sketch = sk
	}

	title := extractD2Title(source, fallbackTitle)

	tmpDir, err := os.MkdirTemp("", "vizctl-antigravity-d2-*")
	if err != nil {
		return &d2Result{
			Title:       title,
			Source:      source,
			Layout:      layout,
			Sketch:      sketch,
			LintItems:   []lintItem{},
			RenderError: err.Error(),
		}
	}
	defer os.RemoveAll(tmpDir)

	d2Path := filepath.Join(tmpDir, "diagram.d2")
	svgPath := filepath.Join(tmpDir, "diagram.svg")
	if err := os.WriteFile(d2Path, []byte(source), 0600); err != nil {
		return &d2Result{
			Title:       title,
			Source:      source,
			Layout:      layout,
			Sketch:      sketch,
			LintItems:   []lintItem{},
			RenderError: err.Error(),
		}
	}

	lintOut, lintErr, lintCode := runVizctl("lint-d2", d2Path, "--format", "json")
	lintRaw := joinOutput(lintOut, lintErr)
	lintOK, items := parseMultiFileLint(lintOut, lintRaw, lintCode)

	renderArgs := []string{"render-d2", d2Path, "-o", svgPath, "--layout", layout}
	if sketch {
		renderArgs = append(renderArgs, "--sketch")
	}
	renderArgs = append(renderArgs, "--no-lint", "--no-leak-check")
	rOut, rErr, rCode := runVizctl(renderArgs...)
	if rCode != 0 {
		return &d2Result{
			Title:       title,
			Source:      source,
			Layout:      layout,
			Sketch:      sketch,
			LintOK:      lintOK,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: cmp.Or(strings.TrimSpace(rErr), strings.TrimSpace(rOut), "render-d2 failed"),
		}
	}

	svgBytes, err := os.ReadFile(svgPath)
	if err != nil {
		return &d2Result{
			Title:       title,
			Source:      source,
			Layout:      layout,
			Sketch:      sketch,
			LintOK:      lintOK,
			LintRaw:     lintRaw,
			LintItems:   items,
			RenderError: err.Error(),
		}
	}

	return &d2Result{
		Title:     title,
		Source:    source,
		Layout:    layout,
		Sketch:    sketch,
		SVG:       string(svgBytes),
		LintOK:    lintOK,
		LintRaw:   lintRaw,
		LintItems: items,
	}
}

func parseMultiFileLint(stdout, raw string, exitCode int) (bool, []lintItem) {
	items := []lintItem{}
	lintOK := exitCode == 0
	var parsed vizctlMultiFileLintJSON
	if err := json.Unmarshal([]byte(stdout), &parsed); err == nil {
		lintOK = parsed.OK
		if len(parsed.Files) > 0 {
			f := parsed.Files[0]
			for _, rawItem := range f.Failures {
				items = append(items, parseRawLintItem(rawItem, "FAIL"))
			}
			for _, rawItem := range f.Warnings {
				items = append(items, parseRawLintItem(rawItem, "WARN"))
			}
		}
	} else if exitCode != 0 && raw != "" {
		items = append(items, lintItem{Level: "FAIL", Message: raw})
	}
	return lintOK, items
}

func parseRawLintItem(raw json.RawMessage, defaultLevel string) lintItem {
	var asStr string
	if err := json.Unmarshal(raw, &asStr); err == nil {
		code, text := splitRuleMessage(asStr)
		return lintItem{Level: defaultLevel, Code: code, Message: text}
	}
	var asObj struct {
		Rule     string `json:"rule"`
		Code     string `json:"code"`
		Severity string `json:"severity"`
		Level    string `json:"level"`
		Message  string `json:"message"`
	}
	if err := json.Unmarshal(raw, &asObj); err == nil {
		level := strings.ToUpper(cmp.Or(asObj.Severity, asObj.Level, defaultLevel))
		if level != "FAIL" && level != "WARN" {
			level = defaultLevel
		}
		return lintItem{
			Level:   level,
			Code:    cmp.Or(asObj.Rule, asObj.Code),
			Message: strings.TrimSpace(asObj.Message),
		}
	}
	return lintItem{Level: defaultLevel, Message: strings.TrimSpace(string(raw))}
}

func extractExcalidrawTitle(sceneJSON, fallback string) string {
	var doc struct {
		Elements []struct {
			Type        string `json:"type"`
			Text        string `json:"text"`
			ContainerID any    `json:"containerId"`
			IsDeleted   bool   `json:"isDeleted"`
		} `json:"elements"`
	}
	if err := json.Unmarshal([]byte(sceneJSON), &doc); err == nil {
		for _, el := range doc.Elements {
			if el.IsDeleted || el.Type != "text" || el.ContainerID != nil {
				continue
			}
			firstLine, _, _ := strings.Cut(strings.TrimSpace(el.Text), "\n")
			if firstLine != "" {
				return firstLine
			}
		}
	}
	return fallback
}

func extractD2Title(source, fallback string) string {
	for line := range strings.SplitSeq(source, "\n") {
		trimmed := strings.TrimSpace(line)
		if rest, ok := strings.CutPrefix(trimmed, "title:"); ok {
			t := strings.TrimSpace(rest)
			t = strings.Trim(t, `"'`)
			if t != "" {
				return t
			}
		}
	}
	return fallback
}

func joinOutput(stdout, stderr string) string {
	out := strings.TrimSpace(stdout)
	errStr := strings.TrimSpace(stderr)
	if out == "" {
		return errStr
	}
	if errStr == "" {
		return out
	}
	return out + "\n" + errStr
}

func splitRuleMessage(s string) (code, msg string) {
	trimmed := strings.TrimSpace(s)
	head, rest, ok := strings.Cut(trimmed, " ")
	if ok && len(head) >= 2 && (head[0] == 'L' || head[0] == 'E' || head[0] == 'D') && head[1] >= '0' && head[1] <= '9' {
		return strings.TrimSuffix(head, ":"), strings.TrimSpace(rest)
	}
	return "", trimmed
}

func handleToolCall(name string, args map[string]any) map[string]any {
	if args == nil {
		args = map[string]any{}
	}
	requestedProfile, _ := args["profile"].(string)
	tokens, activeProfile := loadTokens(requestedProfile)
	availableProfiles := ensureProfileListed(listAvailableProfiles(), activeProfile)
	ver := vizctlVersion()

	switch name {
	case "preview_palette":
		pal := validatePalette(args, tokens)
		payload := labPayload{
			ActiveTab:         "palette",
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			Palette:           pal,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": pal.Summary + "\n" + pal.Raw}},
			"structuredContent": payload,
		}

	case "validate_palette_app":
		pal := validatePalette(args, tokens)
		payload := labPayload{
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Palette:           pal,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": pal.Summary}},
			"structuredContent": payload,
		}

	case "preview_chart":
		ch := renderChart(args)
		payload := labPayload{
			ActiveTab:         "chart",
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			Chart:             ch,
		}
		text := fmt.Sprintf("Chart rendered: %s (light %d B, dark %d B, lint ok: %v)", ch.Title, len(ch.LightSVG), len(ch.DarkSVG), ch.LintOK)
		if ch.RenderError != "" {
			text = "Chart render error: " + ch.RenderError
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": text}},
			"structuredContent": payload,
		}

	case "render_chart_app":
		ch := renderChart(args)
		payload := labPayload{
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Chart:             ch,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": ch.Title}},
			"structuredContent": payload,
		}

	case "preview_excalidraw":
		ex := renderExcalidraw(args)
		payload := labPayload{
			ActiveTab:         "excalidraw",
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			Excalidraw:        ex,
		}
		text := fmt.Sprintf("Excalidraw rendered: %s (%d B, strict: %v, lint ok: %v)", ex.Title, len(ex.SVG), ex.Strict, ex.LintOK)
		if ex.RenderError != "" {
			text = "Excalidraw render error: " + ex.RenderError
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": text}},
			"structuredContent": payload,
		}

	case "render_excalidraw_app":
		ex := renderExcalidraw(args)
		payload := labPayload{
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Excalidraw:        ex,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": ex.Title}},
			"structuredContent": payload,
		}

	case "preview_d2":
		d2Res := renderD2(args)
		payload := labPayload{
			ActiveTab:         "d2",
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			D2:                d2Res,
		}
		text := fmt.Sprintf("D2 rendered: %s (%d B, layout: %s, sketch: %v, lint ok: %v)", d2Res.Title, len(d2Res.SVG), d2Res.Layout, d2Res.Sketch, d2Res.LintOK)
		if d2Res.RenderError != "" {
			text = "D2 render error: " + d2Res.RenderError
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": text}},
			"structuredContent": payload,
		}

	case "render_d2_app":
		d2Res := renderD2(args)
		payload := labPayload{
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			D2:                d2Res,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": d2Res.Title}},
			"structuredContent": payload,
		}

	case "select_profile_app":
		pal := validatePalette(map[string]any{}, tokens)
		chartArgs := map[string]any{"profile": activeProfile}
		if spec, ok := args["spec"].(string); ok && strings.TrimSpace(spec) != "" {
			chartArgs["spec"] = spec
		}
		ch := renderChart(chartArgs)
		payload := labPayload{
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			Palette:           pal,
			Chart:             ch,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": fmt.Sprintf("Switched profile to %s", activeProfile)}},
			"structuredContent": payload,
		}

	case "open_vizctl":
		pal := validatePalette(args, tokens)
		chartArgs := map[string]any{"profile": activeProfile}
		if spec, ok := args["spec"].(string); ok && strings.TrimSpace(spec) != "" {
			chartArgs["spec"] = spec
		}
		ch := renderChart(chartArgs)
		payload := labPayload{
			ActiveTab:         "palette",
			ActiveProfile:     activeProfile,
			AvailableProfiles: availableProfiles,
			VizctlVersion:     ver,
			Tokens:            tokens,
			Palette:           pal,
			Chart:             ch,
		}
		return map[string]any{
			"content":           []map[string]any{{"type": "text", "text": "vizctl UI opened.\n" + pal.Summary}},
			"structuredContent": payload,
		}

	default:
		return map[string]any{
			"isError": true,
			"content": []map[string]any{{"type": "text", "text": "unknown tool: " + name}},
		}
	}
}
