import { NextRequest, NextResponse } from "next/server";

const GOOGLE_API_KEY =
  process.env.GOOGLE_API_KEY ||
  "AIzaSyCmcrAhT9oCOXugfhJW_PZAsAWknIV3NNg";

// Prefer Imagen 3.0 family. Fall back to 2.5 if necessary.
const TEXT_TO_IMAGE_MODEL = "imagen-3.0-generate-002";
const EDIT_IMAGE_MODEL = "imagen-3.0-edit-001";

type Role = "user" | "assistant";
type InMessage = { role: Role; content: string };

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { messages, currentImage } = (await req.json()) as {
      messages: InMessage[];
      currentImage?: string | null;
    };
    if (!messages?.length) {
      return NextResponse.json(
        { error: "No prompt provided" },
        { status: 400 }
      );
    }
    const latestUser = [...messages].reverse().find((m) => m.role === "user");
    if (!latestUser?.content?.trim()) {
      return NextResponse.json(
        { error: "No user content in messages" },
        { status: 400 }
      );
    }
    const prompt = latestUser.content.trim();

    if (!GOOGLE_API_KEY) {
      return NextResponse.json(
        { error: "Missing GOOGLE_API_KEY server configuration" },
        { status: 500 }
      );
    }

    const width = 1024;
    const height = 1024;

    const apiBase =
      "https://generativelanguage.googleapis.com/v1beta/models";

    if (currentImage && currentImage.startsWith("data:image/")) {
      // Edit existing image with a new instruction
      const base64 = currentImage.split(",")[1];
      const editUrl = `${apiBase}/imagegeneration:edit?key=${encodeURIComponent(
        GOOGLE_API_KEY
      )}`;
      const body = {
        model: EDIT_IMAGE_MODEL,
        prompt: { text: prompt },
        image: {
          bytesBase64Encoded: base64
        },
        imageEditConfig: {
          // No mask by default; full-image guided edit
          // mask: { bytesBase64Encoded: "" }
        },
        imageGenerationConfig: {
          numberOfImages: 1,
          width,
          height
        }
      };
      const res = await fetch(editUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const txt = await res.text();
        return NextResponse.json(
          { error: `Edit request failed: ${res.status} ${txt}` },
          { status: 500 }
        );
      }
      const json = (await res.json()) as any;
      const b64 =
        json?.images?.[0]?.image?.bytesBase64Encoded ||
        json?.image?.image?.bytesBase64Encoded ||
        json?.images?.[0]?.bytesBase64Encoded;
      if (!b64) {
        return NextResponse.json(
          { error: "Edit response missing image data" },
          { status: 500 }
        );
      }
      const dataUrl = `data:image/png;base64,${b64}`;
      return NextResponse.json({ imageDataUrl: dataUrl });
    } else {
      // Generate new image from text
      const genUrl = `${apiBase}/imagegeneration:generate?key=${encodeURIComponent(
        GOOGLE_API_KEY
      )}`;
      const body = {
        model: TEXT_TO_IMAGE_MODEL,
        prompt: { text: prompt },
        imageGenerationConfig: {
          numberOfImages: 1,
          width,
          height
        }
      };
      const res = await fetch(genUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const txt = await res.text();
        return NextResponse.json(
          { error: `Generate request failed: ${res.status} ${txt}` },
          { status: 500 }
        );
      }
      const json = (await res.json()) as any;
      const b64 =
        json?.images?.[0]?.image?.bytesBase64Encoded ||
        json?.image?.image?.bytesBase64Encoded ||
        json?.images?.[0]?.bytesBase64Encoded;
      if (!b64) {
        return NextResponse.json(
          { error: "Generate response missing image data" },
          { status: 500 }
        );
      }
      const dataUrl = `data:image/png;base64,${b64}`;
      return NextResponse.json({ imageDataUrl: dataUrl });
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unexpected error" },
      { status: 500 }
    );
  }
}

