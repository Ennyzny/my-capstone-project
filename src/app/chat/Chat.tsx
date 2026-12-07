"use client";

import { useChat } from "@ai-sdk/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { GREETING, LIMITS, SLOW_REPLY_MS, STARTER_PROMPTS } from "@/lib/chat/config";
import { UNANSWERED, classifyChatError } from "@/lib/chat/errors";
import { nextPinned } from "@/lib/chat/scroll";
import { STORAGE_KEY, parseStoredMessages } from "@/lib/chat/storage";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { ChatError } from "./ChatError";
import { PANEL_FRAME, ChatSkeleton } from "./ChatSkeleton";
import { LeadScoreCard } from "./LeadScoreCard";
import { Markdown } from "./Markdown";

function textOf(message: ChatUIMessage): string {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

function ThinkingDots() {
  return (
    <span className="flex items-center gap-1 py-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-2 rounded-full bg-ink-muted motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

/**
 * Mounted only while a reply is pending, so its timer starts and resets with
 * the wait itself. After a while it tells the visitor the wait is not a freeze.
 */
function SlowNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), SLOW_REPLY_MS);
    return () => clearTimeout(id);
  }, []);
  if (!slow) return null;
  return (
    <p
      role="status"
      className="mt-1 pl-1 text-xs text-ink-muted motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"
    >
      Taking longer than usual. You can wait, or press Stop and try again.
    </p>
  );
}

/**
 * Keeps `--vvh` equal to the visual viewport's height. On iOS Safari the
 * on-screen keyboard shrinks the visual viewport but not `100dvh`, which would
 * leave the pinned input hidden behind the keyboard.
 */
function useVisualViewportHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--vvh", `${vv.height}px`);
    update();
    vv.addEventListener("resize", update);
    return () => {
      vv.removeEventListener("resize", update);
      root.style.removeProperty("--vvh");
    };
  }, []);
}

function Bubble({
  role,
  children,
}: {
  role: "user" | "assistant";
  children: React.ReactNode;
}) {
  const isUser = role === "user";
  return (
    <div
      className={`flex motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-base leading-relaxed ${
          isUser
            ? "rounded-br-sm bg-brand text-brand-ink"
            : "rounded-bl-sm border border-line bg-surface-muted text-ink"
        }`}
      >
        <span className="sr-only">{isUser ? "You said: " : "Assistant: "}</span>
        {children}
      </div>
    </div>
  );
}

function ChatPanel({ initialMessages }: { initialMessages: ChatUIMessage[] }) {
  const [stoppedIds, setStoppedIds] = useState<ReadonlySet<string>>(new Set());
  const [input, setInput] = useState("");
  const [showJump, setShowJump] = useState(false);

  const { messages, sendMessage, status, stop, error, regenerate, setMessages, clearError } =
    useChat<ChatUIMessage>({
      messages: initialMessages,
      onFinish: ({ message, isAbort }) => {
        if (!isAbort) return;
        const hasToolCard = message.parts.some((p) => p.type === "tool-scoreLead");
        if (textOf(message).trim() === "" && !hasToolCard) {
          // Stopped before the first token: drop the empty reply entirely.
          setMessages((prev) => prev.filter((m) => m.id !== message.id));
        } else {
          setStoppedIds((prev) => new Set(prev).add(message.id));
        }
      },
    });

  const busy = status === "submitted" || status === "streaming";
  useVisualViewportHeight();

  // ---- scrolling: pin to bottom only while the user is at the bottom ----
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const lastTopRef = useRef(0);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight; // instant: smooth scrolling fights fast token updates
    lastTopRef.current = el.scrollTop;
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const pinned = nextPinned(pinnedRef.current, lastTopRef.current, el);
    pinnedRef.current = pinned;
    lastTopRef.current = el.scrollTop;
    setShowJump(!pinned);
  };

  const jumpToLatest = () => {
    pinnedRef.current = true;
    setShowJump(false);
    scrollToBottom();
  };

  // Runs after every render that changed content (each streamed token).
  useLayoutEffect(() => {
    if (pinnedRef.current) scrollToBottom();
  }, [messages, status, error, scrollToBottom]);

  // ---- persistence: not per token, only when a turn settles ----
  useEffect(() => {
    if (status === "streaming") return;
    try {
      if (messages.length === 0) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      /* storage unavailable (private mode, quota): the chat still works */
    }
  }, [messages, status]);

  // ---- input ----
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = input.trim();
  const canSend = trimmed.length > 0 && !busy;

  const send = (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    pinnedRef.current = true; // sending always follows the new reply
    setShowJump(false);
    sendMessage({ text: value });
    setInput("");
    inputRef.current?.focus();
  };

  const handleStop = () => {
    void stop();
    inputRef.current?.focus();
  };

  const newChat = () => {
    void stop();
    setMessages([]);
    setStoppedIds(new Set());
    clearError();
    setInput("");
    pinnedRef.current = true;
    inputRef.current?.focus();
  };

  // ---- what to render ----
  const last = messages[messages.length - 1];
  const awaitingReply = busy && last?.role === "user";
  const replyHasText = last?.role === "assistant" && textOf(last).length > 0;
  const showDots = busy && !replyHasText;

  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  const failedMessage = lastUserMessage ? textOf(lastUserMessage) : undefined;
  const hasToolPart = last?.parts.some((p) => p.type === "tool-scoreLead") ?? false;
  // Not busy, no error, yet nothing to read: the reply never came (an empty
  // model reply, a stop before the first word, a refresh after a failure).
  const unanswered =
    !busy &&
    !error &&
    last !== undefined &&
    (last.role === "user" ||
      (last.role === "assistant" && textOf(last).length === 0 && !hasToolPart));
  const errorInfo = error
    ? classifyChatError(error, { hadPartialReply: replyHasText })
    : unanswered
      ? UNANSWERED
      : null;

  // One path for every retry: only the failed turn is sent again, and a second
  // click while a request is already running does nothing.
  const retry = () => {
    if (busy) return;
    clearError();
    void regenerate();
  };

  return (
    <div className={PANEL_FRAME}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <h2 className="text-sm font-medium text-ink-muted">Shop assistant</h2>
        <button
          type="button"
          onClick={newChat}
          disabled={messages.length === 0}
          className="min-h-11 rounded-md px-3 text-sm text-ink-muted underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 disabled:no-underline"
        >
          New chat
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Conversation"
          aria-busy={busy}
          tabIndex={0}
          className="h-full space-y-3 overflow-y-auto overscroll-contain px-4 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
        >
          <Bubble role="assistant">{GREETING}</Bubble>

          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => send(prompt)}
                  className="min-h-11 rounded-full border border-line px-4 text-left text-sm text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {messages.map((message, i) => {
            const text = textOf(message);
            if (message.role === "user") {
              return (
                <Bubble key={message.id} role="user">
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {text}
                  </p>
                </Bubble>
              );
            }
            // Keyed by the message it replies to, so the "thinking" bubble and
            // the real reply are the same DOM node: no remount, no flicker.
            // Parts render in order: text bubbles and tool cards interleave.
            const isLast = i === messages.length - 1;
            const hasText = textOf(message).length > 0;
            return (
              <div key={`reply-${messages[i - 1]?.id ?? message.id}`}>
                {message.parts.map((part, j) => {
                  if (part.type === "text") {
                    return part.text ? (
                      <Bubble key={`text-${j}`} role="assistant">
                        <Markdown text={part.text} />
                      </Bubble>
                    ) : null;
                  }
                  if (part.type === "tool-scoreLead") {
                    return (
                      <LeadScoreCard
                        key={part.toolCallId}
                        part={part}
                        retryDisabled={busy}
                        onRetry={retry}
                      />
                    );
                  }
                  return null;
                })}
                {isLast && showDots && !hasText ? (
                  <>
                    <Bubble key="dots" role="assistant">
                      <ThinkingDots />
                    </Bubble>
                    <SlowNotice />
                  </>
                ) : null}
                {stoppedIds.has(message.id) && (
                  <p className="mt-1 pl-1 text-xs text-ink-muted">Stopped</p>
                )}
              </div>
            );
          })}

          {awaitingReply && (
            <div key={`reply-${last.id}`}>
              <Bubble key="dots" role="assistant">
                <ThinkingDots />
              </Bubble>
              <SlowNotice />
            </div>
          )}

          {errorInfo && (
            <ChatError info={errorInfo} failedMessage={failedMessage} onRetry={retry} />
          )}
        </div>

        {showJump && (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150"
          >
            Jump to latest ↓
          </button>
        )}
      </div>

      {/* The log above is aria-busy while tokens arrive, so a screen reader hears the
          finished reply once, not every token. This region says what is happening. */}
      <p role="status" className="sr-only">
        {status === "submitted"
          ? "Assistant is thinking"
          : status === "streaming"
            ? "Assistant is replying"
            : last?.role === "assistant" && stoppedIds.has(last.id)
              ? "Reply stopped"
              : last?.role === "assistant" && textOf(last).length > 0
                ? "Reply complete"
                : ""}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label htmlFor="chat-input" className="mb-1 block text-xs text-ink-muted">
          Your message
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={LIMITS.maxUserChars}
            enterKeyHint="send"
            autoComplete="off"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
              // Keyboard shortcut for Stop, so it works without leaving the field.
              if (e.key === "Escape" && busy) {
                e.preventDefault();
                handleStop();
              }
            }}
            // 16px (text-base) stops iOS Safari zooming the page on focus.
            className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand [field-sizing:content]"
          />
          {busy ? (
            <button
              type="button"
              onClick={handleStop}
              className="min-h-11 min-w-20 rounded-lg border border-ink px-4 text-base font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span aria-hidden="true">■ </span>Stop
              <span className="sr-only"> generating</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="min-h-11 min-w-20 rounded-lg bg-brand px-4 text-base font-medium text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40"
            >
              Send
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Enter to send, Shift+Enter for a new line{busy ? ", Esc to stop" : ""}.
          {input.length > LIMITS.maxUserChars * 0.9 &&
            ` ${input.length}/${LIMITS.maxUserChars}`}
        </p>
      </form>
    </div>
  );
}

const subscribe = () => () => {};

/**
 * Restoring from localStorage only works in the browser, so the panel mounts
 * after hydration and reads storage once in its initial state. The server and
 * the first client render both show the placeholder, so there is no mismatch.
 */
export function Chat() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!mounted) {
    return <ChatSkeleton />;
  }
  return <RestoredChat />;
}

function RestoredChat() {
  const [initial] = useState(() => {
    try {
      return parseStoredMessages(localStorage.getItem(STORAGE_KEY));
    } catch {
      return [];
    }
  });
  return <ChatPanel initialMessages={initial} />;
}
