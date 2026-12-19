package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func callToolJSON(t *testing.T, name string, args map[string]any) (map[string]any, map[string]any) {
	t.Helper()
	params, err := json.Marshal(map[string]any{
		"name":      name,
		"arguments": args,
	})
	if err != nil {
		t.Fatalf("marshal params: %v", err)
	}
	res, rpcErr := handle("tools/call", params)
	if rpcErr != nil {
		t.Fatalf("tools/call %s returned rpcError: %+v", name, rpcErr)
	}
	raw, err := json.Marshal(res)
	if err != nil {
		t.Fatalf("marshal tool result: %v", err)
	}
	var top map[string]any
	if err := json.Unmarshal(raw, &top); err != nil {
		t.Fatalf("unmarshal tool result: %v", err)
	}
	sc, ok := top["structuredContent"].(map[string]any)
	if !ok {
		t.Fatalf("tools/call %s missing structuredContent: %s", name, string(raw))
	}
	return top, sc
}

func assertJSONArrayNotNil(t *testing.T, obj map[string]any, key string) []any {
	t.Helper()
	v, exists := obj[key]
	if !exists {
		t.Fatalf("expected key %q to exist in %+v", key, obj)
	}
	arr, ok := v.([]any)
	if !ok {
		t.Fatalf("expected %q to be a non-nil JSON array, got %T (%v)", key, v, v)
	}
	return arr
}

func TestInitialize(t *testing.T) {
	params := json.RawMessage(`{"protocolVersion":"2025-06-18"}`)
	res, rpcErr := handle("initialize", params)
	if rpcErr != nil {
		t.Fatalf("initialize error: %+v", rpcErr)
	}
	m, ok := res.(map[string]any)
	if !ok {
		t.Fatalf("expected map result, got %T", res)
	}
	if got := m["protocolVersion"]; got != "2025-06-18" {
		t.Fatalf("protocolVersion = %v, want 2025-06-18", got)
	}
	info, ok := m["serverInfo"].(map[string]any)
	if !ok {
		t.Fatalf("missing serverInfo")
	}
	if info["name"] != serverName {
		t.Fatalf("serverInfo.name = %v, want %s", info["name"], serverName)
	}
	if info["version"] != "0.2.0" {
		t.Fatalf("serverInfo.version = %v, want 0.2.0", info["version"])
	}
}

func TestToolsList(t *testing.T) {
	res, rpcErr := handle("tools/list", nil)
	if rpcErr != nil {
		t.Fatalf("tools/list error: %+v", rpcErr)
	}
	raw, err := json.Marshal(res)
	if err != nil {
		t.Fatalf("marshal tools/list: %v", err)
	}
	var parsed struct {
		Tools []struct {
			Name string         `json:"name"`
			Meta map[string]any `json:"_meta"`
		} `json:"tools"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		t.Fatalf("unmarshal tools/list: %v", err)
	}

	byName := make(map[string]map[string]any, len(parsed.Tools))
	for _, tool := range parsed.Tools {
		byName[tool.Name] = tool.Meta
	}

	inlineTools := []string{"preview_palette", "preview_chart", "preview_excalidraw", "preview_d2", "open_vizctl"}
	for _, name := range inlineTools {
		meta, ok := byName[name]
		if !ok {
			t.Fatalf("missing inline tool %q", name)
		}
		ui, _ := meta["ui"].(map[string]any)
		if ui["resourceUri"] != appURI {
			t.Fatalf("tool %q resourceUri = %v, want %s", name, ui["resourceUri"], appURI)
		}
	}

	appTools := []string{"validate_palette_app", "render_chart_app", "render_excalidraw_app", "render_d2_app", "select_profile_app"}
	for _, name := range appTools {
		meta, ok := byName[name]
		if !ok {
			t.Fatalf("missing app-only tool %q", name)
		}
		ui, _ := meta["ui"].(map[string]any)
		vis, _ := ui["visibility"].([]any)
		if len(vis) != 1 || vis[0] != "app" {
			t.Fatalf("tool %q visibility = %v, want [app]", name, vis)
		}
	}
}

func TestListAvailableProfiles(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("XDG_CONFIG_HOME", tmp)

	profilesRoot := filepath.Join(tmp, "vizctl", "profiles")
	mustWrite := func(rel string) {
		t.Helper()
		p := filepath.Join(profilesRoot, rel)
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte("{}"), 0644); err != nil {
			t.Fatal(err)
		}
	}
	mustWrite("zeta/tokens.json")
	mustWrite("alpha/theme.json")
	mustWrite("beta/theme-dark.json")
	mustWrite("default/tokens.json")
	if err := os.MkdirAll(filepath.Join(profilesRoot, "empty-dir"), 0755); err != nil {
		t.Fatal(err)
	}

	got := listAvailableProfiles()
	want := []string{"default", "alpha", "beta", "zeta"}
	if !slices.Equal(got, want) {
		t.Fatalf("listAvailableProfiles() = %v, want %v", got, want)
	}
}

func TestPreviewPalette(t *testing.T) {
	_, sc := callToolJSON(t, "preview_palette", map[string]any{})
	if sc["activeTab"] != "palette" {
		t.Fatalf("activeTab = %v, want palette", sc["activeTab"])
	}
	if prof, _ := sc["activeProfile"].(string); prof == "" {
		t.Fatalf("expected non-empty activeProfile")
	}
	avail := assertJSONArrayNotNil(t, sc, "availableProfiles")
	if !slices.Contains(avail, any("default")) {
		t.Fatalf("availableProfiles %v missing default", avail)
	}
	pal, ok := sc["palette"].(map[string]any)
	if !ok {
		t.Fatalf("missing palette object")
	}
	if pal["kind"] != "palette" {
		t.Fatalf("palette.kind = %v, want palette", pal["kind"])
	}
	colors := assertJSONArrayNotNil(t, pal, "colors")
	if len(colors) < 2 {
		t.Fatalf("expected at least 2 colors, got %v", colors)
	}
	checks := assertJSONArrayNotNil(t, pal, "checks")
	if len(checks) == 0 {
		t.Fatalf("expected non-empty checks")
	}
}

func TestPreviewChart(t *testing.T) {
	_, sc := callToolJSON(t, "preview_chart", map[string]any{"profile": "default"})
	if sc["activeTab"] != "chart" {
		t.Fatalf("activeTab = %v, want chart", sc["activeTab"])
	}
	if sc["activeProfile"] != "default" {
		t.Fatalf("activeProfile = %v, want default", sc["activeProfile"])
	}
	ch, ok := sc["chart"].(map[string]any)
	if !ok {
		t.Fatalf("missing chart object")
	}
	if ch["renderError"] != "" {
		t.Fatalf("unexpected renderError: %v", ch["renderError"])
	}
	if ch["lintOk"] != true {
		t.Fatalf("expected lintOk=true, got %v (items=%v)", ch["lintOk"], ch["lintItems"])
	}
	assertJSONArrayNotNil(t, ch, "lintItems")
	lightSVG, _ := ch["lightSvg"].(string)
	darkSVG, _ := ch["darkSvg"].(string)
	if !strings.Contains(lightSVG, "<svg") || !strings.Contains(darkSVG, "<svg") {
		t.Fatalf("expected valid light and dark SVG, got lengths %d and %d", len(lightSVG), len(darkSVG))
	}
}

func TestPreviewExcalidraw(t *testing.T) {
	_, sc := callToolJSON(t, "preview_excalidraw", map[string]any{})
	if sc["activeTab"] != "excalidraw" {
		t.Fatalf("activeTab = %v, want excalidraw", sc["activeTab"])
	}
	ex, ok := sc["excalidraw"].(map[string]any)
	if !ok {
		t.Fatalf("missing excalidraw object")
	}
	if ex["strict"] != true {
		t.Fatalf("expected default strict=true, got %v", ex["strict"])
	}
	if ex["renderError"] != "" {
		t.Fatalf("unexpected renderError: %v", ex["renderError"])
	}
	if ex["lintOk"] != true {
		t.Fatalf("expected lintOk=true, got %v (items=%v)", ex["lintOk"], ex["lintItems"])
	}
	assertJSONArrayNotNil(t, ex, "lintItems")
	svg, _ := ex["svg"].(string)
	if !strings.Contains(svg, "<svg") {
		t.Fatalf("expected valid SVG, got len=%d", len(svg))
	}

	// Verify file path input and lint item parsing with --strict on a scene missing viewBackgroundColor (E2).
	tmp := t.TempDir()
	sceneFile := filepath.Join(tmp, "warn.excalidraw")
	warnScene := `{"type":"excalidraw","version":2,"elements":[{"id":"r1","type":"rectangle","x":0,"y":0,"width":100,"height":50,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"solid","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"groupIds":[],"frameId":null,"roundness":null,"seed":1,"version":1,"versionNonce":1,"isDeleted":false,"boundElements":null,"updated":1,"link":null,"locked":false}],"appState":{},"files":{}}`
	if err := os.WriteFile(sceneFile, []byte(warnScene), 0644); err != nil {
		t.Fatal(err)
	}
	_, scWarn := callToolJSON(t, "render_excalidraw_app", map[string]any{"scene": sceneFile, "strict": true})
	exWarn := scWarn["excalidraw"].(map[string]any)
	items := assertJSONArrayNotNil(t, exWarn, "lintItems")
	if len(items) == 0 {
		t.Fatalf("expected lint items for scene missing viewBackgroundColor")
	}
	first := items[0].(map[string]any)
	if first["code"] != "E2" {
		t.Fatalf("expected E2 lint code, got %+v", first)
	}
}

func TestPreviewD2(t *testing.T) {
	_, sc := callToolJSON(t, "preview_d2", map[string]any{})
	if sc["activeTab"] != "d2" {
		t.Fatalf("activeTab = %v, want d2", sc["activeTab"])
	}
	d2, ok := sc["d2"].(map[string]any)
	if !ok {
		t.Fatalf("missing d2 object")
	}
	if d2["layout"] != "tala" {
		t.Fatalf("layout = %v, want tala", d2["layout"])
	}
	if d2["sketch"] != false {
		t.Fatalf("sketch = %v, want false", d2["sketch"])
	}
	if d2["renderError"] != "" {
		t.Fatalf("unexpected renderError: %v", d2["renderError"])
	}
	if d2["lintOk"] != true {
		t.Fatalf("expected lintOk=true, got %v (items=%v)", d2["lintOk"], d2["lintItems"])
	}
	assertJSONArrayNotNil(t, d2, "lintItems")
	svg, _ := d2["svg"].(string)
	if !strings.Contains(svg, "<svg") {
		t.Fatalf("expected valid D2 SVG, got len=%d", len(svg))
	}

	// Verify layout/sketch override and D1/D2 lint failure parsing.
	_, scFail := callToolJSON(t, "render_d2_app", map[string]any{
		"source": "a -> b",
		"layout": "elk",
		"sketch": true,
	})
	d2Fail := scFail["d2"].(map[string]any)
	if d2Fail["layout"] != "elk" || d2Fail["sketch"] != true {
		t.Fatalf("expected layout=elk sketch=true, got %v %v", d2Fail["layout"], d2Fail["sketch"])
	}
	if d2Fail["lintOk"] != false {
		t.Fatalf("expected lintOk=false for untitled D2 source")
	}
	items := assertJSONArrayNotNil(t, d2Fail, "lintItems")
	if len(items) < 2 {
		t.Fatalf("expected D1 and D2 lint items, got %v", items)
	}
	first := items[0].(map[string]any)
	if first["level"] != "FAIL" || !strings.HasPrefix(first["code"].(string), "D") {
		t.Fatalf("unexpected first lint item: %+v", first)
	}
}

func TestSelectProfileApp(t *testing.T) {
	_, sc := callToolJSON(t, "select_profile_app", map[string]any{"profile": "default"})
	if sc["activeProfile"] != "default" {
		t.Fatalf("activeProfile = %v, want default", sc["activeProfile"])
	}
	avail := assertJSONArrayNotNil(t, sc, "availableProfiles")
	if !slices.Contains(avail, any("default")) {
		t.Fatalf("availableProfiles %v missing default", avail)
	}
	tokens, ok := sc["tokens"].(map[string]any)
	if !ok || tokens["profile"] != "default" {
		t.Fatalf("tokens.profile = %v, want default", tokens["profile"])
	}
	if _, ok := sc["palette"].(map[string]any); !ok {
		t.Fatalf("missing palette in select_profile_app response")
	}
	ch, ok := sc["chart"].(map[string]any)
	if !ok {
		t.Fatalf("missing chart in select_profile_app response")
	}
	if ch["renderError"] != "" {
		t.Fatalf("unexpected chart renderError: %v", ch["renderError"])
	}
	if lightSVG, _ := ch["lightSvg"].(string); !strings.Contains(lightSVG, "<svg") {
		t.Fatalf("expected valid lightSvg from select_profile_app")
	}
	if ver, _ := sc["vizctlVersion"].(string); ver == "" {
		t.Fatalf("expected non-empty vizctlVersion")
	}
}
