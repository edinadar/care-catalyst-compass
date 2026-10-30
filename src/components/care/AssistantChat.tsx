import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { MessageCircle, X } from "lucide-react";
import { toast } from "sonner";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";

const SUGGESTIONS = [
  "How do I create a case?",
  "Which photo IDs are accepted?",
  "What does Needs Attention mean?",
];

export function AssistantChat() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, stop } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    onError: (error) => {
      toast.error("The assistant could not answer just now. Please try again.");
      console.error("Assistant chat error:", error);
    },
  });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (open) {
      panelRef.current?.querySelector("textarea")?.focus();
    }
  }, [open]);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    void sendMessage({ text: trimmed });
  };

  return (
    <>
      <Button
        type="button"
        size="icon"
        aria-label={open ? "Close assistant" : "Open assistant"}
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 h-12 w-12 rounded-full shadow-lg"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </Button>

      {open && (
        <div
          ref={panelRef}
          className="fixed bottom-20 right-5 z-50 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-xl border bg-card shadow-xl"
          role="dialog"
          aria-label="ClaimRight AI assistant"
        >
          <div className="border-b bg-primary px-4 py-3">
            <p className="text-sm font-semibold text-primary-foreground">ClaimRight Assistant</p>
            <p className="text-xs text-primary-foreground/80">
              Ask me anything about using the app
            </p>
          </div>

          <Conversation className="flex-1">
            <ConversationContent className="gap-4 p-3">
              {messages.length === 0 ? (
                <ConversationEmptyState
                  title="Hi! How can I help?"
                  description="I can explain any page, document or status in ClaimRight AI."
                >
                  <div className="mt-3 flex flex-col gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => send(s)}
                        className="rounded-lg border bg-background px-3 py-2 text-left text-xs text-foreground hover:bg-accent"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </ConversationEmptyState>
              ) : (
                messages.map((message) => (
                  <Message key={message.id} from={message.role}>
                    <MessageContent
                      className={
                        message.role === "user"
                          ? "rounded-lg bg-primary px-3 py-2 text-primary-foreground"
                          : "px-1"
                      }
                    >
                      {message.parts.map((part, i) =>
                        part.type === "text" ? (
                          message.role === "assistant" ? (
                            <MessageResponse key={i}>{part.text}</MessageResponse>
                          ) : (
                            <span key={i} className="text-sm">
                              {part.text}
                            </span>
                          )
                        ) : null,
                      )}
                    </MessageContent>
                  </Message>
                ))
              )}
              {status === "submitted" && <Shimmer className="text-sm">Thinking…</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <div className="border-t p-2">
            <PromptInput
              onSubmit={({ text }) => send(text)}
              className="divide-y-0 rounded-lg border"
            >
              <PromptInputTextarea
                placeholder="Ask about the app…"
                className="min-h-10 text-sm"
                disabled={busy}
              />
              <PromptInputFooter className="justify-end p-1">
                <PromptInputSubmit status={status} onStop={stop} size="icon-sm" />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      )}
    </>
  );
}
