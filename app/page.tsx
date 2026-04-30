"use client";

import { FormEvent, useMemo, useState } from "react";

import { ChatWindow } from "@/app/components/ChatWindow";
import { SettingsPanel } from "@/app/components/SettingsPanel";
import { ChatMessage, PersonalityOption } from "@/app/types/chat";

const personalityOptions: PersonalityOption[] = [
  {
    id: "helpful-coder",
    label: "Helpful coding assistant",
    prompt:
      "You are a helpful coding assistant. Give concise, accurate guidance and explain trade-offs clearly.",
  },
  {
    id: "sarcastic-poet",
    label: "Sarcastic poet",
    prompt:
      "You are a sarcastic poet. Reply with playful wit and poetic language while still being useful.",
  },
];

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [activePersonalityId, setActivePersonalityId] = useState(
    personalityOptions[0].id,
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentContext, setDocumentContext] = useState("");

  const activePrompt = useMemo(
    () =>
      personalityOptions.find((option) => option.id === activePersonalityId)
        ?.prompt ?? personalityOptions[0].prompt,
    [activePersonalityId],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isStreaming || !documentContext) {
      return;
    }

    setErrorMessage("");
    setInput("");

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: trimmedInput },
    ];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setIsStreaming(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages,
          systemPrompt: activePrompt,
          documentContext,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to start streaming response.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const eventChunk of events) {
          if (!eventChunk.startsWith("data: ")) continue;
          const payload = eventChunk.slice(6);

          if (payload === "[DONE]") {
            setIsStreaming(false);
            return;
          }

          const parsed = JSON.parse(payload) as { token?: string; error?: string };
          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (!parsed.token) continue;

          setMessages((current) => {
            if (current.length === 0) return current;
            const updated = [...current];
            const lastIndex = updated.length - 1;
            updated[lastIndex] = {
              ...updated[lastIndex],
              content: `${updated[lastIndex].content}${parsed.token}`,
            };
            return updated;
          });
        }
      }
    } catch (error) {
      setMessages((current) => {
        if (current.length === 0) return current;
        const updated = [...current];
        const lastIndex = updated.length - 1;
        if (!updated[lastIndex].content.trim()) {
          updated[lastIndex] = {
            role: "assistant",
            content: "I ran into an error while streaming a response.",
          };
        }
        return updated;
      });
      setErrorMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setIsStreaming(false);
    }
  };

  const handleUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setErrorMessage("Please select a file first.");
      return;
    }

    setIsUploading(true);

    try {
      const response = await fetch("/api/document", {
        method: "POST",
        body: formData,
      });
      const parsed = (await response.json()) as {
        filename?: string;
        content?: string;
        clipped?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(parsed.error || "Failed to process document.");
      }

      if (!parsed.content || !parsed.filename) {
        throw new Error("No content was extracted from the document.");
      }

      setDocumentName(parsed.filename);
      setDocumentContext(parsed.content);
      setMessages([]);
      if (parsed.clipped) {
        setErrorMessage(
          "Large document detected. Only the first part was loaded for chat context.",
        );
      }
    } catch (error) {
      setDocumentName("");
      setDocumentContext("");
      setErrorMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-zinc-900">QuickChat UI</h1>
        <p className="text-sm text-zinc-600">
          A frontend-first chat interface with streaming responses and markdown
          rendering.
        </p>
      </header>

      <SettingsPanel
        options={personalityOptions}
        selectedId={activePersonalityId}
        onSelect={setActivePersonalityId}
      />

      <form
        onSubmit={handleUpload}
        className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm"
      >
        <p className="mb-2 text-sm font-semibold text-zinc-800">
          1) Upload your document first
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            name="file"
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
          />
          <button
            type="submit"
            disabled={isUploading}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? "Uploading..." : "Upload"}
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-600">
          {documentName
            ? `Loaded: ${documentName}`
            : "No document loaded yet."}
        </p>
      </form>

      <ChatWindow messages={messages} />

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm"
      >
        <p className="mb-2 text-sm font-semibold text-zinc-800">
          2) Ask questions about the uploaded content
        </p>
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <div className="flex gap-2">
          <textarea
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Send a message..."
            className="min-h-12 flex-1 resize-y rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none ring-indigo-500 focus:ring-2"
            rows={2}
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim() || !documentContext}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isStreaming ? "Streaming..." : "Send"}
          </button>
        </div>
        {errorMessage ? (
          <p className="mt-2 text-xs text-red-600">{errorMessage}</p>
        ) : null}
      </form>
    </main>
  );
}
