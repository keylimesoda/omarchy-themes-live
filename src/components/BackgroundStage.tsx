import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  const settledImgRef = useRef<HTMLImageElement>(null);
  const incomingImgRef = useRef<HTMLImageElement>(null);
  const introVideoRef = useRef<HTMLVideoElement>(null);
  const loopVideoRef = useRef<HTMLVideoElement>(null);
  const revealCallbackRef = useRef(onPaletteReveal);
  revealCallbackRef.current = onPaletteReveal;
  const statusCallbackRef = useRef(onStageStatus);
  statusCallbackRef.current = onStageStatus;

  const [settledStill, setSettledStill] = useState<string>(background?.stillUrl || "");
  const [loadedStillUrl, setLoadedStillUrl] = useState<string>("");
  const [incomingTransition, setIncomingTransition] = useState<{
    src: string;
    startClip: string;
    endClip: string;
    nonce: number;
    hasLoopAfter: boolean;
  } | null>(null);

  // Outgoing cover snapshot for video transitions (mirrors BackgroundIntro.qml)
  const [coverSrc, setCoverSrc] = useState<string | null>(null);
  const [coverFading, setCoverFading] = useState<boolean>(false);

  const [activeIntroUrl, setActiveIntroUrl] = useState<string | null>(null);
  const [activeLoopUrl, setActiveLoopUrl] = useState<string | null>(null);
  const [introFinished, setIntroFinished] = useState<boolean>(false);
  const [introWaitingForStill, setIntroWaitingForStill] = useState<boolean>(false);

  const prevKeyRef = useRef<string>("");
  const currentVisualStillRef = useRef<string>(background?.stillUrl || "");
  const activeIncomingSrcRef = useRef<string | null>(null);
  const playLoopsRef = useRef<boolean>(playLoops);
  playLoopsRef.current = playLoops;
  const introActiveRef = useRef<boolean>(false);
  const cutAnimRef = useRef<Animation | null>(null);
  const transitionNonceRef = useRef<number>(0);
  const coverTimerRef = useRef<number>(0);
  const coverClearTimerRef = useRef<number>(0);
  const coverRaf1Ref = useRef<number>(0);
  const coverRaf2Ref = useRef<number>(0);
  const handoffTimerRef = useRef<number>(0);

  const clearVideoTimers = () => {
    cancelAnimationFrame(coverRaf1Ref.current);
    cancelAnimationFrame(coverRaf2Ref.current);
    window.clearTimeout(coverTimerRef.current);
    window.clearTimeout(coverClearTimerRef.current);
    window.clearTimeout(handoffTimerRef.current);
  };

  const cancelCutAnimation = () => {
    if (cutAnimRef.current) {
      cutAnimRef.current.onfinish = null;
      cutAnimRef.current.cancel();
      cutAnimRef.current = null;
    }
  };

  const clearTransitionTimers = () => {
    cancelCutAnimation();
    clearVideoTimers();
  };

  const captureLiveVideoFrame = (): string | null => {
    // If an opaque outgoing cover is still shielding an unstarted video, keep showing it
    // instead of flashing to an unplayed/unloaded still during rapid switching.
    if (coverSrc && !coverFading) {
      return coverSrc;
    }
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
    return activeIncomingSrcRef.current || currentVisualStillRef.current || null;
  };

  const fadeOutCoverAfterFrames = () => {
    window.clearTimeout(coverTimerRef.current);
    revealCallbackRef.current?.();
    if (coverSrc && !coverFading) {
      cancelAnimationFrame(coverRaf1Ref.current);
      cancelAnimationFrame(coverRaf2Ref.current);
      window.clearTimeout(coverClearTimerRef.current);
      // Wait 2 animation frames like BackgroundIntro.qml revealDelayFrames = 2
      coverRaf1Ref.current = requestAnimationFrame(() => {
        coverRaf2Ref.current = requestAnimationFrame(() => {
          setCoverFading(true);
          coverClearTimerRef.current = window.setTimeout(() => setCoverSrc(null), 430);
        });
      });
    }
  };

  useEffect(() => {
    const key = `${background?.stillUrl || ""}|${background?.introUrl || ""}|${background?.loopUrl || ""}|${playIntros ? 1 : 0}|${introReplayNonce}`;
    if (key === prevKeyRef.current) return;
    const isFirstMount = prevKeyRef.current === "";
    prevKeyRef.current = key;

    clearVideoTimers();
    setIntroWaitingForStill(false);

    if (!background) {
      cancelCutAnimation();
      introActiveRef.current = false;
      activeIncomingSrcRef.current = null;
      currentVisualStillRef.current = "";
      setSettledStill("");
      setIncomingTransition(null);
      setActiveIntroUrl(null);
      setActiveLoopUrl(null);
      setCoverSrc(null);
      setCoverFading(false);
      revealCallbackRef.current?.();
      statusCallbackRef.current?.("still");
      return;
    }

    const nextStill = background.stillUrl || "";
    const shouldPlayIntro = Boolean(playIntros && background.introUrl);
    const loopsEnabled = playLoopsRef.current;

    if (shouldPlayIntro && background.introUrl) {
      const outgoingCover = isFirstMount ? null : captureLiveVideoFrame();
      cancelCutAnimation();
      introActiveRef.current = true;
      activeIncomingSrcRef.current = null;
      setIncomingTransition(null);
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
        coverClearTimerRef.current = window.setTimeout(() => setCoverSrc(null), 440);
      }, 1800);
      return;
    }

    // No intro video -> resolve loop or run Omarchy's 840ms OutCubic slanted center-cut reveal
    introActiveRef.current = false;
    setActiveIntroUrl(null);
    setIntroFinished(true);

    // For video-only backgrounds (no stillUrl), keep the video mounted even if loops are paused
    // (and fall back to introUrl if a legacy video-only entry only had introUrl)
    const videoFallbackUrl = background.loopUrl || (!nextStill ? background.introUrl : null);
    const nextLoopUrl = videoFallbackUrl && (loopsEnabled || !nextStill) ? videoFallbackUrl : null;
    setActiveLoopUrl(nextLoopUrl);

    // Video-only background transition: hold outgoing cover until the video renders its first frame
    if (!nextStill && nextLoopUrl) {
      const outgoingCover = isFirstMount ? null : captureLiveVideoFrame();
      cancelCutAnimation();
      activeIncomingSrcRef.current = null;
      setSettledStill("");
      currentVisualStillRef.current = "";
      setIncomingTransition(null);
      if (outgoingCover) {
        setCoverSrc(outgoingCover);
        setCoverFading(false);
        coverTimerRef.current = window.setTimeout(() => {
          revealCallbackRef.current?.();
          setCoverFading(true);
          coverClearTimerRef.current = window.setTimeout(() => setCoverSrc(null), 440);
        }, 1800);
      } else {
        setCoverSrc(null);
        setCoverFading(false);
        revealCallbackRef.current?.();
      }
      statusCallbackRef.current?.(loopsEnabled ? "loop" : "still");
      return;
    }

    setCoverSrc(null);
    setCoverFading(false);

    const visibleStill = activeIncomingSrcRef.current || currentVisualStillRef.current;

    if (isFirstMount || !nextStill || !visibleStill || nextStill === visibleStill) {
      if (nextStill !== activeIncomingSrcRef.current) {
        cancelCutAnimation();
        activeIncomingSrcRef.current = null;
        setSettledStill(nextStill);
        currentVisualStillRef.current = nextStill;
        setIncomingTransition(null);
      }
      revealCallbackRef.current?.();
      statusCallbackRef.current?.(loopsEnabled && background.loopUrl ? "loop" : "still");
      return;
    }

    // Preload + decode incoming image off-thread WITHOUT cancelling any in-flight reveal.
    // Once decoded, promote any in-flight reveal directly to settledStill so we never
    // flash back to an older background during rapid switching.
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.src = nextStill;

    const launchCutAnimation = () => {
      if (cancelled) return;
      const rect = containerRef.current?.getBoundingClientRect();
      const w = rect?.width || window.innerWidth || 1280;
      const h = rect?.height || window.innerHeight || 720;
      const slant = -0.18;

      const centerTop = w / 2 - (slant * h) / 2;
      const centerBottom = w / 2 + (slant * h) / 2;
      const reach = w / 2 + (Math.abs(slant) * h) / 2 + 6;

      const cTopPct = ((centerTop / w) * 100).toFixed(3);
      const cBotPct = ((centerBottom / w) * 100).toFixed(3);
      const tlEnd = (((centerTop - reach) / w) * 100).toFixed(3);
      const trEnd = (((centerTop + reach) / w) * 100).toFixed(3);
      const brEnd = (((centerBottom + reach) / w) * 100).toFixed(3);
      const blEnd = (((centerBottom - reach) / w) * 100).toFixed(3);

      const startClip = `polygon(${cTopPct}% 0%, ${cTopPct}% 0%, ${cBotPct}% 100%, ${cBotPct}% 100%)`;
      const endClip = `polygon(${tlEnd}% 0%, ${trEnd}% 0%, ${brEnd}% 100%, ${blEnd}% 100%)`;

      // Promote any previously animating background to the base layer in the same commit
      if (activeIncomingSrcRef.current && activeIncomingSrcRef.current !== nextStill) {
        const promoted = activeIncomingSrcRef.current;
        setSettledStill(promoted);
        currentVisualStillRef.current = promoted;
      }

      activeIncomingSrcRef.current = nextStill;
      revealCallbackRef.current?.();
      statusCallbackRef.current?.("transition");
      setIncomingTransition({
        src: nextStill,
        startClip,
        endClip,
        nonce: ++transitionNonceRef.current,
        hasLoopAfter: Boolean(playLoopsRef.current && background.loopUrl),
      });
    };

    const decodeAndLaunch = () => {
      if (cancelled) return;
      if (typeof img.decode === "function") {
        img.decode().then(launchCutAnimation, launchCutAnimation);
      } else {
        launchCutAnimation();
      }
    };

    if (img.complete) {
      decodeAndLaunch();
    } else {
      img.onload = decodeAndLaunch;
      img.onerror = launchCutAnimation;
    }

    return () => {
      cancelled = true;
    };
  }, [background, playIntros, introReplayNonce]);

  // Drive the slanted center-cut reveal via Web Animations API (compositor-accelerated, zero rAF React re-renders)
  useLayoutEffect(() => {
    if (!incomingTransition) return;
    const el = incomingImgRef.current;
    if (!el) return;

    cancelCutAnimation();

    const finish = () => {
      cutAnimRef.current = null;
      activeIncomingSrcRef.current = null;
      setSettledStill(incomingTransition.src);
      currentVisualStillRef.current = incomingTransition.src;
      setIncomingTransition(null);
      statusCallbackRef.current?.(incomingTransition.hasLoopAfter ? "loop" : "still");
    };

    if (typeof el.animate !== "function") {
      finish();
      return;
    }

    const anim = el.animate(
      [
        { clipPath: incomingTransition.startClip },
        { clipPath: incomingTransition.endClip },
      ],
      {
        duration: 840,
        easing: "cubic-bezier(0.215, 0.61, 0.355, 1)",
        fill: "forwards",
      }
    );
    cutAnimRef.current = anim;
    anim.onfinish = finish;

    return () => {
      anim.onfinish = null;
      anim.cancel();
      if (cutAnimRef.current === anim) cutAnimRef.current = null;
    };
  }, [incomingTransition]);

  // Clean up any pending timers on unmount
  useEffect(() => {
    return () => {
      clearTransitionTimers();
    };
  }, []);

  // React to playLoops toggle while settled (guarded by introActiveRef so it never races with Effect #1)
  useEffect(() => {
    if (introActiveRef.current || !introFinished) return;
    const hasStill = Boolean(background?.stillUrl);
    const loopCandidate = background?.loopUrl || (!hasStill ? background?.introUrl : null);

    if (loopCandidate && (playLoops || !hasStill)) {
      setActiveLoopUrl(loopCandidate);
      statusCallbackRef.current?.(playLoops ? "loop" : "still");
    } else {
      setActiveLoopUrl(null);
      statusCallbackRef.current?.("still");
    }
  }, [playLoops, background?.loopUrl, background?.stillUrl, background?.introUrl, introFinished]);

  // Play or pause mounted loop video when playLoops toggles (keeps video-only backgrounds visible when paused)
  useEffect(() => {
    const vid = loopVideoRef.current;
    if (!vid || !activeLoopUrl) return;
    if (playLoops) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [playLoops, activeLoopUrl, introFinished]);

  // Complete deferred intro -> still handoff as soon as the underlying still finishes loading
  useEffect(() => {
    if (!introWaitingForStill) return;
    if (!settledStill || loadedStillUrl === settledStill) {
      window.clearTimeout(handoffTimerRef.current);
      setIntroWaitingForStill(false);
      introActiveRef.current = false;
      setIntroFinished(true);
      setActiveIntroUrl(null);
      statusCallbackRef.current?.("still");
    }
  }, [introWaitingForStill, settledStill, loadedStillUrl]);

  const handleIntroPlaying = () => {
    fadeOutCoverAfterFrames();
  };

  const handleLoopPlaying = () => {
    fadeOutCoverAfterFrames();
  };

  const handleIntroEnded = () => {
    window.clearTimeout(handoffTimerRef.current);
    const nextLoop = background?.loopUrl || null;
    const hasStill = Boolean(background?.stillUrl);

    if (nextLoop && (playLoops || !hasStill)) {
      introActiveRef.current = false;
      setIntroWaitingForStill(false);
      setIntroFinished(true);
      setActiveIntroUrl(null);
      setActiveLoopUrl(nextLoop);
      statusCallbackRef.current?.(playLoops ? "loop" : "still");
      return;
    }

    if (hasStill && background?.stillUrl) {
      const imgReady =
        loadedStillUrl === background.stillUrl ||
        Boolean(settledImgRef.current?.complete && settledImgRef.current.naturalWidth > 0);
      if (imgReady) {
        introActiveRef.current = false;
        setIntroWaitingForStill(false);
        setIntroFinished(true);
        setActiveIntroUrl(null);
        statusCallbackRef.current?.("still");
      } else {
        // Hold the intro's last frame until the underlying still finishes loading (zero blank flash)
        setIntroWaitingForStill(true);
        handoffTimerRef.current = window.setTimeout(() => {
          introActiveRef.current = false;
          setIntroWaitingForStill(false);
          setIntroFinished(true);
          setActiveIntroUrl(null);
          statusCallbackRef.current?.("still");
        }, 1500);
      }
      return;
    }

    // Video-only intro with no stillUrl and no loopUrl: never drop to an empty backdrop
    introActiveRef.current = false;
    setIntroWaitingForStill(false);
    if (playLoops && background?.introUrl) {
      setIntroFinished(true);
      setActiveIntroUrl(null);
      setActiveLoopUrl(background.introUrl);
      statusCallbackRef.current?.("loop");
    } else {
      // Keep the ended intro video mounted on its final frame
      statusCallbackRef.current?.("still");
    }
  };

  const handleIntroError = () => {
    clearTransitionTimers();
    introActiveRef.current = false;
    setIntroWaitingForStill(false);
    setIntroFinished(true);
    setActiveIntroUrl(null);
    setCoverSrc(null);
    setCoverFading(false);
    if (background?.loopUrl && (playLoops || !background?.stillUrl)) {
      setActiveLoopUrl(background.loopUrl);
      statusCallbackRef.current?.(playLoops ? "loop" : "still");
    } else {
      statusCallbackRef.current?.("still");
    }
    revealCallbackRef.current?.();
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
          ref={settledImgRef}
          data-bg-surface="true"
          className="bg-media"
          src={settledStill}
          alt={background?.label || "Wallpaper"}
          decoding="async"
          draggable={false}
          onLoad={() => setLoadedStillUrl(settledStill)}
          onError={() => setLoadedStillUrl(settledStill)}
        />
      )}

      {/* Ambient loop video (when settled & loop enabled, or video-only background) */}
      {activeLoopUrl && introFinished && (
        <video
          ref={loopVideoRef}
          data-bg-surface="true"
          key={activeLoopUrl}
          className="bg-media"
          src={activeLoopUrl}
          autoPlay={playLoops}
          loop
          muted
          playsInline
          onPlaying={handleLoopPlaying}
          onLoadedData={() => {
            if (!playLoops) {
              loopVideoRef.current?.pause();
              fadeOutCoverAfterFrames();
            }
          }}
        />
      )}

      {/* Incoming slanted center-cut reveal layer (840ms OutCubic, slant -0.18) */}
      {incomingTransition && (
        <img
          ref={incomingImgRef}
          key={incomingTransition.nonce}
          data-bg-surface="true"
          className="bg-media bg-incoming"
          src={incomingTransition.src}
          alt=""
          decoding="async"
          draggable={false}
          style={{ clipPath: incomingTransition.startClip }}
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
