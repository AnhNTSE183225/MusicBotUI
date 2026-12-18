import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface PlaylistRangeControlsProps {
  totalTracks: number;
  startSong: number;
  endSong: number;
  clampedStart: number;
  clampedEnd: number;
  selectedCount: number;
  disabled: boolean;
  onStartChange: (val: number) => void;
  onEndChange: (val: number) => void;
  onApplyPreset: (count: number | 'all') => void;
}

const PRESET_COUNTS = [10, 25, 50] as const;

export function PlaylistRangeControls({
  totalTracks,
  startSong,
  endSong,
  clampedStart,
  clampedEnd,
  selectedCount,
  disabled,
  onStartChange,
  onEndChange,
  onApplyPreset,
}: PlaylistRangeControlsProps) {
  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-card/40 border border-border/80">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">Select track range to add:</span>
        <span className="text-xs font-semibold text-primary">
          {selectedCount} tracks selected (#{clampedStart} to #{clampedEnd})
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] text-muted-foreground mr-1">Presets:</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-2 text-[11px]"
          onClick={() => onApplyPreset('all')}
        >
          All (1–{totalTracks})
        </Button>
        {PRESET_COUNTS.filter((n) => totalTracks > n).map((count) => (
          <Button
            key={count}
            type="button"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => onApplyPreset(count)}
          >
            First {count}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="flex items-center gap-2">
          <label htmlFor="start-song-input" className="text-xs text-muted-foreground whitespace-nowrap">
            From song:
          </label>
          <Input
            id="start-song-input"
            type="number"
            min={1}
            max={totalTracks}
            value={startSong}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val)) onStartChange(val);
            }}
            className="h-8 text-xs font-mono"
            disabled={disabled}
          />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="end-song-input" className="text-xs text-muted-foreground whitespace-nowrap">
            To song:
          </label>
          <Input
            id="end-song-input"
            type="number"
            min={1}
            max={totalTracks}
            value={endSong}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val)) onEndChange(val);
            }}
            className="h-8 text-xs font-mono"
            disabled={disabled}
          />
        </div>
      </div>
    </div>
  );
}
