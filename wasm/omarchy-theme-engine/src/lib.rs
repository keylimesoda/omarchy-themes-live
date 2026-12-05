use std::collections::BTreeMap;
use std::slice;

static mut LAST_RESULT_LEN: usize = 0;

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(len);
    let ptr = buf.as_mut_ptr();
    std::mem::forget(buf);
    ptr
}

#[no_mangle]
pub extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() || len == 0 {
        return;
    }
    unsafe {
        let _ = Vec::from_raw_parts(ptr, len, len);
    }
}

#[no_mangle]
pub extern "C" fn last_result_len() -> usize {
    unsafe { LAST_RESULT_LEN }
}

/// Accepts a raw delimiter-packed bundle of theme files:
/// Sections are separated by `\x1e<name>\n<content>` (ASCII Record Separator 0x1E).
/// Supported sections: `colors`, `shell`, `hyprland`, `btop`, `chromium`, `alacritty`.
/// Returns a pointer to a UTF-8 JSON string (length readable via `last_result_len()`).
#[no_mangle]
pub extern "C" fn compile_theme(ptr: *const u8, len: usize) -> *mut u8 {
    let input = unsafe {
        if ptr.is_null() || len == 0 {
            ""
        } else {
            std::str::from_utf8(slice::from_raw_parts(ptr, len)).unwrap_or("")
        }
    };

    let json = compile_bundle(input);
    let mut bytes = json.into_bytes();
    bytes.shrink_to_fit();
    let out_len = bytes.len();
    let out_ptr = bytes.as_mut_ptr();
    std::mem::forget(bytes);
    unsafe {
        LAST_RESULT_LEN = out_len;
    }
    out_ptr
}

fn compile_bundle(raw: &str) -> String {
    let mut sections: BTreeMap<&str, &str> = BTreeMap::new();
    for part in raw.split('\x1e') {
        if part.is_empty() {
            continue;
        }
        if let Some(nl) = part.find('\n') {
            let name = part[..nl].trim();
            let body = &part[nl + 1..];
            sections.insert(name, body);
        }
    }

    let colors_raw = sections.get("colors").copied().unwrap_or("");
    let alacritty_raw = sections.get("alacritty").copied().unwrap_or("");
    let shell_raw = sections.get("shell").copied().unwrap_or("");
    let hyprland_raw = sections.get("hyprland").copied().unwrap_or("");
    let btop_raw = sections.get("btop").copied().unwrap_or("");
    let chromium_raw = sections.get("chromium").copied().unwrap_or("");

    let mut kv = parse_flat_toml(colors_raw);
    if kv.is_empty() && !alacritty_raw.is_empty() {
        kv = parse_alacritty_fallback(alacritty_raw);
    }

    let get_hex = |keys: &[&str], fallback: &str| -> String {
        for k in keys {
            if let Some(v) = kv.get(*k) {
                if let Some(hex) = normalize_hex(v) {
                    return hex;
                }
            }
        }
        fallback.to_string()
    };

    let background = get_hex(&["background", "color0"], "#101315");
    let foreground = get_hex(&["foreground", "color7"], "#cacccc");
    let bg_lum = relative_luminance(&background);
    let declared_mode = kv.get("mode").map(|s| s.to_ascii_lowercase());
    let is_light = match declared_mode.as_deref() {
        Some("light") => true,
        Some("dark") => false,
        _ => bg_lum > 0.36,
    };
    let mode = if is_light { "light" } else { "dark" };

    let accent = get_hex(&["accent", "color4", "blue"], "#7aa2f7");
    let red = get_hex(&["red", "color1"], "#f7768e");
    let green = get_hex(&["green", "color2"], "#9ece6a");
    let yellow = get_hex(&["yellow", "color3"], "#e0af68");
    let blue = get_hex(&["blue", "color4"], &accent);
    let magenta = get_hex(&["magenta", "color5"], "#bb9af7");
    let cyan = get_hex(&["cyan", "color6"], "#7dcfff");
    let orange = get_hex(&["orange"], &yellow);
    let brown = get_hex(&["brown"], &orange);

    let muted_default = mix_hex(&background, &foreground, if is_light { 0.45 } else { 0.42 });
    let muted = get_hex(&["muted", "color8"], &muted_default);

    let selection_default = mix_hex(&background, &accent, if is_light { 0.20 } else { 0.24 });
    let selection = get_hex(&["selection", "selection_background"], &selection_default);

    let dark_bg_default = if is_light {
        mix_hex(&background, "#000000", 0.04)
    } else {
        mix_hex(&background, "#000000", 0.22)
    };
    let darker_bg_default = if is_light {
        mix_hex(&background, "#000000", 0.09)
    } else {
        mix_hex(&background, "#000000", 0.42)
    };
    let lighter_bg_default = if is_light {
        mix_hex(&background, "#ffffff", 0.45)
    } else {
        mix_hex(&background, "#ffffff", 0.08)
    };

    let dark_background = get_hex(&["dark_background"], &dark_bg_default);
    let darker_background = get_hex(&["darker_background"], &darker_bg_default);
    let lighter_background = get_hex(&["lighter_background"], &lighter_bg_default);

    let dark_fg_default = mix_hex(&foreground, &background, 0.35);
    let light_fg_default = mix_hex(&foreground, if is_light { "#000000" } else { "#ffffff" }, 0.14);
    let bright_fg_default = mix_hex(&foreground, if is_light { "#000000" } else { "#ffffff" }, 0.30);

    let dark_foreground = get_hex(&["dark_foreground"], &dark_fg_default);
    let light_foreground = get_hex(&["light_foreground"], &light_fg_default);
    let bright_foreground = get_hex(&["bright_foreground", "color15"], &bright_fg_default);

    let bright_red = get_hex(&["bright_red", "color9"], &mix_hex(&red, "#ffffff", 0.18));
    let bright_green = get_hex(&["bright_green", "color10"], &mix_hex(&green, "#ffffff", 0.18));
    let bright_yellow = get_hex(&["bright_yellow", "color11"], &mix_hex(&yellow, "#ffffff", 0.18));
    let bright_blue = get_hex(&["bright_blue", "color12"], &mix_hex(&blue, "#ffffff", 0.18));
    let bright_magenta = get_hex(&["bright_magenta", "color13"], &mix_hex(&magenta, "#ffffff", 0.18));
    let bright_cyan = get_hex(&["bright_cyan", "color14"], &mix_hex(&cyan, "#ffffff", 0.18));

    let ansi = [
        get_hex(&["color0", "dark_background"], &dark_background),
        red.clone(),
        green.clone(),
        yellow.clone(),
        blue.clone(),
        magenta.clone(),
        cyan.clone(),
        get_hex(&["color7"], &foreground),
        muted.clone(),
        bright_red.clone(),
        bright_green.clone(),
        bright_yellow.clone(),
        bright_blue.clone(),
        bright_magenta.clone(),
        bright_cyan.clone(),
        bright_foreground.clone(),
    ];

    let active_tab_bg = get_hex(&["active_tab_background"], &accent);
    let active_border_color = get_hex(
        &["active_border_color", "hyprland_active_border"],
        &accent,
    );
    let inactive_border_default = mix_hex(&background, &foreground, 0.22);
    let inactive_border_color = get_hex(&["hyprland_inactive_border"], &inactive_border_default);

    // Parse shell.toml (exact Color.qml section.key rules)
    let shell_kv = parse_sectioned_toml(shell_raw);
    let resolve_role = |val: &str, fallback: &str| -> String {
        let mut cur = first_color_token(val);
        for _ in 0..5 {
            let lower = cur.to_ascii_lowercase();
            if let Some(next) = shell_kv.get(&lower) {
                let next_tok = first_color_token(next);
                if next_tok == cur {
                    break;
                }
                cur = next_tok;
            } else {
                break;
            }
        }
        match cur.to_ascii_lowercase().as_str() {
            "foreground" | "text" => foreground.clone(),
            "accent" => accent.clone(),
            "urgent" => red.clone(),
            "warning" => yellow.clone(),
            "muted" => muted.clone(),
            "background" => background.clone(),
            "transparent" => "transparent".to_string(),
            other => {
                if let Some(hex) = normalize_hex(other) {
                    hex
                } else if let Some(rgb) = parse_hypr_color_to_css(other) {
                    rgb
                } else {
                    fallback.to_string()
                }
            }
        }
    };

    let pick_shell_color = |key: &str, fallback: &str| -> String {
        match shell_kv.get(key) {
            Some(v) => resolve_role(v, fallback),
            None => fallback.to_string(),
        }
    };
    let pick_shell_alpha = |key: &str, fallback: f64| -> f64 {
        shell_kv
            .get(key)
            .and_then(|v| v.parse::<f64>().ok())
            .map(|n| n.clamp(0.0, 1.0))
            .unwrap_or(fallback)
    };
    let pick_shell_num = |key: &str, fallback: f64| -> f64 {
        shell_kv
            .get(key)
            .and_then(|v| v.parse::<f64>().ok())
            .unwrap_or(fallback)
    };

    let bar_bg = pick_shell_color("bar.background", &background);
    let bar_bg_alpha = pick_shell_alpha("bar.background-alpha", 0.94);
    let bar_text = pick_shell_color("bar.text", &foreground);
    let bar_active = pick_shell_color("bar.active", &red);
    let bar_height = pick_shell_num("bar.size-horizontal", 26.0).clamp(22.0, 40.0);

    let popup_bg = pick_shell_color("popups.background", &background);
    let popup_bg_alpha = pick_shell_alpha("popups.background-alpha", 0.96);
    let popup_text = pick_shell_color("popups.text", &foreground);
    let popup_border = pick_shell_color("popups.border", &accent);

    let menu_bg = pick_shell_color("menu.background", &background);
    let menu_bg_alpha = pick_shell_alpha("menu.background-alpha", 0.96);
    let menu_text = pick_shell_color("menu.text", &foreground);
    let menu_border = pick_shell_color("menu.border", &foreground);
    let menu_selected_text = pick_shell_color("menu.selected-text", &accent);

    let notif_bg = pick_shell_color("notifications.background", &background);
    let notif_text = pick_shell_color("notifications.text", &foreground);
    let notif_border = pick_shell_color("notifications.border", &accent);

    let lock_bg = pick_shell_color("lock.background", &background);
    let lock_bg_alpha = pick_shell_alpha("lock.background-alpha", 0.80);
    let lock_text = pick_shell_color("lock.text", &foreground);
    let lock_border = pick_shell_color("lock.border-active", &accent);

    // Parse hyprland.lua overrides (active border, inactive border, shadows, rounding, gaps)
    let hypr = parse_hyprland_lua(
        hyprland_raw,
        &active_border_color,
        &inactive_border_color,
    );

    // Parse btop.theme overrides
    let btop_kv = parse_btop_theme(btop_raw);
    let btop_pick = |key: &str, fallback: &str| -> String {
        btop_kv
            .get(key)
            .and_then(|v| normalize_hex(v))
            .unwrap_or_else(|| fallback.to_string())
    };

    // Parse chromium.theme (R,G,B)
    let chromium_accent = parse_chromium_rgb(chromium_raw).unwrap_or_else(|| active_tab_bg.clone());

    let fg_contrast = contrast_ratio(&foreground, &background);
    let accent_contrast = contrast_ratio(&accent, &background);
    let bar_contrast = contrast_ratio(&bar_text, &bar_bg);

    let mut out = String::with_capacity(4096);
    out.push('{');
    push_str(&mut out, "engine", "rust-wasm", true);
    push_str(&mut out, "mode", mode, false);
    push_num(&mut out, "backgroundLuminance", round3(bg_lum), false);
    push_num(&mut out, "contrastFgBg", round2(fg_contrast), false);
    push_num(&mut out, "contrastAccentBg", round2(accent_contrast), false);
    push_num(&mut out, "contrastBar", round2(bar_contrast), false);

    // Palette
    out.push_str(",\"palette\":{");
    push_str(&mut out, "background", &background, true);
    push_str(&mut out, "darkBackground", &dark_background, false);
    push_str(&mut out, "darkerBackground", &darker_background, false);
    push_str(&mut out, "lighterBackground", &lighter_background, false);
    push_str(&mut out, "foreground", &foreground, false);
    push_str(&mut out, "darkForeground", &dark_foreground, false);
    push_str(&mut out, "lightForeground", &light_foreground, false);
    push_str(&mut out, "brightForeground", &bright_foreground, false);
    push_str(&mut out, "accent", &accent, false);
    push_str(&mut out, "selection", &selection, false);
    push_str(&mut out, "muted", &muted, false);
    push_str(&mut out, "red", &red, false);
    push_str(&mut out, "yellow", &yellow, false);
    push_str(&mut out, "orange", &orange, false);
    push_str(&mut out, "green", &green, false);
    push_str(&mut out, "cyan", &cyan, false);
    push_str(&mut out, "blue", &blue, false);
    push_str(&mut out, "magenta", &magenta, false);
    push_str(&mut out, "brown", &brown, false);
    push_str(&mut out, "brightRed", &bright_red, false);
    push_str(&mut out, "brightYellow", &bright_yellow, false);
    push_str(&mut out, "brightGreen", &bright_green, false);
    push_str(&mut out, "brightCyan", &bright_cyan, false);
    push_str(&mut out, "brightBlue", &bright_blue, false);
    push_str(&mut out, "brightMagenta", &bright_magenta, false);
    push_str(&mut out, "activeTabBackground", &active_tab_bg, false);
    push_str(&mut out, "chromiumTheme", &chromium_accent, false);
    out.push_str(",\"ansi\":[");
    for (i, c) in ansi.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        out.push('"');
        out.push_str(c);
        out.push('"');
    }
    out.push_str("]}");

    // Quattro Shell surfaces
    out.push_str(",\"shell\":{");
    push_str(&mut out, "barBg", &hex_with_alpha(&bar_bg, bar_bg_alpha), true);
    push_str(&mut out, "barBgSolid", &bar_bg, false);
    push_str(&mut out, "barText", &bar_text, false);
    push_str(&mut out, "barActive", &bar_active, false);
    push_num(&mut out, "barHeight", bar_height, false);
    push_str(&mut out, "popupBg", &hex_with_alpha(&popup_bg, popup_bg_alpha), false);
    push_str(&mut out, "popupText", &popup_text, false);
    push_str(&mut out, "popupBorder", &popup_border, false);
    push_str(&mut out, "menuBg", &hex_with_alpha(&menu_bg, menu_bg_alpha), false);
    push_str(&mut out, "menuText", &menu_text, false);
    push_str(&mut out, "menuBorder", &menu_border, false);
    push_str(&mut out, "menuSelectedText", &menu_selected_text, false);
    push_str(&mut out, "notifBg", &notif_bg, false);
    push_str(&mut out, "notifText", &notif_text, false);
    push_str(&mut out, "notifBorder", &notif_border, false);
    push_str(&mut out, "lockBg", &hex_with_alpha(&lock_bg, lock_bg_alpha), false);
    push_str(&mut out, "lockText", &lock_text, false);
    push_str(&mut out, "lockBorder", &lock_border, false);
    out.push('}');

    // Hyprland window chrome
    out.push_str(",\"hyprland\":{");
    push_str(&mut out, "activeBorder", &hypr.active_border, true);
    push_str(&mut out, "inactiveBorder", &hypr.inactive_border, false);
    push_bool(&mut out, "shadowEnabled", hypr.shadow_enabled, false);
    push_num(&mut out, "shadowRange", hypr.shadow_range, false);
    push_str(&mut out, "shadowColor", &hypr.shadow_color, false);
    push_num(&mut out, "rounding", hypr.rounding, false);
    push_num(&mut out, "borderSize", hypr.border_size, false);
    push_num(&mut out, "gapsIn", hypr.gaps_in, false);
    push_num(&mut out, "gapsOut", hypr.gaps_out, false);
    out.push('}');

    // btop theme
    out.push_str(",\"btop\":{");
    push_str(&mut out, "mainBg", &btop_pick("main_bg", &background), true);
    push_str(&mut out, "mainFg", &btop_pick("main_fg", &foreground), false);
    push_str(&mut out, "title", &btop_pick("title", &foreground), false);
    push_str(&mut out, "hiFg", &btop_pick("hi_fg", &accent), false);
    push_str(&mut out, "selectedBg", &btop_pick("selected_bg", &selection), false);
    push_str(&mut out, "selectedFg", &btop_pick("selected_fg", &accent), false);
    push_str(&mut out, "inactiveFg", &btop_pick("inactive_fg", &muted), false);
    push_str(&mut out, "cpuBox", &btop_pick("cpu_box", &magenta), false);
    push_str(&mut out, "memBox", &btop_pick("mem_box", &green), false);
    push_str(&mut out, "netBox", &btop_pick("net_box", &red), false);
    push_str(&mut out, "procBox", &btop_pick("proc_box", &accent), false);
    push_str(&mut out, "divLine", &btop_pick("div_line", &muted), false);
    push_str(&mut out, "cpuStart", &btop_pick("cpu_start", &cyan), false);
    push_str(&mut out, "cpuMid", &btop_pick("cpu_mid", &blue), false);
    push_str(&mut out, "cpuEnd", &btop_pick("cpu_end", &magenta), false);
    push_str(&mut out, "usedStart", &btop_pick("used_start", &green), false);
    push_str(&mut out, "usedMid", &btop_pick("used_mid", &cyan), false);
    push_str(&mut out, "usedEnd", &btop_pick("used_end", &blue), false);
    push_str(&mut out, "tempStart", &btop_pick("temp_start", &green), false);
    push_str(&mut out, "tempMid", &btop_pick("temp_mid", &yellow), false);
    push_str(&mut out, "tempEnd", &btop_pick("temp_end", &red), false);
    out.push('}');

    out.push('}');
    out
}

struct HyprSpec {
    active_border: String,
    inactive_border: String,
    shadow_enabled: bool,
    shadow_range: f64,
    shadow_color: String,
    rounding: f64,
    border_size: f64,
    gaps_in: f64,
    gaps_out: f64,
}

fn parse_hyprland_lua(raw: &str, fallback_active: &str, fallback_inactive: &str) -> HyprSpec {
    let mut vars: BTreeMap<String, String> = BTreeMap::new();
    let mut active = fallback_active.to_string();
    let mut inactive = fallback_inactive.to_string();
    let mut shadow_enabled = false;
    let mut shadow_range = 8.0;
    let mut shadow_color = hex_with_alpha(fallback_active, 0.35);
    let mut rounding = 0.0;
    let mut border_size = 2.0;
    let mut gaps_in = 5.0;
    let mut gaps_out = 10.0;

    let mut in_shadow = false;
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with("--") {
            continue;
        }
        if trimmed.starts_with("shadow") && trimmed.contains('{') {
            in_shadow = true;
        }
        if in_shadow && trimmed.starts_with('}') {
            in_shadow = false;
        }
        if let Some(rest) = trimmed.strip_prefix("local ") {
            if let Some(eq) = rest.find('=') {
                let name = rest[..eq].trim();
                let val = strip_lua_comment(rest[eq + 1..].trim());
                if let Some(css) = extract_lua_color_value(val) {
                    vars.insert(name.to_string(), css);
                }
            }
        }
        if let Some(eq) = trimmed.find('=') {
            let key = trimmed[..eq].trim();
            let val = strip_lua_comment(trimmed[eq + 1..].trim()).trim_end_matches(',').trim();
            match key {
                "active_border" | "border_active" => {
                    if let Some(v) = vars.get(val) {
                        active = v.clone();
                    } else if let Some(c) = extract_lua_color_value(val) {
                        active = c;
                    }
                }
                "inactive_border" | "border_inactive" => {
                    if let Some(v) = vars.get(val) {
                        inactive = v.clone();
                    } else if let Some(c) = extract_lua_color_value(val) {
                        inactive = c;
                    }
                }
                "enabled" if in_shadow => {
                    shadow_enabled = val == "true";
                }
                "range" if in_shadow => {
                    if let Ok(n) = val.parse::<f64>() {
                        shadow_range = n.clamp(2.0, 32.0);
                    }
                }
                "color" if in_shadow => {
                    if let Some(v) = vars.get(val) {
                        shadow_color = v.clone();
                    } else if let Some(c) = extract_lua_color_value(val) {
                        shadow_color = c;
                    }
                }
                "rounding" => {
                    if let Ok(n) = val.parse::<f64>() {
                        rounding = n.clamp(0.0, 16.0);
                    }
                }
                "border_size" => {
                    if let Ok(n) = val.parse::<f64>() {
                        border_size = n.clamp(1.0, 4.0);
                    }
                }
                "gaps_in" => {
                    if let Ok(n) = val.parse::<f64>() {
                        gaps_in = n.clamp(0.0, 20.0);
                    }
                }
                "gaps_out" => {
                    if let Ok(n) = val.parse::<f64>() {
                        gaps_out = n.clamp(0.0, 28.0);
                    }
                }
                _ => {}
            }
        }
    }

    HyprSpec {
        active_border: active,
        inactive_border: inactive,
        shadow_enabled,
        shadow_range,
        shadow_color,
        rounding,
        border_size,
        gaps_in,
        gaps_out,
    }
}

fn strip_lua_comment(s: &str) -> &str {
    if let Some(idx) = s.find("--") {
        s[..idx].trim()
    } else {
        s.trim()
    }
}

fn extract_lua_color_value(val: &str) -> Option<String> {
    // Handle table gradient: { colors = { "rgba(...)", "rgba(...)" }, angle = 45 }
    if val.contains("colors") && val.contains('{') {
        let mut stops = Vec::new();
        let mut cursor = val;
        while let Some(start) = cursor.find('"') {
            let rest = &cursor[start + 1..];
            if let Some(end) = rest.find('"') {
                let tok = &rest[..end];
                if let Some(c) = parse_hypr_color_to_css(tok) {
                    stops.push(c);
                }
                cursor = &rest[end + 1..];
            } else {
                break;
            }
        }
        if stops.len() >= 2 {
            return Some(format!("linear-gradient(45deg, {}, {})", stops[0], stops[1]));
        } else if stops.len() == 1 {
            return Some(stops[0].clone());
        }
    }
    let unquoted = val.trim_matches(|c| c == '"' || c == '\'' || c == ',');
    parse_hypr_color_to_css(unquoted).or_else(|| normalize_hex(unquoted))
}

fn parse_hypr_color_to_css(token: &str) -> Option<String> {
    let t = token.trim();
    if let Some(inner) = t.strip_prefix("rgb(").and_then(|s| s.strip_suffix(')')) {
        let h = inner.trim().trim_start_matches('#');
        if h.len() == 6 && h.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(format!("#{}", h.to_ascii_lowercase()));
        }
    }
    if let Some(inner) = t.strip_prefix("rgba(").and_then(|s| s.strip_suffix(')')) {
        let h = inner.trim().trim_start_matches('#');
        if h.len() == 8 && h.chars().all(|c| c.is_ascii_hexdigit()) {
            let r = u8::from_str_radix(&h[0..2], 16).ok()?;
            let g = u8::from_str_radix(&h[2..4], 16).ok()?;
            let b = u8::from_str_radix(&h[4..6], 16).ok()?;
            let a = u8::from_str_radix(&h[6..8], 16).ok()?;
            return Some(format!("rgba({}, {}, {}, {:.2})", r, g, b, (a as f64) / 255.0));
        }
        if h.len() == 6 && h.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(format!("#{}", h.to_ascii_lowercase()));
        }
    }
    None
}

fn parse_flat_toml(raw: &str) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') || trimmed.starts_with('[') {
            continue;
        }
        if let Some(eq) = trimmed.find('=') {
            let key = trimmed[..eq].trim();
            let val = strip_toml_value(&trimmed[eq + 1..]);
            if !key.is_empty() && !val.is_empty() {
                map.insert(key.to_string(), val);
            }
        }
    }
    map
}

fn parse_sectioned_toml(raw: &str) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    let mut section = String::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if trimmed.starts_with('[') {
            if let Some(end) = trimmed.find(']') {
                section = trimmed[1..end].trim().to_string();
                continue;
            }
        }
        if section.is_empty() {
            continue;
        }
        if let Some(eq) = trimmed.find('=') {
            let key = trimmed[..eq].trim();
            let val = strip_toml_value(&trimmed[eq + 1..]);
            if !key.is_empty() && !val.is_empty() {
                map.insert(format!("{}.{}", section, key), val);
            }
        }
    }
    map
}

fn parse_alacritty_fallback(raw: &str) -> BTreeMap<String, String> {
    let sectioned = parse_sectioned_toml(raw);
    let mut out = BTreeMap::new();
    let mappings = [
        ("colors.primary.background", "background"),
        ("colors.primary.foreground", "foreground"),
        ("colors.normal.black", "color0"),
        ("colors.normal.red", "red"),
        ("colors.normal.green", "green"),
        ("colors.normal.yellow", "yellow"),
        ("colors.normal.blue", "blue"),
        ("colors.normal.magenta", "magenta"),
        ("colors.normal.cyan", "cyan"),
        ("colors.normal.white", "color7"),
        ("colors.bright.black", "muted"),
        ("colors.bright.red", "bright_red"),
        ("colors.bright.green", "bright_green"),
        ("colors.bright.yellow", "bright_yellow"),
        ("colors.bright.blue", "bright_blue"),
        ("colors.bright.magenta", "bright_magenta"),
        ("colors.bright.cyan", "bright_cyan"),
        ("colors.bright.white", "bright_foreground"),
    ];
    for (src, dst) in mappings {
        if let Some(v) = sectioned.get(src) {
            out.insert(dst.to_string(), v.clone());
        }
    }
    if let Some(b) = out.get("blue").cloned() {
        out.entry("accent".to_string()).or_insert(b);
    }
    out
}

fn parse_btop_theme(raw: &str) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for line in raw.lines() {
        let t = line.trim();
        if let Some(rest) = t.strip_prefix("theme[") {
            if let Some(close) = rest.find(']') {
                let key = rest[..close].trim();
                let after = rest[close + 1..].trim();
                if let Some(eq) = after.strip_prefix('=') {
                    let val = strip_toml_value(eq);
                    if !val.is_empty() {
                        map.insert(key.to_string(), val);
                    }
                }
            }
        }
    }
    map
}

fn parse_chromium_rgb(raw: &str) -> Option<String> {
    let line = raw.trim();
    let parts: Vec<&str> = line.split(',').map(|s| s.trim()).collect();
    if parts.len() == 3 {
        let r = parts[0].parse::<u8>().ok()?;
        let g = parts[1].parse::<u8>().ok()?;
        let b = parts[2].parse::<u8>().ok()?;
        return Some(format!("#{:02x}{:02x}{:02x}", r, g, b));
    }
    None
}

fn strip_toml_value(raw: &str) -> String {
    let t = raw.trim();
    if t.starts_with('"') {
        if let Some(end) = t[1..].find('"') {
            return t[1..1 + end].to_string();
        }
    }
    if t.starts_with('\'') {
        if let Some(end) = t[1..].find('\'') {
            return t[1..1 + end].to_string();
        }
    }
    match t.find('#') {
        Some(0) => {
            // Bare hex literal like #123456
            t.split_whitespace().next().unwrap_or("").to_string()
        }
        Some(idx) => t[..idx].trim().to_string(),
        None => t.to_string(),
    }
}

fn first_color_token(val: &str) -> String {
    for tok in val.split_whitespace() {
        if tok.ends_with("deg") {
            continue;
        }
        return tok.to_string();
    }
    val.trim().to_string()
}

fn normalize_hex(s: &str) -> Option<String> {
    let t = s.trim();
    let hex = if let Some(h) = t.strip_prefix('#') {
        h
    } else if let Some(h) = t.strip_prefix("0x").or_else(|| t.strip_prefix("0X")) {
        h
    } else {
        return None;
    };
    if hex.len() == 6 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(format!("#{}", hex.to_ascii_lowercase()))
    } else if hex.len() == 3 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        let mut expanded = String::with_capacity(7);
        expanded.push('#');
        for ch in hex.chars() {
            let l = ch.to_ascii_lowercase();
            expanded.push(l);
            expanded.push(l);
        }
        Some(expanded)
    } else {
        None
    }
}

fn parse_rgb(hex: &str) -> (u8, u8, u8) {
    let h = hex.trim_start_matches('#');
    if h.len() >= 6 {
        let r = u8::from_str_radix(&h[0..2], 16).unwrap_or(16);
        let g = u8::from_str_radix(&h[2..4], 16).unwrap_or(19);
        let b = u8::from_str_radix(&h[4..6], 16).unwrap_or(21);
        return (r, g, b);
    }
    (16, 19, 21)
}

fn mix_hex(a: &str, b: &str, t: f64) -> String {
    let (ar, ag, ab) = parse_rgb(a);
    let (br, bg, bb) = parse_rgb(b);
    let r = (ar as f64 * (1.0 - t) + br as f64 * t).round().clamp(0.0, 255.0) as u8;
    let g = (ag as f64 * (1.0 - t) + bg as f64 * t).round().clamp(0.0, 255.0) as u8;
    let bl = (ab as f64 * (1.0 - t) + bb as f64 * t).round().clamp(0.0, 255.0) as u8;
    format!("#{:02x}{:02x}{:02x}", r, g, bl)
}

fn hex_with_alpha(color: &str, alpha: f64) -> String {
    if color == "transparent" {
        return "transparent".to_string();
    }
    if color.starts_with("rgba(") {
        return color.to_string();
    }
    let (r, g, b) = parse_rgb(color);
    format!("rgba({}, {}, {}, {:.2})", r, g, b, alpha.clamp(0.0, 1.0))
}

fn srgb_channel(c: u8) -> f64 {
    let s = (c as f64) / 255.0;
    if s <= 0.03928 {
        s / 12.92
    } else {
        ((s + 0.055) / 1.055).powf(2.4)
    }
}

fn relative_luminance(hex: &str) -> f64 {
    let (r, g, b) = parse_rgb(hex);
    0.2126 * srgb_channel(r) + 0.7152 * srgb_channel(g) + 0.0722 * srgb_channel(b)
}

fn contrast_ratio(a: &str, b: &str) -> f64 {
    let la = relative_luminance(a);
    let lb = relative_luminance(b);
    let (hi, lo) = if la > lb { (la, lb) } else { (lb, la) };
    (hi + 0.05) / (lo + 0.05)
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

fn round3(v: f64) -> f64 {
    (v * 1000.0).round() / 1000.0
}

fn escape_json(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {}
            c => out.push(c),
        }
    }
    out
}

fn push_str(out: &mut String, key: &str, val: &str, first: bool) {
    if !first {
        out.push(',');
    }
    out.push('"');
    out.push_str(key);
    out.push_str("\":\"");
    out.push_str(&escape_json(val));
    out.push('"');
}

fn push_num(out: &mut String, key: &str, val: f64, first: bool) {
    if !first {
        out.push(',');
    }
    out.push('"');
    out.push_str(key);
    out.push_str("\":");
    out.push_str(&format!("{}", val));
}

fn push_bool(out: &mut String, key: &str, val: bool, first: bool) {
    if !first {
        out.push(',');
    }
    out.push('"');
    out.push_str(key);
    out.push_str("\":");
    out.push_str(if val { "true" } else { "false" });
}
