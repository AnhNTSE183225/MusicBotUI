import { act } from "@testing-library/react";

type MessageListener = (event: { data: string }) => void;
type ErrorListener = () => void;

export class MockEventSource {
  static instances: MockEventSource[] = [];
  onmessage: MessageListener | null = null;
  onerror: ErrorListener | null = null;
  url: string;
  private messageListeners = new Set<MessageListener>();
  private errorListeners = new Set<ErrorListener>();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: MessageListener | ErrorListener) {
    if (type === "message") {
      this.messageListeners.add(listener as MessageListener);
    } else if (type === "error") {
      this.errorListeners.add(listener as ErrorListener);
    }
  }

  removeEventListener(type: string, listener: MessageListener | ErrorListener) {
    if (type === "message") {
      this.messageListeners.delete(listener as MessageListener);
    } else if (type === "error") {
      this.errorListeners.delete(listener as ErrorListener);
    }
  }

  emit(data: Record<string, unknown>) {
    const payload = { data: JSON.stringify(data) };
    const handlers: MessageListener[] = [];
    if (this.onmessage) handlers.push(this.onmessage);
    for (const listener of this.messageListeners) handlers.push(listener);
    if (handlers.length === 0) return;
    act(() => {
      for (const handler of handlers) handler(payload);
    });
  }

  close() {
    this.messageListeners.clear();
    this.errorListeners.clear();
  }
}
