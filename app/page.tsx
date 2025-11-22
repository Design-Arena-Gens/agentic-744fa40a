"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "sys-1",
      role: "assistant",
      content:
        "Describe the image you want. After it's generated, keep chatting to refine."
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lastUserPrompt = useMemo(() => {
    const rev = [...messages].reverse();
    const found = rev.find((m) => m.role === "user");
    return found?.content ?? "";
  }, [messages]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setError(null);
    const id = crypto.randomUUID();
    const userMsg: ChatMessage = { id, role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg].map(({ role, content }) => ({
            role,
            content
          })),
          currentImage: imageDataUrl
        })
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || `Request failed: ${res.status}`);
      }
      const data: { imageDataUrl: string } = await res.json();
      setImageDataUrl(data.imageDataUrl);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: imageDataUrl ? "Updated the image." : "Generated the image."
        }
      ]);
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setIsLoading(false);
    }
  }, [input, messages, imageDataUrl]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImageDataUrl(result);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Starting from your uploaded image."
        }
      ]);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="page">
      <section className="workspace">
        <div className="image-area">
          {imageDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageDataUrl}
              alt="Generated"
              className="image"
              draggable={false}
            />
          ) : (
            <div className="placeholder">
              <span>No image yet</span>
            </div>
          )}
        </div>
        <div className="tools">
          <button
            className="button secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
          >
            Upload starting image
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
          {imageDataUrl && lastUserPrompt && (
            <button
              className="button"
              onClick={handleSend}
              disabled={isLoading}
              title="Re-apply the last prompt"
            >
              Regenerate
            </button>
          )}
        </div>
      </section>
      <section className="chat">
        <div className="chat-log">
          {messages.map((m) => (
            <div key={m.id} className={`chat-row ${m.role}`}>
              <div className="avatar">{m.role === "user" ? "??" : "??"}</div>
              <div className="bubble">{m.content}</div>
            </div>
          ))}
          {error && <div className="error">{error}</div>}
          {isLoading && <div className="loading">Working...</div>}
        </div>
        <div className="composer">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the image or request a change..."
            disabled={isLoading}
          />
          <button className="button primary" onClick={handleSend} disabled={isLoading}>
            Send
          </button>
        </div>
      </section>
    </div>
  );
}

