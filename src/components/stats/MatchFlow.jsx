import { useState, useRef, useCallback, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  ResponsiveContainer, ReferenceLine,
} from "recharts";
import { POINT_TYPE_BY_ID, ERROR_SUBTYPE_BY_ID, normalizeErrorType } from "./pointTypes";
import { InfoPanel } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";
import ExpandableStatCard from "./ExpandableStatCard";

const PANEL_W  = 156;
const PANEL_H  = 112;
const GAP      = 10;

/**
 * Score chart (Marcador expand row). Collapsed it is one line, "Point by
 * point · Score chart"; open, it draws both teams' scores point by point
 * (orange / blue as everywhere in the match stats; the second team's line is
 * also dashed, so the two never rely on colour alone). Tapping the chart shows
 * that point in words. When another part of the screen picks a point
 * (a highlight or a player's points), the row opens by itself to show it.
 */
export default function MatchFlow({
  pointLog, getTeam, getPlayer, team1Id, team2Id, setsCount = 1,
  selectedId: selectedIdProp, setSelectedId: setSelectedIdProp,
  helpMode = false,
}) {
  const [internalId, setInternalId] = useState(null);
  const [openState, setOpenState]   = useState(false);
  const [panelPos, setPanelPos]     = useState(null);
  const containerRef = useRef(null);
  const wrapperRef   = useRef(null);

  const isControlled  = selectedIdProp !== undefined && typeof setSelectedIdProp === "function";
  const selectedId    = isControlled ? selectedIdProp    : internalId;
  const setSelectedId = isControlled ? setSelectedIdProp : setInternalId;

  const selectedIdx = selectedId ? pointLog.findIndex(e => e.id === selectedId) : -1;
  const selected    = selectedIdx >= 0 ? pointLog[selectedIdx] : null;
  const open        = openState || !!selected;

  // Close panel on tap/click outside the component
  useEffect(() => {
    if (!selected) return;
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setSelectedId(null);
        setPanelPos(null);
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [selected, setSelectedId]);

  const tName     = id => getTeam(id)?.name    || "?";
  const firstName = id => (getPlayer(id)?.name || "—").split(" ")[0];

  const chartData = pointLog.map((e, i) => ({
    i,
    point: e.pointNum ?? i + 1,
    t1: e.t1,
    t2: e.t2,
    id: e.id,
  }));

  const handleClick = useCallback((data) => {
    if (!data?.activePayload?.length) return;
    const payload = data.activePayload[0]?.payload;
    if (!payload) return;
    const entry = pointLog[payload.i];
    if (!entry) return;

    if (entry.id === selectedId) {
      setSelectedId(null);
      setPanelPos(null);
      return;
    }

    setSelectedId(entry.id);

    if (containerRef.current) {
      const cw = containerRef.current.offsetWidth;
      const ch = containerRef.current.offsetHeight;
      setPanelPos({ x: data.chartX ?? cw / 2, y: data.chartY ?? ch / 2, cw, ch });
    }
  }, [pointLog, selectedId, setSelectedId]);

  if (pointLog.length === 0) return null;

  const getPanelStyle = () => {
    if (!panelPos) return { display: "none" };
    const { x, y, cw, ch } = panelPos;

    let left = x + GAP;
    if (left + PANEL_W > cw - GAP) left = x - PANEL_W - GAP;
    left = Math.max(GAP, left);

    let top = y - PANEL_H / 2;
    top = Math.max(0, Math.min(top, ch - PANEL_H));

    return { left, top, width: PANEL_W };
  };

  // Render a glow + solid dot only on the selected point for each line
  const makeDot = (color) => (props) => {
    const { cx, cy, payload } = props;
    if (payload.id !== selectedId) return <g key={`dot-${payload.i}`} />;
    return (
      <g key={`dot-sel-${payload.i}`}>
        <circle cx={cx} cy={cy} r={9}   fill={color} opacity={0.18} />
        <circle cx={cx} cy={cy} r={4.5} fill={color} stroke="var(--color-surface)" strokeWidth={2} />
      </g>
    );
  };

  const tickInterval = Math.max(0, Math.ceil(chartData.length / 7) - 1);

  const handleOpenChange = (next) => {
    setOpenState(next);
    if (!next) {
      setSelectedId(null);
      setPanelPos(null);
    }
  };

  return (
    <div ref={wrapperRef} className="border-t border-line">
      <ExpandableStatCard
        open={open}
        onOpenChange={handleOpenChange}
        ariaLabel={open ? "Hide score chart" : "Show score chart"}
        header={
          <span className="flex flex-col gap-0.5 py-3">
            <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Point by point</span>
            <span className="text-[16px] font-semibold text-text">Score chart</span>
          </span>
        }
      >
        <InfoPanel open={helpMode}>{EXPLANATIONS.matchFlow}</InfoPanel>

        {/* Which line is which: solid orange, dashed blue */}
        <div className="flex items-center gap-4 mb-2 min-w-0">
          {[
            { key: "t1", name: tName(team1Id), swatch: <span className="w-4 h-[3px] rounded-full shrink-0 bg-accent" /> },
            { key: "t2", name: tName(team2Id), swatch: (
              <span className="w-4 shrink-0 flex gap-[2px]" aria-hidden="true">
                <span className="flex-1 h-[3px] rounded-full bg-free" />
                <span className="flex-1 h-[3px] rounded-full bg-free" />
              </span>
            ) },
          ].map(({ key, name, swatch }) => (
            <span key={key} className="flex items-center gap-1.5 text-[13px] font-semibold text-text min-w-0">
              {swatch}
              <span className="truncate">{name}</span>
            </span>
          ))}
        </div>

        {open && (
          <div ref={containerRef} className="relative" style={{ touchAction: "none" }}>
            <ResponsiveContainer width="100%" height={164}>
              <LineChart
                data={chartData}
                onClick={handleClick}
                margin={{ top: 6, right: 4, bottom: 0, left: -20 }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="point"
                  tick={{ fill: "var(--color-dim)", fontSize: 12 }}
                  interval={tickInterval}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--color-dim)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Line
                  type="stepAfter" dataKey="t1"
                  stroke="var(--color-accent)" strokeWidth={2.5}
                  dot={makeDot("var(--color-accent)")}
                  activeDot={{ r: 5, fill: "var(--color-accent)", strokeWidth: 0 }}
                />
                <Line
                  type="stepAfter" dataKey="t2"
                  stroke="var(--color-free)" strokeWidth={2.5} strokeDasharray="6 3"
                  dot={makeDot("var(--color-free)")}
                  activeDot={{ r: 5, fill: "var(--color-free)", strokeWidth: 0 }}
                />
                {selected && (
                  <ReferenceLine
                    x={selected.pointNum ?? selectedIdx + 1}
                    stroke="var(--color-text)"
                    strokeDasharray="3 2"
                    strokeOpacity={0.3}
                    strokeWidth={1}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>

            {/* Floating detail panel */}
            {selected && panelPos && (
              <div className="absolute z-20 pointer-events-none" style={getPanelStyle()}>
                <PointDetailPanel
                  point={selected}
                  firstName={firstName}
                  setsCount={setsCount}
                />
              </div>
            )}
          </div>
        )}

        <p className="m-0 text-[12px] text-dim text-center mt-1.5">Tap the chart to see a point</p>
      </ExpandableStatCard>
    </div>
  );
}

/** One point in words: score, which point, what happened, who served. */
function PointDetailPanel({ point, firstName, setsCount }) {
  const isTeam1  = point.team === 1;
  const textCls  = isTeam1 ? "text-accent" : "text-free";
  const isError  = point.pointType === "error";
  const player   = isError ? point.errorPlayerId : point.scoringPlayerId;
  const errSub   = isError ? ERROR_SUBTYPE_BY_ID[normalizeErrorType(point.errorType)] : null;
  const what     = isError
    ? (errSub && !["other", "untyped"].includes(errSub.id) ? `${errSub.label} error` : "Error")
    : (POINT_TYPE_BY_ID[point.pointType]?.label || "Point");

  return (
    <div className="bg-surface rounded-[14px] shadow-[0_8px_32px_rgba(0,0,0,0.3)] px-3 py-2.5">
      <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
        Point {point.pointNum ?? ""}
        {setsCount > 1 && point.setNum != null ? ` · Set ${point.setNum + 1}` : ""}
      </span>
      <span className="block font-display text-[28px] leading-none mt-0.5">
        <span className="text-accent">{point.t1}</span>
        <span className="text-dim">–</span>
        <span className="text-free">{point.t2}</span>
      </span>
      <span className={`block text-[14px] font-semibold truncate mt-1 ${isError ? "text-error" : textCls}`}>
        {what}{player ? ` · ${firstName(player)}` : ""}
      </span>
      {point.serverPlayerId && (
        <span className="block text-[13px] text-dim truncate">Serve: {firstName(point.serverPlayerId)}</span>
      )}
    </div>
  );
}
