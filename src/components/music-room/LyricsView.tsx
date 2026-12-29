import { memo, type RefObject } from "react";
import { FileText, Music2, Play, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatTime,
  type LyricLine,
  type LyricWord,
  type LyricsData,
  type Track,
} from "@/types/music";

function hasTrailingSpace(line: LyricLine, word: LyricWord, wIdx: number): boolean {
  if (word.trailing_space !== undefined) return word.trailing_space;
  if (word.text.endsWith(" ")) return true;
  const words = line.words ?? [];
  if (wIdx === words.length - 1) return false;
  const nextWord = words[wIdx + 1];
  if (nextWord && line.text) {
    const curClean = word.text.trim();
    const nextClean = nextWord.text.trim();
    if (curClean && nextClean && line.text.includes(curClean + nextClean)) return false;
  }
  return true;
}

function formatOffsetLabel(val: number): string {
  return val >= 0 ? `+${val.toFixed(1)}s` : `${val.toFixed(1)}s`;
}

export interface LyricsViewSyncState {
  lyrics: LyricsData | null;
  lyricsLoading: boolean;
  userOffset: number;
  effectiveTime: number;
  activeLineIndex: number;
  activeLineRef: RefObject<HTMLDivElement | null>;
  lyricsContainerRef: RefObject<HTMLDivElement | null>;
}

export interface LyricsViewActions {
  onScroll: () => void;
  onRefresh: () => void;
  onSyncToLine: (line: LyricLine) => void;
  onAdjustOffset: (delta: number) => void;
  onResetOffset: () => void;
}

interface LyricsViewProps {
  stopped: boolean;
  current: Track | null;
  readOnly?: boolean;
  sync: LyricsViewSyncState;
  actions: LyricsViewActions;
}

function renderLyricWord(line: LyricLine, w: LyricWord, wIdx: number, effectiveTime: number) {
  const isSung = effectiveTime >= w.begin;
  const isSinging = effectiveTime >= w.begin && effectiveTime <= w.end;
  const space = hasTrailingSpace(line, w, wIdx);
  let stateClass = "";
  if (isSinging) {
    stateClass = "is-singing";
  } else if (isSung) {
    stateClass = "is-sung";
  }
  return (
    <span key={wIdx} className={`lyrics-word ${stateClass} ${space ? "has-space" : ""}`}>
      {w.text.trim()}
    </span>
  );
}

function LyricLineItem({
  line,
  isActive,
  effectiveTime,
  activeLineRef,
  onSyncToLine,
}: {
  line: LyricLine;
  isActive: boolean;
  effectiveTime: number;
  activeLineRef: RefObject<HTMLDivElement | null>;
  onSyncToLine: (line: LyricLine) => void;
}) {
  return (
    <div
      ref={isActive ? activeLineRef : null}
      className={`lyrics-line ${isActive ? "is-active" : ""}`}
      role="button"
      tabIndex={0}
      onClick={() => onSyncToLine(line)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSyncToLine(line);
        }
      }}
      aria-label={`Lyric line: ${line.text}. Click to sync playback.`}
    >
      <span className="lyrics-line-text">
        {line.words && line.words.length > 0
          ? line.words.map((w, wIdx) => renderLyricWord(line, w, wIdx, effectiveTime))
          : line.text}
      </span>
      <span className="lyrics-line-sync-badge" aria-hidden="true">
        <Play size={9} className="fill-current" />
        <span>{formatTime(line.begin)}</span>
      </span>
    </div>
  );
}

function LyricsContent({
  stopped,
  current,
  sync,
  onRefresh,
  onSyncToLine,
}: {
  stopped: boolean;
  current: Track | null;
  sync: LyricsViewSyncState;
  onRefresh: () => void;
  onSyncToLine: (line: LyricLine) => void;
}) {
  if (sync.lyricsLoading) {
    return (
      <div className="empty-queue">
        <Music2 size={26} className="animate-spin text-primary" />
        <h3>Loading lyrics...</h3>
        <p>Searching synchronized lyrics</p>
      </div>
    );
  }
  if (stopped || !current) {
    return (
      <div className="empty-queue">
        <Music2 size={26} />
        <h3>Nothing playing</h3>
        <p>Start a song to see synchronized lyrics.</p>
      </div>
    );
  }
  if (!sync.lyrics || !Array.isArray(sync.lyrics.lines) || !sync.lyrics.lines.length) {
    return (
      <div className="empty-queue">
        <FileText size={26} />
        <h3>No lyrics found</h3>
        <p>No synchronized lyrics match this recording.</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-2 text-xs"
          onClick={onRefresh}
          disabled={sync.lyricsLoading}
        >
          <RefreshCw size={13} className={`mr-1.5 ${sync.lyricsLoading ? "animate-spin" : ""}`} />
          Check again
        </Button>
      </div>
    );
  }
  return (
    <>
      {sync.lyrics.lines.map((line, idx) => (
        <LyricLineItem
          key={idx}
          line={line}
          isActive={idx === sync.activeLineIndex}
          effectiveTime={sync.effectiveTime}
          activeLineRef={sync.activeLineRef}
          onSyncToLine={onSyncToLine}
        />
      ))}
    </>
  );
}

export const LyricsView = memo(function LyricsView({
  stopped,
  current,
  readOnly = false,
  sync,
  actions,
}: LyricsViewProps) {
  const netOffset = sync.userOffset - (sync.lyrics?.intro_offset || 0);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="lyrics-view-shell">
        <div className="lyrics-view" ref={sync.lyricsContainerRef} onScroll={actions.onScroll}>
          <LyricsContent
            stopped={stopped}
            current={current}
            sync={sync}
            onRefresh={actions.onRefresh}
            onSyncToLine={actions.onSyncToLine}
          />
        </div>
      </div>

      {sync.lyrics && (
        <div className="lyrics-sync-bar">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span>
              Sync Offset:{" "}
              <strong className="text-foreground font-mono">{formatOffsetLabel(netOffset)}</strong>
              {sync.lyrics.intro_offset ? (
                <span className="text-[11px] text-muted-foreground/80 font-mono ml-1.5">
                  {sync.userOffset !== 0
                    ? `(Manual: ${formatOffsetLabel(sync.userOffset)}, MV intro: ${sync.lyrics.intro_offset.toFixed(1)}s)`
                    : `(incl. ${sync.lyrics.intro_offset.toFixed(1)}s MV intro)`}
                </span>
              ) : null}
            </span>
            <span className="lyrics-sync-hint-chip">
              <Sparkles size={10} className="text-primary shrink-0" />
              <span>Click any line to sync</span>
            </span>
          </div>
          <div
            className="lyrics-sync-controls"
            title={readOnly ? "Join voice to control" : undefined}
          >
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11px]"
              disabled={readOnly}
              title={readOnly ? "Join voice to control" : undefined}
              onClick={() => actions.onAdjustOffset(-0.5)}
            >
              -0.5s
            </Button>
            {sync.userOffset !== 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-[11px]"
                disabled={readOnly}
                title={readOnly ? "Join voice to control" : undefined}
                onClick={actions.onResetOffset}
              >
                Reset
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11px]"
              disabled={readOnly}
              title={readOnly ? "Join voice to control" : undefined}
              onClick={() => actions.onAdjustOffset(0.5)}
            >
              +0.5s
            </Button>
          </div>
        </div>
      )}
    </div>
  );
});
