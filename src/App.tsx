import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Columns2, Palette, X } from "lucide-react";
import type {
  BarPopoverId,
  DesktopWindow,
  H2HLayout,
  OverlayModalId,
  ThemeRecord,
  WindowKind,
} from "./types";
import {
  buildInitialCatalog,
  DEFAULT_COMPARE_B_ID,
  DEFAULT_THEME_ID,
  loadRegistryCatalog,
} from "./engine/catalog";
import { compileThemeSync, initThemeWasm } from "./engine/wasmEngine";
import {
  hydrateGitHubTheme,
  loadCustomGitHubRepo,
  loadLocalDroppedFiles,
} from "./engine/githubLoader";
import { DesktopCanvas } from "./components/DesktopCanvas";
import { H2HCompareStage } from "./components/H2HCompareStage";
import { QuickControlDock } from "./components/QuickControlDock";
import { ThemeCatalogDrawer } from "./components/ThemeCatalogDrawer";
import { BackgroundPickerOverlay } from "./components/BackgroundPickerOverlay";
import { InstallPopover } from "./components/InstallPopover";
import { KeybindingsModal, LockScreenOverlay } from "./components/Overlays";

const WINDOW_TITLES: Record<WindowKind, string> = {
  terminal: "ghostty — zsh",
  browser: "Chromium — Omarchy",
  btop: "btop — System Monitor",
  neovim: "nvim — theme",
  about: "About Omarchy",
};

const INITIAL_WINDOWS: DesktopWindow[] = [
  { id: "w-1", kind: "neovim", title: "nvim — colors.toml", workspace: 1, floating: false },
  { id: "w-2", kind: "btop", title: "btop — System Monitor", workspace: 1, floating: false },
  { id: "w-3", kind: "terminal", title: "ghostty — zsh", workspace: 1, floating: false },
  { id: "w-4", kind: "browser", title: "Chromium — Omarchy", workspace: 2, floating: false },
  {
    id: "w-5",
    kind: "about",
    title: "About Omarchy",
    workspace: 3,
    floating: true,
    floatX: 250,
    floatY: 130,
    floatW: 880,
    floatH: 520,
  },
];

export const App: React.FC = () => {
  const [catalog, setCatalog] = useState<ThemeRecord[]>(() => buildInitialCatalog());
  const [registryLoaded, setRegistryLoaded] = useState(false);
  const [wasmReady, setWasmReady] = useState(false);

  const initialRoute = useMemo(() => {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, "")).trim();
    const initial = buildInitialCatalog();
    const fallbackA = initial.some((t) => t.id === DEFAULT_THEME_ID)
      ? DEFAULT_THEME_ID
      : initial[0]?.id || "";
    const fallbackB = initial.some((t) => t.id === DEFAULT_COMPARE_B_ID)
      ? DEFAULT_COMPARE_B_ID
      : initial[1]?.id || fallbackA;

    if (!hash) {
      return {
        themeAId: fallbackA,
        themeBId: fallbackB,
        compare: false,
        pendingGh: null as string | null,
        pendingHash: null as string | null,
      };
    }
    if (hash.startsWith("gh/")) {
      return {
        themeAId: fallbackA,
        themeBId: fallbackB,
        compare: false,
        pendingGh: hash.slice(3),
        pendingHash: null as string | null,
      };
    }
    const vsIdx = hash.indexOf("-vs-");
    if (vsIdx > 0) {
      const slugA = hash.slice(0, vsIdx);
      const slugB = hash.slice(vsIdx + 4);
      const foundA = initial.find((t) => t.slug === slugA || t.id === slugA);
      const foundB = initial.find((t) => t.slug === slugB || t.id === slugB);
      return {
        themeAId: foundA?.id || fallbackA,
        themeBId: foundB?.id || fallbackB,
        compare: true,
        pendingGh: null as string | null,
        pendingHash: !foundA || !foundB ? hash : null,
      };
    }
    const found = initial.find((t) => t.slug === hash || t.id === hash);
    return {
      themeAId: found?.id || fallbackA,
      themeBId: fallbackB,
      compare: false,
      pendingGh: null as string | null,
      pendingHash: found ? null : hash,
    };
  }, []);

  const pendingHashRef = useRef<string | null>(initialRoute.pendingHash);

  const [activeThemeId, setActiveThemeId] = useState<string>(initialRoute.themeAId);
  const [compareMode, setCompareMode] = useState(initialRoute.compare);
  const [compareLayout, setCompareLayout] = useState<H2HLayout>("curtain");
  const [compareThemeBId, setCompareThemeBId] = useState<string>(initialRoute.themeBId);
  const [catalogTarget, setCatalogTarget] = useState<"primary" | "A" | "B">("primary");

  const [bgIndexA, setBgIndexA] = useState(0);
  const [bgIndexB, setBgIndexB] = useState(0);
  const [playIntros, setPlayIntros] = useState(true);
  const [playLoops, setPlayLoops] = useState(true);
  const [introReplayNonce, setIntroReplayNonce] = useState(0);
  const [stageStatus, setStageStatus] = useState<"intro" | "loop" | "still" | "transition">("still");

  // Desktop WM state
  const [showBar, setShowBar] = useState(true);
  const [gapsEnabled, setGapsEnabled] = useState(true);
  const [splitReversed, setSplitReversed] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState(1);
  const [windows, setWindows] = useState<DesktopWindow[]>(INITIAL_WINDOWS);
  const [savedWindows, setSavedWindows] = useState<DesktopWindow[] | null>(null);
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>("w-3");
  const [fullscreenWindowId, setFullscreenWindowId] = useState<string | null>(null);
  const [activePopover, setActivePopover] = useState<BarPopoverId>(null);
  const [activeOverlay, setActiveOverlay] = useState<OverlayModalId>(null);

  const [loadingThemeId, setLoadingThemeId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    const hasHash = window.location.hash.replace(/^#/, "").trim().length > 0;
    if (hasHash) return false;
    try {
      return window.localStorage.getItem("omarchy_playground_welcomed") !== "1";
    } catch {
      return true;
    }
  });

  const dismissWelcome = useCallback(() => {
    setShowWelcome(false);
    try {
      window.localStorage.setItem("omarchy_playground_welcomed", "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const nextWinId = useRef(10);
  const toastTimer = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Boot Rust WebAssembly theme compiler
  useEffect(() => {
    initThemeWasm().then((ok) => {
      if (ok) setWasmReady(true);
    });
  }, []);

  // Load full community theme registry asynchronously so initial desktop paint stays instant
  useEffect(() => {
    let cancelled = false;
    loadRegistryCatalog().then((registryThemes) => {
      if (cancelled) return;
      if (registryThemes.length > 0) {
        setCatalog((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          const merged = [...prev];
          for (const t of registryThemes) {
            if (!seen.has(t.id)) {
              seen.add(t.id);
              merged.push(t);
            }
          }
          return merged;
        });

        const pendingHash = pendingHashRef.current;
        if (pendingHash) {
          pendingHashRef.current = null;
          const allInitial = [...buildInitialCatalog(), ...registryThemes];
          const vsIdx = pendingHash.indexOf("-vs-");
          if (vsIdx > 0) {
            const slugA = pendingHash.slice(0, vsIdx);
            const slugB = pendingHash.slice(vsIdx + 4);
            const foundA = allInitial.find((t) => t.slug === slugA || t.id === slugA);
            const foundB = allInitial.find((t) => t.slug === slugB || t.id === slugB);
            if (foundA) {
              setActiveThemeId(foundA.id);
              setBgIndexA(0);
            }
            if (foundB) {
              setCompareThemeBId(foundB.id);
              setBgIndexB(0);
            }
            setCompareMode(true);
          } else {
            const found = allInitial.find((t) => t.slug === pendingHash || t.id === pendingHash);
            if (found) {
              setActiveThemeId(found.id);
              setBgIndexA(0);
            }
          }
        }
      } else {
        pendingHashRef.current = null;
      }
      setRegistryLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const themeA = useMemo(
    () => catalog.find((t) => t.id === activeThemeId) || catalog[0],
    [catalog, activeThemeId]
  );

  const themeB = useMemo(
    () => catalog.find((t) => t.id === compareThemeBId) || catalog[1] || catalog[0],
    [catalog, compareThemeBId]
  );

  const compiledA = useMemo(
    () => compileThemeSync(`${themeA.id}:${themeA.loaded}:${wasmReady}`, themeA.files),
    [themeA, wasmReady]
  );

  const compiledB = useMemo(
    () => compileThemeSync(`${themeB.id}:${themeB.loaded}:${wasmReady}`, themeB.files),
    [themeB, wasmReady]
  );

  // Sync URL hash to current theme slug, H2H matchup (#a-vs-b), or custom GitHub repo (#gh/owner/repo)
  useEffect(() => {
    if (!themeA) return;
    if (!registryLoaded && pendingHashRef.current) return;
    let nextHash = `#${themeA.slug}`;
    if (compareMode && themeB) {
      nextHash = `#${themeA.slug}-vs-${themeB.slug}`;
    } else if (themeA.source === "custom" && themeA.repoOwner && themeA.repoName) {
      nextHash = `#gh/${themeA.repoOwner}/${themeA.repoName}`;
    }
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
  }, [themeA, themeB, compareMode, registryLoaded]);

  // Respond to manual URL hash edits or browser Back/Forward navigation
  useEffect(() => {
    const onHashChange = () => {
      const hash = decodeURIComponent(window.location.hash.replace(/^#/, "")).trim();
      if (!hash) return;
      const vsIdx = hash.indexOf("-vs-");
      if (vsIdx > 0) {
        const slugA = hash.slice(0, vsIdx);
        const slugB = hash.slice(vsIdx + 4);
        const foundA = catalog.find((t) => t.slug === slugA || t.id === slugA);
        const foundB = catalog.find((t) => t.slug === slugB || t.id === slugB);
        if (foundA) {
          setActiveThemeId(foundA.id);
          setBgIndexA(0);
        }
        if (foundB) {
          setCompareThemeBId(foundB.id);
          setBgIndexB(0);
        }
        setCompareMode(true);
        return;
      }
      const found = catalog.find((t) => t.slug === hash || t.id === hash);
      if (found) {
        setCompareMode(false);
        setActiveThemeId(found.id);
        setBgIndexA(0);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [catalog]);

  // Auto-hydrate deep-linked community themes or #gh/owner/repo URLs on initial load
  useEffect(() => {
    if (initialRoute.pendingGh) {
      showToast(`Loading ${initialRoute.pendingGh} from GitHub...`);
      loadCustomGitHubRepo(initialRoute.pendingGh)
        .then((loaded) => {
          setCatalog((prev) => [loaded, ...prev.filter((t) => t.id !== loaded.id)]);
          setActiveThemeId(loaded.id);
          setBgIndexA(0);
          showToast(`Loaded ${loaded.name} from GitHub`);
        })
        .catch(() => {
          showToast(`Could not load ${initialRoute.pendingGh}`);
        });
      return;
    }
    const hydrateIfNeeded = async (target: ThemeRecord | undefined) => {
      if (!target || target.loaded || target.source !== "registry") return;
      try {
        const resolved = await hydrateGitHubTheme(target);
        setCatalog((prev) => prev.map((t) => (t.id === resolved.id ? resolved : t)));
      } catch {
        // keep stub
      }
    };
    hydrateIfNeeded(themeA);
    if (compareMode) hydrateIfNeeded(themeB);
  }, []);

  const handleCopyShareLink = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(
      compareMode
        ? `Copied H2H link (${themeA.slug} vs ${themeB.slug})`
        : `Copied shareable link (#${themeA.slug})`
    );
  }, [compareMode, themeA.slug, themeB.slug, showToast]);

  const handleCopyText = useCallback(
    (text: string, label: string) => {
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast(`Copied ${label}`);
    },
    [showToast]
  );

  const handleTriggerInstall = useCallback(
    (forceOpen = false) => {
      dismissWelcome();
      if (activeOverlay === "install" && !forceOpen) {
        setActiveOverlay(null);
        return;
      }
      setActiveOverlay("install");
    },
    [activeOverlay, dismissWelcome]
  );

  // Apply root CSS variables for browser chrome (scrollbars, selection, caret)
  useEffect(() => {
    const r = document.documentElement;
    r.style.setProperty("--root-bg", compiledA.palette.background);
    r.style.setProperty("--root-fg", compiledA.palette.foreground);
    r.style.setProperty("--root-accent", compiledA.palette.accent);
    r.style.setProperty("--root-selection", compiledA.palette.selection);
    r.style.setProperty("--root-muted", compiledA.palette.muted);
    r.style.colorScheme = compiledA.mode;
  }, [compiledA]);

  const ensureLoadedAndApply = useCallback(
    async (target: ThemeRecord, slot: "primary" | "A" | "B") => {
      let resolved = target;
      if (!target.loaded && target.source === "registry") {
        setLoadingThemeId(target.id);
        showToast(`Fetching ${target.name} from GitHub...`);
        try {
          resolved = await hydrateGitHubTheme(target);
          setCatalog((prev) => prev.map((t) => (t.id === resolved.id ? resolved : t)));
        } catch {
          showToast(`Could not load ${target.name} from GitHub`);
        } finally {
          setLoadingThemeId(null);
        }
      }

      if (slot === "B") {
        setCompareThemeBId(resolved.id);
        setBgIndexB(0);
      } else {
        setActiveThemeId(resolved.id);
        setBgIndexA(0);
      }
      setActiveOverlay(null);
      dismissWelcome();
      showToast(
        `${resolved.name} · ${resolved.hasIntro ? "MP4 intro" : "slanted reveal"}`
      );
    },
    [showToast]
  );

  // Instant stepping cycles smoothly through loaded themes (builtins + installed + any hydrated community themes)
  const quickCycleList = useMemo(
    () => catalog.filter((t) => t.loaded),
    [catalog]
  );

  const stepTheme = useCallback(
    (slot: "A" | "B", dir: -1 | 1) => {
      if (quickCycleList.length === 0) return;
      const currentId = slot === "B" ? compareThemeBId : activeThemeId;
      const idx = quickCycleList.findIndex((t) => t.id === currentId);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + dir + quickCycleList.length) % quickCycleList.length;
      const next = quickCycleList[nextIdx];
      if (slot === "B") {
        setCompareThemeBId(next.id);
        setBgIndexB(0);
      } else {
        setActiveThemeId(next.id);
        setBgIndexA(0);
      }
      dismissWelcome();
    },
    [quickCycleList, activeThemeId, compareThemeBId, dismissWelcome]
  );

  const spawnWindow = useCallback(
    (kind: WindowKind) => {
      setSavedWindows(null);
      const id = `w-${nextWinId.current++}`;
      const isAbout = kind === "about";
      const aboutW = Math.min(880, Math.max(680, window.innerWidth - 80));
      const aboutH = 510;
      const newWin: DesktopWindow = {
        id,
        kind,
        title: WINDOW_TITLES[kind],
        workspace: activeWorkspace,
        floating: isAbout,
        floatX: isAbout
          ? Math.max(24, Math.round((window.innerWidth - aboutW) / 2))
          : 160 + ((nextWinId.current * 24) % 140),
        floatY: isAbout
          ? Math.max(44, Math.round((window.innerHeight - aboutH) / 2) - 10)
          : 54 + ((nextWinId.current * 18) % 70),
        floatW: isAbout ? aboutW : 620,
        floatH: isAbout ? aboutH : 520,
      };
      setWindows((prev) => [...prev, newWin]);
      setFocusedWindowId(id);
      setFullscreenWindowId(null);
    },
    [activeWorkspace]
  );

  const closeWindow = useCallback(
    (id: string) => {
      setWindows((prev) => {
        const remaining = prev.filter((w) => w.id !== id);
        if (focusedWindowId === id) {
          const sameWs = remaining.filter((w) => w.workspace === activeWorkspace);
          setFocusedWindowId(sameWs[sameWs.length - 1]?.id || null);
        }
        return remaining;
      });
      if (fullscreenWindowId === id) setFullscreenWindowId(null);
    },
    [focusedWindowId, fullscreenWindowId, activeWorkspace]
  );

  const toggleFloat = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id
          ? {
              ...w,
              floating: !w.floating,
              floatX: w.floatX ?? 140,
              floatY: w.floatY ?? 70,
              floatW: w.floatW ?? 600,
              floatH: w.floatH ?? 410,
            }
          : w
      )
    );
  }, []);

  const toggleFullscreen = useCallback((id: string) => {
    setFullscreenWindowId((cur) => (cur === id ? null : id));
  }, []);

  const moveFloat = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, floatX: x, floatY: y } : w))
    );
  }, []);

  const toggleTransparency = useCallback(() => {
    if (!focusedWindowId) return;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === focusedWindowId ? { ...w, transparent: !w.transparent } : w
      )
    );
  }, [focusedWindowId]);

  const stepBgA = useCallback(
    (dir: -1 | 1, announce = false) => {
      const len = themeA.backgrounds.length;
      if (len === 0) return;
      const nextIdx = (bgIndexA + dir + len) % len;
      setBgIndexA(nextIdx);
      if (announce) {
        const nextBg = themeA.backgrounds[nextIdx];
        if (nextBg) {
          const mediaTag = nextBg.introUrl
            ? " · MP4 intro"
            : nextBg.loopUrl
            ? " · Loop"
            : "";
          showToast(`${nextBg.label} (${nextIdx + 1}/${len})${mediaTag}`);
        }
      }
    },
    [themeA.backgrounds, bgIndexA, showToast]
  );

  const stepBgBoth = useCallback(
    (dir: -1 | 1, announce = false) => {
      const lenA = themeA.backgrounds.length;
      const lenB = themeB.backgrounds.length;
      if (lenA > 0) {
        setBgIndexA((i) => (i + dir + lenA) % lenA);
      }
      if (lenB > 0) {
        setBgIndexB((i) => (i + dir + lenB) % lenB);
      }
      if (announce && (lenA > 0 || lenB > 0)) {
        showToast(dir === 1 ? "Next wallpaper on both sides" : "Previous wallpaper on both sides");
      }
    },
    [themeA.backgrounds.length, themeB.backgrounds.length, showToast]
  );

  const cycleNextBgA = useCallback(() => stepBgA(1, activeOverlay !== "backgrounds"), [stepBgA, activeOverlay]);
  const cyclePrevBgA = useCallback(() => stepBgA(-1, activeOverlay !== "backgrounds"), [stepBgA, activeOverlay]);
  const cycleNextBgBoth = useCallback(() => stepBgBoth(1, true), [stepBgBoth]);
  const cyclePrevBgBoth = useCallback(() => stepBgBoth(-1, true), [stepBgBoth]);

  const handleReplayIntro = useCallback(() => {
    const activeBg = themeA.backgrounds[bgIndexA] || themeA.backgrounds[0] || null;
    if (!activeBg?.introUrl) {
      showToast("No intro video on this wallpaper");
      return;
    }
    setIntroReplayNonce((n) => n + 1);
    showToast(`Replaying intro · ${activeBg.label}`);
  }, [themeA.backgrounds, bgIndexA, showToast]);

  const handleRunThemeCommand = useCallback(
    (query: string) => {
      const q = query.trim().toLowerCase();
      const match = catalog.find(
        (t) =>
          t.slug.toLowerCase() === q ||
          t.name.toLowerCase() === q ||
          t.name.toLowerCase().includes(q)
      );
      if (match) {
        ensureLoadedAndApply(match, "primary");
      } else {
        showToast(`Theme "${query}" not found`);
      }
    },
    [catalog, ensureLoadedAndApply, showToast]
  );

  const handleLoadGitHubUrl = useCallback(
    async (url: string) => {
      const loaded = await loadCustomGitHubRepo(url);
      setCatalog((prev) => [loaded, ...prev.filter((t) => t.id !== loaded.id)]);
      await ensureLoadedAndApply(loaded, catalogTarget);
    },
    [catalogTarget, ensureLoadedAndApply]
  );

  const handleLoadDroppedFolder = useCallback(
    async (files: FileList) => {
      const loaded = await loadLocalDroppedFiles(files);
      setCatalog((prev) => [loaded, ...prev]);
      await ensureLoadedAndApply(loaded, catalogTarget);
    },
    [catalogTarget, ensureLoadedAndApply]
  );

  const handleToggleCleanDesktop = useCallback(() => {
    const wsHasWindows = windows.some((w) => w.workspace === activeWorkspace);
    if (wsHasWindows) {
      setSavedWindows(windows);
      setWindows((prev) => prev.filter((w) => w.workspace !== activeWorkspace));
      setFullscreenWindowId(null);
      showToast("Clean desktop — admiring wallpaper");
    } else if (savedWindows) {
      setWindows(savedWindows);
      setSavedWindows(null);
    } else {
      spawnWindow("terminal");
    }
  }, [windows, activeWorkspace, savedWindows, showToast, spawnWindow]);

  const handleRandomMatchup = useCallback(() => {
    if (quickCycleList.length < 2) return;
    const i1 = Math.floor(Math.random() * quickCycleList.length);
    let i2 = Math.floor(Math.random() * quickCycleList.length);
    if (i2 === i1) i2 = (i1 + 1) % quickCycleList.length;
    setActiveThemeId(quickCycleList[i1].id);
    setCompareThemeBId(quickCycleList[i2].id);
    setBgIndexA(0);
    setBgIndexB(0);
    showToast(`${quickCycleList[i1].name} vs ${quickCycleList[i2].name}`);
  }, [quickCycleList, showToast]);

  // Authentic Omarchy Hotkeys (browser-safe Alt chords + single-key browsing shortcuts)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (activeOverlay) {
          e.preventDefault();
          setActiveOverlay(null);
          return;
        }
        if (activePopover) {
          e.preventDefault();
          setActivePopover(null);
          return;
        }
        if (compareMode) {
          e.preventDefault();
          setCompareMode(false);
          return;
        }
      }

      // Omarchy Alt (= SUPER) bindings work even when terminal input is focused
      if (e.altKey) {
        const key = e.key.toLowerCase();

        // Workspaces Alt+1..5
        if (!e.ctrlKey && !e.shiftKey && /^[1-5]$/.test(key)) {
          e.preventDefault();
          setActiveWorkspace(Number(key));
          setFullscreenWindowId(null);
          return;
        }
        // Launchers
        if (key === "enter" && !e.shiftKey && !e.ctrlKey) {
          e.preventDefault();
          spawnWindow("terminal");
          return;
        }
        if (e.shiftKey && (key === "b" || key === "enter")) {
          e.preventDefault();
          spawnWindow("browser");
          return;
        }
        if (e.shiftKey && key === "t") {
          e.preventDefault();
          spawnWindow("btop");
          return;
        }
        if (e.shiftKey && key === "n") {
          e.preventDefault();
          spawnWindow("neovim");
          return;
        }
        if (e.shiftKey && key === "f") {
          e.preventDefault();
          spawnWindow("about");
          return;
        }
        // Theme & Background switchers
        if (e.ctrlKey && key === "t") {
          e.preventDefault();
          setCatalogTarget("primary");
          setActiveOverlay((o) => (o === "themes" ? null : "themes"));
          return;
        }
        if (e.ctrlKey && (key === " " || key === "w")) {
          e.preventDefault();
          setActiveOverlay((o) => (o === "backgrounds" ? null : "backgrounds"));
          return;
        }
        if (e.ctrlKey && key === "l") {
          e.preventDefault();
          setActiveOverlay("lock");
          return;
        }
        // Toggle bar / menu
        if (e.shiftKey && key === " ") {
          e.preventDefault();
          setShowBar((s) => !s);
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === " ") {
          e.preventDefault();
          setActivePopover((p) => (p === "menu" ? null : "menu"));
          return;
        }
        // Tiling actions
        if (!e.ctrlKey && !e.shiftKey && (key === "w" || key === "q")) {
          e.preventDefault();
          if (focusedWindowId) closeWindow(focusedWindowId);
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === "j") {
          e.preventDefault();
          setSplitReversed((r) => !r);
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === "t") {
          e.preventDefault();
          if (focusedWindowId) toggleFloat(focusedWindowId);
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === "f") {
          e.preventDefault();
          if (focusedWindowId) toggleFullscreen(focusedWindowId);
          return;
        }
        if (e.shiftKey && key === "backspace") {
          e.preventDefault();
          setGapsEnabled((g) => !g);
          showToast(gapsEnabled ? "Window gaps disabled" : "Window gaps enabled");
          return;
        }
        if (!e.shiftKey && key === "backspace") {
          e.preventDefault();
          toggleTransparency();
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === "k") {
          e.preventDefault();
          setActiveOverlay((o) => (o === "keybindings" ? null : "keybindings"));
          return;
        }
        if (!e.ctrlKey && !e.shiftKey && key === "c") {
          e.preventDefault();
          setCompareMode((c) => !c);
          return;
        }
      }

      // Fast keyboard navigation while the Background Picker filmstrip is open
      if (!inInput && activeOverlay === "backgrounds" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "]" || (lower === "w" && !e.shiftKey)) {
          e.preventDefault();
          if (compareMode) stepBgBoth(1, false);
          else stepBgA(1, false);
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "[" || (lower === "w" && e.shiftKey)) {
          e.preventDefault();
          if (compareMode) stepBgBoth(-1, false);
          else stepBgA(-1, false);
          return;
        }
        if (e.key === "Home") {
          e.preventDefault();
          if (themeA.backgrounds.length > 0) setBgIndexA(0);
          return;
        }
        if (e.key === "End") {
          e.preventDefault();
          if (themeA.backgrounds.length > 0) setBgIndexA(themeA.backgrounds.length - 1);
          return;
        }
        if (/^[1-9]$/.test(e.key)) {
          const targetIdx = Number(e.key) - 1;
          if (targetIdx < themeA.backgrounds.length) {
            e.preventDefault();
            setBgIndexA(targetIdx);
          }
          return;
        }
        if (lower === "r") {
          e.preventDefault();
          handleReplayIntro();
          return;
        }
        if (lower === "h") {
          e.preventDefault();
          handleToggleCleanDesktop();
          return;
        }
        if (lower === "b" || e.key === "Enter") {
          e.preventDefault();
          setActiveOverlay(null);
          return;
        }
      }

      // Fast single-key shortcuts when no text input or modal is open
      if (inInput || activeOverlay) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "]" || e.key === "ArrowRight") {
        e.preventDefault();
        stepTheme("A", 1);
      } else if (e.key === "[" || e.key === "ArrowLeft") {
        e.preventDefault();
        stepTheme("A", -1);
      } else if (e.key === "ArrowDown" || (e.key.toLowerCase() === "w" && !e.shiftKey)) {
        e.preventDefault();
        if (compareMode) cycleNextBgBoth();
        else cycleNextBgA();
      } else if (e.key === "ArrowUp" || (e.key.toLowerCase() === "w" && e.shiftKey)) {
        e.preventDefault();
        if (compareMode) cyclePrevBgBoth();
        else cyclePrevBgA();
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        dismissWelcome();
        setCatalogTarget("primary");
        setActiveOverlay("themes");
      } else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        dismissWelcome();
        setActiveOverlay("backgrounds");
      } else if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        handleToggleCleanDesktop();
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        handleReplayIntro();
      } else if (e.key.toLowerCase() === "i") {
        e.preventDefault();
        handleTriggerInstall();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        dismissWelcome();
        setCompareMode((c) => !c);
      } else if (e.key === "?") {
        e.preventDefault();
        setActiveOverlay("keybindings");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeOverlay,
    activePopover,
    compareMode,
    focusedWindowId,
    gapsEnabled,
    themeA.backgrounds.length,
    spawnWindow,
    closeWindow,
    toggleFloat,
    toggleFullscreen,
    toggleTransparency,
    stepTheme,
    stepBgA,
    stepBgBoth,
    cycleNextBgA,
    cyclePrevBgA,
    cycleNextBgBoth,
    cyclePrevBgBoth,
    handleReplayIntro,
    handleToggleCleanDesktop,
    handleTriggerInstall,
    showToast,
    dismissWelcome,
  ]);

  const wsHasWindows = windows.some((w) => w.workspace === activeWorkspace);
  const currentBgA = themeA.backgrounds[bgIndexA] || themeA.backgrounds[0] || null;

  return (
    <div
      className="app-shell"
      onClick={() => {
        if (activeOverlay === "backgrounds" || activeOverlay === "install") {
          setActiveOverlay(null);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          try {
            await handleLoadDroppedFolder(e.dataTransfer.files);
          } catch (err: any) {
            showToast(err?.message || "Drop an Omarchy theme folder with colors.toml");
          }
        }
      }}
    >
      {compareMode ? (
        <H2HCompareStage
          themeA={themeA}
          compiledA={compiledA}
          bgIndexA={bgIndexA}
          themeB={themeB}
          compiledB={compiledB}
          bgIndexB={bgIndexB}
          playIntros={playIntros}
          playLoops={playLoops}
          introReplayNonce={introReplayNonce}
          showBar={showBar}
          gapsEnabled={gapsEnabled}
          splitReversed={splitReversed}
          activeWorkspace={activeWorkspace}
          windows={windows}
          focusedWindowId={focusedWindowId}
          fullscreenWindowId={fullscreenWindowId}
          activePopover={activePopover}
          layout={compareLayout}
          onChangeLayout={setCompareLayout}
          onStepA={(d) => stepTheme("A", d)}
          onStepB={(d) => stepTheme("B", d)}
          onPickA={() => {
            setCatalogTarget("A");
            setActiveOverlay("themes");
          }}
          onPickB={() => {
            setCatalogTarget("B");
            setActiveOverlay("themes");
          }}
          onSwap={() => {
            const prevA = activeThemeId;
            const prevBgA = bgIndexA;
            setActiveThemeId(compareThemeBId);
            setBgIndexA(bgIndexB);
            setCompareThemeBId(prevA);
            setBgIndexB(prevBgA);
          }}
          onRandomMatchup={handleRandomMatchup}
          onCopyShareLink={handleCopyShareLink}
          onKeepWinner={(side) => {
            if (side === "B") {
              setActiveThemeId(compareThemeBId);
              setBgIndexA(bgIndexB);
            }
            setCompareMode(false);
            handleTriggerInstall(true);
          }}
          onExit={() => setCompareMode(false)}
          onSelectWorkspace={setActiveWorkspace}
          onTogglePopover={setActivePopover}
          onFocusWindow={setFocusedWindowId}
          onCloseWindow={closeWindow}
          onToggleFloat={toggleFloat}
          onToggleFullscreen={toggleFullscreen}
          onMoveFloat={moveFloat}
          onSpawnWindow={spawnWindow}
          onPrevBgBoth={cyclePrevBgBoth}
          onNextBgBoth={cycleNextBgBoth}
          onRunThemeCommand={handleRunThemeCommand}
          onOpenBackgrounds={() => setActiveOverlay("backgrounds")}
          onOpenKeybindings={() => setActiveOverlay("keybindings")}
          onOpenLock={() => setActiveOverlay("lock")}
        />
      ) : (
        <>
          <DesktopCanvas
            theme={themeA}
            compiled={compiledA}
            activeBgIndex={bgIndexA}
            playIntros={playIntros}
            playLoops={playLoops}
            introReplayNonce={introReplayNonce}
            showBar={showBar}
            gapsEnabled={gapsEnabled}
            splitReversed={splitReversed}
            activeWorkspace={activeWorkspace}
            windows={windows}
            focusedWindowId={focusedWindowId}
            fullscreenWindowId={fullscreenWindowId}
            activePopover={activePopover}
            compareMode={false}
            stageStatus={stageStatus}
            onStageStatus={setStageStatus}
            onSelectWorkspace={setActiveWorkspace}
            onTogglePopover={setActivePopover}
            onFocusWindow={setFocusedWindowId}
            onCloseWindow={closeWindow}
            onToggleFloat={toggleFloat}
            onToggleFullscreen={toggleFullscreen}
            onMoveFloat={moveFloat}
            onSpawnWindow={spawnWindow}
            onNextBg={cycleNextBgA}
            onRunThemeCommand={handleRunThemeCommand}
            onOpenThemes={() => {
              setCatalogTarget("primary");
              setActiveOverlay("themes");
            }}
            onOpenBackgrounds={() => setActiveOverlay("backgrounds")}
            onOpenKeybindings={() => setActiveOverlay("keybindings")}
            onOpenLock={() => setActiveOverlay("lock")}
            onToggleCompare={() => setCompareMode(true)}
          />

          <QuickControlDock
            theme={themeA}
            compiled={compiledA}
            background={currentBgA}
            bgIndex={bgIndexA}
            bgCount={themeA.backgrounds.length}
            themeCount={catalog.length}
            bgPickerOpen={activeOverlay === "backgrounds"}
            installOpen={activeOverlay === "install"}
            hasWindows={wsHasWindows}
            onPrevTheme={() => stepTheme("A", -1)}
            onNextTheme={() => stepTheme("A", 1)}
            onOpenCatalog={() => {
              dismissWelcome();
              setCatalogTarget("primary");
              setActiveOverlay("themes");
            }}
            onToggleBgs={() => {
              dismissWelcome();
              setActiveOverlay((o) => (o === "backgrounds" ? null : "backgrounds"));
            }}
            onToggleInstall={() => handleTriggerInstall()}
            onPrevBg={cyclePrevBgA}
            onNextBg={cycleNextBgA}
            onReplayIntro={handleReplayIntro}
            onToggleCompare={() => {
              dismissWelcome();
              setCompareMode(true);
            }}
            onToggleCleanDesktop={handleToggleCleanDesktop}
            onSpawnTerminal={() => spawnWindow("terminal")}
            onSpawnBrowser={() => spawnWindow("browser")}
            onSpawnAbout={() => spawnWindow("about")}
            onCopyShareLink={handleCopyShareLink}
            onOpenKeys={() => setActiveOverlay("keybindings")}
          />
        </>
      )}

      {/* Theme Catalog & GitHub/Local Loader */}
      <ThemeCatalogDrawer
        open={activeOverlay === "themes"}
        themes={catalog}
        activeThemeId={catalogTarget === "B" ? compareThemeBId : activeThemeId}
        compareTargetLabel={
          catalogTarget === "A"
            ? "Side A (Left)"
            : catalogTarget === "B"
            ? "Side B (Right)"
            : null
        }
        compiled={compiledA}
        loadingThemeId={loadingThemeId}
        registryLoading={!registryLoaded}
        onClose={() => setActiveOverlay(null)}
        onSelectTheme={(t) => ensureLoadedAndApply(t, catalogTarget)}
        onCompareWithTheme={async (t) => {
          await ensureLoadedAndApply(t, "B");
          setCompareMode(true);
        }}
        onLoadGitHubUrl={handleLoadGitHubUrl}
        onLoadDroppedFolder={handleLoadDroppedFolder}
      />

      {/* Background Filmstrip Picker */}
      <BackgroundPickerOverlay
        open={activeOverlay === "backgrounds"}
        theme={themeA}
        compiled={compiledA}
        activeBgIndex={bgIndexA}
        playIntros={playIntros}
        playLoops={playLoops}
        hasWindows={wsHasWindows}
        onClose={() => setActiveOverlay(null)}
        onSelectBg={(idx) => setBgIndexA(idx)}
        onPrevBg={() => stepBgA(-1, false)}
        onNextBg={() => stepBgA(1, false)}
        onToggleIntros={() => setPlayIntros((p) => !p)}
        onToggleLoops={() => setPlayLoops((p) => !p)}
        onToggleCleanDesktop={handleToggleCleanDesktop}
        onReplayIntro={handleReplayIntro}
      />

      {/* Install Command Tray */}
      <InstallPopover
        open={activeOverlay === "install"}
        theme={themeA}
        compiled={compiledA}
        onClose={() => setActiveOverlay(null)}
        onCopyText={handleCopyText}
      />

      {/* Keybindings Legend */}
      <KeybindingsModal
        open={activeOverlay === "keybindings"}
        compiled={compiledA}
        themeCount={catalog.length}
        onClose={() => setActiveOverlay(null)}
      />

      {/* Lock Screen Preview */}
      <LockScreenOverlay
        open={activeOverlay === "lock"}
        theme={themeA}
        compiled={compiledA}
        background={currentBgA}
        onUnlock={() => setActiveOverlay(null)}
      />

      {/* Native Quattro First-Visit Welcome Notification */}
      {showWelcome && !compareMode && !activeOverlay && (
        <aside
          className="quattro-welcome"
          role="status"
          style={{
            top: showBar ? `${compiledA.shell.barHeight + 12}px` : "12px",
            backgroundColor: compiledA.shell.notifBg,
            color: compiledA.shell.notifText,
            borderColor: compiledA.shell.notifBorder,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="quattro-welcome-head">
            <div className="quattro-welcome-title">
              <span
                className="quattro-toast-dot"
                style={{ backgroundColor: compiledA.palette.accent }}
              />
              <strong>Omarchy Theme Playground</strong>
              <span className="quattro-welcome-tag" style={{ color: compiledA.palette.lightForeground }}>
                Rust/WASM
              </span>
            </div>
            <button
              type="button"
              className="quattro-welcome-close"
              onClick={dismissWelcome}
              style={{ color: compiledA.palette.lightForeground }}
              aria-label="Dismiss welcome hint"
            >
              <X size={13} />
            </button>
          </div>
          <p className="quattro-welcome-body" style={{ color: compiledA.palette.lightForeground }}>
            Live desktop renderer in your browser. Press{" "}
            <kbd style={{ borderColor: `${compiledA.palette.muted}77`, backgroundColor: compiledA.palette.darkerBackground }}>
              ←
            </kbd>{" "}
            <kbd style={{ borderColor: `${compiledA.palette.muted}77`, backgroundColor: compiledA.palette.darkerBackground }}>
              →
            </kbd>{" "}
            to switch themes, or jump right in:
          </p>
          <div className="quattro-welcome-actions">
            <button
              type="button"
              className="quattro-welcome-btn is-primary"
              style={{
                backgroundColor: compiledA.palette.accent,
                color: compiledA.palette.background,
              }}
              onClick={() => {
                dismissWelcome();
                setCatalogTarget("primary");
                setActiveOverlay("themes");
              }}
            >
              <Palette size={12} />
              <span>Browse {catalog.length} Themes</span>
            </button>
            <button
              type="button"
              className="quattro-welcome-btn"
              style={{
                borderColor: `${compiledA.palette.foreground}44`,
                color: compiledA.palette.brightForeground,
              }}
              onClick={() => {
                dismissWelcome();
                setCompareMode(true);
              }}
            >
              <Columns2 size={12} style={{ color: compiledA.palette.accent }} />
              <span>Compare Side-by-Side</span>
            </button>
          </div>
        </aside>
      )}

      {/* Authentic Omarchy Quattro Notification Toast */}
      {toast && (
        <div
          className="quattro-toast"
          style={{
            top: showBar ? `${compiledA.shell.barHeight + 10}px` : "12px",
            backgroundColor: compiledA.shell.notifBg,
            color: compiledA.shell.notifText,
            borderColor: compiledA.shell.notifBorder,
          }}
        >
          <span
            className="quattro-toast-dot"
            style={{ backgroundColor: compiledA.palette.accent }}
          />
          <span>{toast}</span>
        </div>
      )}

      {/* Drag-and-drop Theme Folder Overlay */}
      {dragOver && (
        <div
          className="drop-overlay"
          style={{
            backgroundColor: `${compiledA.palette.darkerBackground}dc`,
            borderColor: compiledA.palette.accent,
            color: compiledA.palette.brightForeground,
          }}
        >
          <div className="drop-overlay-box" style={{ borderColor: compiledA.palette.accent }}>
            Drop an Omarchy theme folder (colors.toml + backgrounds/) to render it live in Rust WASM
          </div>
        </div>
      )}
    </div>
  );
};
