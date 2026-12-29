import { memo } from "react";
import { ListMusic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QueueTrackRow } from "@/components/music-room/QueueTrackRow";
import { ThemeEmptyQueueArt } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";
import type { DiscordUser, PlaybackStatus } from "@/lib/api";
import type { Track } from "@/types/music";

export interface QueueListSnapshot {
  queue: Track[];
  paginatedQueue: Track[];
  current: Track | null;
  queueIndex: number;
  status?: PlaybackStatus;
  playing: boolean;
  stopped: boolean;
  totalSeconds: number;
  validCurrentPage: number;
  totalPages: number;
}

function QueueListSectionInner({
  queueData,
  user,
  readOnly,
  theme,
  onTogglePlay,
  onSkipTo,
  onRemove,
  onPageChange,
}: {
  queueData: QueueListSnapshot;
  user: DiscordUser | null;
  readOnly: boolean;
  theme: ThemeId;
  onTogglePlay: () => void;
  onSkipTo: (index: number, queueId?: string) => void;
  onRemove: (index: number, queueId?: string) => void;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className={`queue-list ${queueData.totalPages > 1 ? "has-pagination" : ""}`}>
        {queueData.paginatedQueue.map((track) => {
          const isCurrent =
            !queueData.stopped &&
            (queueData.queueIndex >= 0
              ? track.originalIndex === queueData.queueIndex
              : Boolean(queueData.current) && track.title === queueData.current?.title);
          return (
            <QueueTrackRow
              key={track.id}
              track={track}
              isCurrent={isCurrent}
              status={queueData.status}
              playing={queueData.playing}
              stopped={queueData.stopped}
              user={user}
              readOnly={readOnly}
              onTogglePlay={onTogglePlay}
              onSkipTo={onSkipTo}
              onRemove={onRemove}
            />
          );
        })}
        {!queueData.queue.length && (
          <div className="empty-queue">
            <ThemeEmptyQueueArt theme={theme} />
            <h3>A little quiet in here.</h3>
            <p>No tracks in the queue.</p>
          </div>
        )}
      </div>
      {queueData.totalPages > 1 && (
        <div className="queue-pagination">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            disabled={queueData.validCurrentPage === 1}
            onClick={() => onPageChange(Math.max(1, queueData.validCurrentPage - 1))}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground font-medium">
            Page {queueData.validCurrentPage} of {queueData.totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            disabled={queueData.validCurrentPage === queueData.totalPages}
            onClick={() =>
              onPageChange(Math.min(queueData.totalPages, queueData.validCurrentPage + 1))
            }
          >
            Next
          </Button>
        </div>
      )}
      <div className="queue-bottom">
        <ListMusic size={15} />
        <span>{queueData.queue.length} tracks in the queue</span>
        <span className="queue-bottom-dot" />
        <span>Made for sharing</span>
      </div>
    </div>
  );
}

export const QueueListSection = memo(QueueListSectionInner);
