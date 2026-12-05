import React, { useEffect, useState } from "react";
import type { CompiledTheme } from "../../types";

interface BtopWindowProps {
  compiled: CompiledTheme;
}

const PROCS = [
  { pid: 1042, name: "Hyprland", user: "ric", cpu: 4.8, mem: 1.9 },
  { pid: 1188, name: "quickshell", user: "ric", cpu: 2.3, mem: 1.4 },
  { pid: 1490, name: "omarchy-wasm", user: "ric", cpu: 1.7, mem: 0.6 },
  { pid: 1621, name: "ghostty", user: "ric", cpu: 1.2, mem: 0.9 },
  { pid: 1904, name: "nvim", user: "ric", cpu: 0.9, mem: 0.7 },
  { pid: 2115, name: "chromium", user: "ric", cpu: 3.4, mem: 5.2 },
  { pid: 2308, name: "pipewire", user: "ric", cpu: 0.4, mem: 0.3 },
];

export const BtopWindow: React.FC<BtopWindowProps> = ({ compiled }) => {
  const { btop } = compiled;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => (t + 1) % 60), 1300);
    return () => window.clearInterval(id);
  }, []);

  const bars = Array.from({ length: 28 }, (_, i) => {
    const wave =
      Math.sin((i + tick) * 0.42) * 28 +
      Math.cos((i * 0.7 - tick * 0.35)) * 18 +
      44;
    return Math.max(8, Math.min(96, Math.round(wave)));
  });

  const cpuPct = Math.round(bars[bars.length - 1] * 0.42);
  const memPct = 38 + (tick % 3);

  return (
    <div
      className="btop-body"
      style={{
        backgroundColor: btop.mainBg,
        color: btop.mainFg,
      }}
    >
      {/* CPU Box */}
      <div className="btop-box" style={{ borderColor: btop.cpuBox }}>
        <div className="btop-box-title" style={{ backgroundColor: btop.mainBg, color: btop.cpuBox }}>
          <span style={{ color: btop.hiFg }}>1</span>cpu · Ryzen 9 9950X · {cpuPct}% · 51°C
        </div>
        <div className="btop-graph">
          {bars.map((val, idx) => {
            const color =
              val > 72 ? btop.cpuEnd : val > 44 ? btop.cpuMid : btop.cpuStart;
            return (
              <div key={idx} className="btop-bar-col">
                <div
                  className="btop-bar-fill"
                  style={{
                    height: `${val}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="btop-cores">
          {[0, 1, 2, 3].map((c) => {
            const pct = Math.max(6, Math.min(95, cpuPct + ((c * 13 + tick * 5) % 24) - 10));
            return (
              <div key={c} className="btop-core-row">
                <span style={{ color: btop.inactiveFg }}>C{c}</span>
                <div className="btop-meter" style={{ backgroundColor: btop.selectedBg }}>
                  <div
                    className="btop-meter-fill"
                    style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${btop.cpuStart}, ${btop.cpuMid}, ${btop.cpuEnd})`,
                    }}
                  />
                </div>
                <span style={{ color: btop.title }}>{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom split: Mem + Net | Processes */}
      <div className="btop-split">
        <div className="btop-left-col">
          <div className="btop-box" style={{ borderColor: btop.memBox }}>
            <div className="btop-box-title" style={{ backgroundColor: btop.mainBg, color: btop.memBox }}>
              <span style={{ color: btop.hiFg }}>2</span>mem · 24.6 / 64 GiB
            </div>
            <div className="btop-mem-row">
              <span>Used</span>
              <div className="btop-meter" style={{ backgroundColor: btop.selectedBg }}>
                <div
                  className="btop-meter-fill"
                  style={{
                    width: `${memPct}%`,
                    background: `linear-gradient(90deg, ${btop.usedStart}, ${btop.usedMid}, ${btop.usedEnd})`,
                  }}
                />
              </div>
              <span>{memPct}%</span>
            </div>
            <div className="btop-mem-row">
              <span>Cache</span>
              <div className="btop-meter" style={{ backgroundColor: btop.selectedBg }}>
                <div
                  className="btop-meter-fill"
                  style={{
                    width: "26%",
                    backgroundColor: btop.cpuMid,
                  }}
                />
              </div>
              <span>26%</span>
            </div>
            <div className="btop-mem-row">
              <span>Temp</span>
              <div className="btop-meter" style={{ backgroundColor: btop.selectedBg }}>
                <div
                  className="btop-meter-fill"
                  style={{
                    width: "48%",
                    background: `linear-gradient(90deg, ${btop.tempStart}, ${btop.tempMid}, ${btop.tempEnd})`,
                  }}
                />
              </div>
              <span>51°</span>
            </div>
          </div>

          <div className="btop-box" style={{ borderColor: btop.netBox }}>
            <div className="btop-box-title" style={{ backgroundColor: btop.mainBg, color: btop.netBox }}>
              <span style={{ color: btop.hiFg }}>3</span>net · wlan0
            </div>
            <div className="btop-net-stats">
              <div>
                <span style={{ color: btop.tempEnd }}>▼</span> 18.4 MiB/s
              </div>
              <div>
                <span style={{ color: btop.usedStart }}>▲</span> 2.1 MiB/s
              </div>
            </div>
          </div>
        </div>

        <div className="btop-box btop-proc-box" style={{ borderColor: btop.procBox }}>
          <div className="btop-box-title" style={{ backgroundColor: btop.mainBg, color: btop.procBox }}>
            <span style={{ color: btop.hiFg }}>4</span>proc · filter
          </div>
          <div className="btop-proc-table">
            <div className="btop-proc-head" style={{ color: btop.inactiveFg, borderColor: btop.divLine }}>
              <span>PID</span>
              <span>Program</span>
              <span>Mem%</span>
              <span>Cpu%</span>
            </div>
            {PROCS.map((p, i) => (
              <div
                key={p.pid}
                className="btop-proc-row"
                style={
                  i === 0
                    ? { backgroundColor: btop.selectedBg, color: btop.selectedFg, fontWeight: 600 }
                    : undefined
                }
              >
                <span style={{ color: i === 0 ? btop.selectedFg : btop.inactiveFg }}>{p.pid}</span>
                <span>{p.name}</span>
                <span>{p.mem.toFixed(1)}</span>
                <span style={{ color: i === 0 ? btop.selectedFg : btop.cpuStart }}>
                  {(p.cpu + ((tick + i) % 3) * 0.2).toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
