import OpenAI from "openai";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequestBody = {
  messages?: ChatMessage[];
  systemPrompt?: string;
  documentContext?: string;
};

const MODEL = "gpt-4.1-mini";

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return new Response(
      JSON.stringify({ error: "OPENAI_API_KEY is not configured." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const body = (await request.json()) as ChatRequestBody;
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const systemPrompt = body.systemPrompt?.trim();
  const documentContext = body.documentContext?.trim();

  if (messages.length === 0) {
    return new Response(JSON.stringify({ error: "messages is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const composedSystemPrompt = [
    systemPrompt || "You are a helpful assistant.",
    documentContext
      ? `Use the following uploaded document as your primary knowledge source. If the answer is not in the document, say that clearly.\n\nDocument content:\n${documentContext}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const completion = await openai.chat.completions.create({
    model: MODEL,
    stream: true,
    messages: [
      { role: "system" as const, content: composedSystemPrompt },
      ...messages,
    ],
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const token = chunk.choices[0]?.delta?.content;
          if (!token) continue;

          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ token })}\n\n`),
          );
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown streaming error.";
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ error: message })}\n\n`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
