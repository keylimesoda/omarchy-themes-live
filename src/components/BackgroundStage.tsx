import React, { useEffect, useRef, useState } from "react";
import type { CompiledTheme, ThemeBackground } from "../types";

interface BackgroundStageProps {
  background: ThemeBackground | null;
  compiled: CompiledTheme;
  playIntros: boolean;
  playLoops: boolean;
  introReplayNonce: number;
  onPaletteReveal?: () => void;
  onDesktopDoubleClick?: (button: "left" | "right") => void;
  onStageStatus?: (status: "intro" | "loop" | "still" | "transition") => void;
}

/**
 * Exact web implementation of Omarchy 4's Background.qml & BackgroundIntro.qml:
 *  - Video intros: holds outgoing wallpaper/video frame as cover, plays
 *    `backgrounds/intros/<stem>.mp4`, fades cover out over 420ms OutCubic once
 *    first moving frame renders, then hands off to `backgrounds/loops/<stem>.mp4`
 *    (if present & loops enabled) or settles onto the high-res still wallpaper.
 *  - Still transitions (no intro): runs Omarchy's signature 840ms OutCubic
 *    slanted center-cut reveal (`slant = -0.18`), opening a diagonal band from
 *    the screen center outward.
 */
export const BackgroundStage: React.FC<BackgroundStageProps> = ({
  background,
  compiled,
  playIntros,
  playLoops,
  introReplayNonce,
  onPaletteReveal,
  onDesktopDoubleClick,
  onStageStatus,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const introVideoRef = useRef<HTMLVideoElement>(null);
  const loopVideoRef = useRef<HTMLVideoElement>(null);
  const revealCallbackRef = useRef(onPaletteReveal);
  revealCallbackRef.current = onPaletteReveal;
  const statusCallbackRef = useRef(onStageStatus);
  statusCallbackRef.current = onStageStatus;

  const [settledStill, setSettledStill] = useState<string>(background?.stillUrl || "");
  const [incomingStill, setIncomingStill] = useState<string | null>(null);
  const [cutClipPath, setCutClipPath] = useState<string | null>(null);

  // Outgoing cover snapshot for intro video transitions (mirrors BackgroundIntro.qml)
  const [coverSrc, setCoverSrc] = useState<string | null>(null);
  const [coverFading, setCoverFading] = useState<boolean>(false);

  const [activeIntroUrl, setActiveIntroUrl] = useState<string | null>(null);
  const [activeLoopUrl, setActiveLoopUrl] = useState<string | null>(null);
  const [introFinished, setIntroFinished] = useState<boolean>(false);

  const prevKeyRef = useRef<string>("");
  const currentVisualStillRef = useRef<string>(background?.stillUrl || "");
  const cutRafRef = useRef<number>(0);
  const coverTimerRef = useRef<number>(0);

  const captureLiveVideoFrame = (): string | null => {
    const vid =
      (activeIntroUrl && !introFinished ? introVideoRef.current : null) ||
      (activeLoopUrl ? loopVideoRef.current : null);
    if (vid && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(vid.videoWidth, 1280);
        canvas.height = Math.round((canvas.width / vid.videoWidth) * vid.videoHeight);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/jpeg", 0.85);
        }
      } catch {
        // Cross-origin video cannot be snapshotted; fall back to still URL
      }
    }
    return currentVisualStillRef.current || null;
  };

  useEffect(() => {
    const key = `${background?.stillUrl || ""}|${background?.introUrl || ""}|${background?.loopUrl || ""}|${playIntros ? 1 : 0}|${introReplayNonce}`;
    if (key === prevKeyRef.current) return;
    const isFirstMount = prevKeyRef.current === "";
    prevKeyRef.current = key;

    cancelAnimationFrame(cutRafRef.current);
    window.clearTimeout(coverTimerRef.current);

    if (!background) {
      setSettledStill("");
      setIncomingStill(null);
      setCutClipPath(null);
      setActiveIntroUrl(null);
      setActiveLoopUrl(null);
      revealCallbackRef.current?.();
      statusCallbackRef.current?.("still");
      return;
    }

    const nextStill = background.stillUrl || "";
    const shouldPlayIntro = Boolean(playIntros && background.introUrl);

    if (shouldPlayIntro && background.introUrl) {
      const outgoingCover = isFirstMount ? null : captureLiveVideoFrame();
      setIncomingStill(null);
      setCutClipPath(null);
      setIntroFinished(false);
      setActiveLoopUrl(null);
      setSettledStill(nextStill);
      currentVisualStillRef.current = nextStill;

      if (outgoingCover) {
        setCoverSrc(outgoingCover);
        setCoverFading(false);
      } else {
        setCoverSrc(null);
        setCoverFading(false);
      }
      setActiveIntroUrl(background.introUrl);
      statusCallbackRef.current?.("intro");

      // Fallback safety timer matching BackgroundIntro.qml themeFallback
      coverTimerRef.current = window.setTimeout(() => {
        revealCallbackRef.current?.();
        setCoverFading(true);
        window.setTimeout(() => setCoverSrc(null), 440);
      }, 1800);
      return;
    }

    // No intro video -> run Omarchy's signature 840ms OutCubic slanted center-cut reveal!
    setActiveIntroUrl(null);
    setIntroFinished(true);
    setCoverSrc(null);
    setCoverFading(false);
    setActiveLoopUrl(playLoops && background.loopUrl ? background.loopUrl : null);

    if (isFirstMount || !nextStill || !currentVisualStillRef.current || nextStill === currentVisualStillRef.current) {
      setSettledStill(nextStill);
      currentVisualStillRef.current = nextStill;
      setIncomingStill(null);
      setCutClipPath(null);
      revealCallbackRef.current?.();
      statusCallbackRef.current?.(playLoops && background.loopUrl ? "loop" : "still");
      return;
    }

    // Preload incoming image, then animate slanted center-cut polygon (slant = -0.18)
    let cancelled = false;
    const img = new Image();
    img.src = nextStill;

    const startCutAnimation = () => {
      if (cancelled) return;
      setIncomingStill(nextStill);
      revealCallbackRef.current?.();
      statusCallbackRef.current?.("transition");

      const duration = 840;
      const slant = -0.18;
      const startTime = performance.now();

      const step = (now: number) => {
        if (cancelled) return;
        const rawT = Math.min(1, (now - startTime) / duration);
        // Easing.OutCubic: 1 - (1 - t)^3
        const progress = 1 - Math.pow(1 - rawT, 3);

        const rect = containerRef.current?.getBoundingClientRect();
        const w = rect?.width || window.innerWidth || 1280;
        const h = rect?.height || window.innerHeight || 720;

        const centerTop = w / 2 - (slant * h) / 2;
        const centerBottom = w / 2 + (slant * h) / 2;
        const reach = w / 2 + (Math.abs(slant) * h) / 2 + 6;
        const spread = reach * progress;

        const tl = (((centerTop - spread) / w) * 100).toFixed(3);
        const tr = (((centerTop + spread) / w) * 100).toFixed(3);
        const br = (((centerBottom + spread) / w) * 100).toFixed(3);
        const bl = (((centerBottom - spread) / w) * 100).toFixed(3);

        setCutClipPath(`polygon(${tl}% 0%, ${tr}% 0%, ${br}% 100%, ${bl}% 100%)`);

        if (rawT < 1) {
          cutRafRef.current = requestAnimationFrame(step);
        } else {
          setSettledStill(nextStill);
          currentVisualStillRef.current = nextStill;
          setIncomingStill(null);
          setCutClipPath(null);
          statusCallbackRef.current?.(playLoops && background.loopUrl ? "loop" : "still");
        }
      };

      cutRafRef.current = requestAnimationFrame(step);
    };

    if (img.complete) {
      startCutAnimation();
    } else {
      img.onload = startCutAnimation;
      img.onerror = startCutAnimation;
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(cutRafRef.current);
    };
  }, [background, playIntros, playLoops, introReplayNonce]);

  // React to playLoops toggle while settled
  useEffect(() => {
    if (!introFinished) return;
    if (playLoops && background?.loopUrl) {
      setActiveLoopUrl(background.loopUrl);
      statusCallbackRef.current?.("loop");
    } else {
      setActiveLoopUrl(null);
      statusCallbackRef.current?.("still");
    }
  }, [playLoops, background?.loopUrl, introFinished]);

  const handleIntroPlaying = () => {
    window.clearTimeout(coverTimerRef.current);
    revealCallbackRef.current?.();
    if (coverSrc && !coverFading) {
      // Wait 2 animation frames like BackgroundIntro.qml revealDelayFrames = 2
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setCoverFading(true);
          window.setTimeout(() => setCoverSrc(null), 430);
        });
      });
    }
  };

  const handleIntroEnded = () => {
    setIntroFinished(true);
    setActiveIntroUrl(null);
    if (playLoops && background?.loopUrl) {
      setActiveLoopUrl(background.loopUrl);
      statusCallbackRef.current?.("loop");
    } else {
      statusCallbackRef.current?.("still");
    }
  };

  const handleIntroError = () => {
    window.clearTimeout(coverTimerRef.current);
    setIntroFinished(true);
    setActiveIntroUrl(null);
    setCoverSrc(null);
    revealCallbackRef.current?.();
    statusCallbackRef.current?.("still");
  };

  const fallbackGradient = `radial-gradient(circle at 22% 28%, ${compiled.palette.selection} 0%, ${compiled.palette.background} 52%, ${compiled.palette.darkerBackground} 100%)`;

  return (
    <div
      ref={containerRef}
      className="bg-stage"
      style={{ background: fallbackGradient }}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.bgSurface === "true") {
          onDesktopDoubleClick?.("left");
        }
      }}
      onContextMenu={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.bgSurface === "true") {
          e.preventDefault();
          onDesktopDoubleClick?.("right");
        }
      }}
    >
      {/* Settled base still image */}
      {settledStill && (
        <img
          data-bg-surface="true"
          className="bg-media"
          src={settledStill}
          alt={background?.label || "Wallpaper"}
          draggable={false}
        />
      )}

      {/* Ambient loop video (when settled & loop enabled) */}
      {activeLoopUrl && introFinished && (
        <video
          ref={loopVideoRef}
          data-bg-surface="true"
          key={activeLoopUrl}
          className="bg-media"
          src={activeLoopUrl}
          autoPlay
          loop
          muted
          playsInline
        />
      )}

      {/* Incoming slanted center-cut reveal layer (840ms OutCubic, slant -0.18) */}
      {incomingStill && cutClipPath && (
        <img
          data-bg-surface="true"
          className="bg-media bg-incoming"
          src={incomingStill}
          alt=""
          draggable={false}
          style={{ clipPath: cutClipPath }}
        />
      )}

      {/* Built-in Omarchy intro video layer */}
      {activeIntroUrl && !introFinished && (
        <video
          ref={introVideoRef}
          data-bg-surface="true"
          key={`${activeIntroUrl}:${introReplayNonce}`}
          className="bg-media bg-intro"
          src={activeIntroUrl}
          autoPlay
          muted
          playsInline
          onPlaying={handleIntroPlaying}
          onEnded={handleIntroEnded}
          onError={handleIntroError}
        />
      )}

      {/* Outgoing cover holding previous frame until intro video moves (420ms OutCubic fade) */}
      {coverSrc && (
        <img
          data-bg-surface="true"
          className={`bg-media bg-cover ${coverFading ? "is-fading" : ""}`}
          src={coverSrc}
          alt=""
          draggable={false}
        />
      )}

      {/* Subtle top-edge bar mist (mirrors EdgeMist in BackgroundIntro.qml) */}
      <div
        className="bg-edge-mist"
        style={{
          background: `linear-gradient(to bottom, ${compiled.shell.barBgSolid}88 0%, transparent 100%)`,
        }}
      />
    </div>
  );
};
