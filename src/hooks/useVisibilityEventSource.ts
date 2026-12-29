import { useEffect, useRef } from "react";

const INITIAL_RETRY_MS = 3000;
const MAX_RETRY_MS = 60000;
const RETRY_JITTER_MS = 500;

interface VisibilityEventSourceOptions {
  enabled: boolean;
  getUrl: () => Promise<string>;
  onMessage: (data: string) => void;
}

function isDocumentHidden(): boolean {
  return typeof document !== "undefined" && document.hidden;
}

function subscribeVisibilityEventSource(
  getUrl: () => Promise<string>,
  onMessage: (data: string) => void,
): () => void {
  let eventSource: EventSource | null = null;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  let retryDelayMs = INITIAL_RETRY_MS;
  let isMounted = true;

  const teardown = () => {
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  };

  const scheduleReconnect = () => {
    if (!isMounted || isDocumentHidden()) {
      return;
    }
    const jitter = Math.floor(Math.random() * RETRY_JITTER_MS);
    reconnectTimeout = setTimeout(() => {
      void connect();
    }, retryDelayMs + jitter);
    retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_MS);
  };

  const connect = async () => {
    if (!isMounted || isDocumentHidden()) {
      return;
    }
    teardown();
    try {
      const streamUrl = await getUrl();
      if (!isMounted || isDocumentHidden()) {
        return;
      }
      eventSource = new EventSource(streamUrl);
      eventSource.addEventListener("message", (event) => {
        retryDelayMs = INITIAL_RETRY_MS;
        onMessage(String(event.data));
      });
      eventSource.addEventListener("error", () => {
        teardown();
        scheduleReconnect();
      });
    } catch {
      scheduleReconnect();
    }
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      teardown();
    } else {
      retryDelayMs = INITIAL_RETRY_MS;
      void connect();
    }
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", teardown);
  void connect();

  return () => {
    isMounted = false;
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("pagehide", teardown);
    teardown();
  };
}

export function useVisibilityEventSource({
  enabled,
  getUrl,
  onMessage,
}: VisibilityEventSourceOptions): void {
  const getUrlRef = useRef(getUrl);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    getUrlRef.current = getUrl;
    onMessageRef.current = onMessage;
  }, [getUrl, onMessage]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof EventSource === "undefined") {
      return undefined;
    }
    return subscribeVisibilityEventSource(
      () => getUrlRef.current(),
      (data) => onMessageRef.current(data),
    );
  }, [enabled]);
}
