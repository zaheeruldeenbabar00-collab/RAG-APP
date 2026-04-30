import mammoth from "mammoth";
import PDFParser from "pdf2json";

const MAX_TEXT_CHARS = 40000;

async function parsePdfText(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const parser = new PDFParser();

    parser.on("pdfParser_dataError", (error) => {
      const parserError =
        error && typeof error === "object" && "parserError" in error
          ? (error as { parserError?: unknown }).parserError
          : undefined;
      const message =
        typeof parserError === "string"
          ? parserError
          : "Failed to parse PDF.";
      reject(new Error(message));
    });

    parser.on("pdfParser_dataReady", () => {
      const raw = parser.getRawTextContent();
      resolve(raw || "");
    });

    parser.parseBuffer(buffer);
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (
      !file ||
      typeof file !== "object" ||
      typeof (file as { arrayBuffer?: unknown }).arrayBuffer !== "function" ||
      typeof (file as { name?: unknown }).name !== "string"
    ) {
      return new Response(JSON.stringify({ error: "A file is required." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const uploadedFile = file as { arrayBuffer: () => Promise<ArrayBuffer>; name: string };
    const buffer = Buffer.from(await uploadedFile.arrayBuffer());
    const lowerName = uploadedFile.name.toLowerCase();

    let extracted = "";

    if (lowerName.endsWith(".pdf")) {
      extracted = await parsePdfText(buffer);
    } else if (lowerName.endsWith(".docx")) {
      const parsed = await mammoth.extractRawText({ buffer });
      extracted = parsed.value;
    } else if (
      lowerName.endsWith(".txt") ||
      lowerName.endsWith(".md") ||
      lowerName.endsWith(".csv")
    ) {
      extracted = buffer.toString("utf-8");
    } else {
      return new Response(
        JSON.stringify({
          error: "Unsupported file type. Use PDF, DOCX, TXT, MD, or CSV.",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const normalized = extracted.replace(/\s+\n/g, "\n").trim();
    const clipped = normalized.slice(0, MAX_TEXT_CHARS);

    if (!clipped) {
      return new Response(
        JSON.stringify({ error: "No readable text found in this file." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
          filename: uploadedFile.name,
        content: clipped,
        clipped: normalized.length > MAX_TEXT_CHARS,
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Document parsing failed.";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
