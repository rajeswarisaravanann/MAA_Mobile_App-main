import { apiBaseUrl } from "@/constants/theme";
import { Buffer } from "buffer";

export type ChatMessageContent = 
  | string 
  | { type: "image"; image_url: { url: string } };

export type ChatMessage = { 
  role: "system" | "user" | "assistant"; 
  content: ChatMessageContent | ChatMessageContent[];
};

export type ChatMedia = { type: "image" | "video" | "web"; title: string; url: string };
export type ChatSource = { title: string; url: string };
export type ChatResult = { text: string; sources?: ChatSource[]; media?: ChatMedia[] };

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      headers: {
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      ...options
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `Request failed with ${response.status}`);
    }

    return response.json() as Promise<T>;
  } finally {
    clearTimeout(id);
  }
}

export async function convertFileUriToBase64(uri: string): Promise<string> {
  try {
    // Try using expo-file-system if available
    const FileSystem = require("expo-file-system");
    if (FileSystem && FileSystem.readAsStringAsync) {
      return FileSystem.readAsStringAsync(uri, { encoding: "base64" });
    }
  } catch {
    // Fallback if expo-file-system is not available
  }

  // For file:// URIs, attempt to fetch and convert to base64
  if (uri.startsWith("file://")) {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(",")[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.warn("Could not convert file URI to base64:", err);
      throw err;
    }
  }

  // If URI is already a data URL, extract the base64 part
  if (uri.startsWith("data:")) {
    const matches = uri.match(/data:.*;base64,(.*)/);
    if (matches) {
      return matches[1];
    }
  }

  throw new Error("Unable to convert URI to base64");
}

export async function fetchAffirmation() {
  return request<{ text: string }>("/affirmation");
}

export async function sendChat(messages: ChatMessage[], language: string) {
  return request<ChatResult>("/chat", {
    method: "POST",
    body: JSON.stringify({ messages, language, web_search: true })
  });
}

export async function streamChat(
  messages: ChatMessage[],
  language: string,
  handlers: {
    onToken: (token: string) => void;
    onDone: (result: ChatResult) => void;
    onError: (message: string) => void;
  }
) {
  const response = await fetch(`${apiBaseUrl}/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ messages, language, web_search: true })
  });

  if (!response.ok || !response.body) {
    const body = await response.text();
    throw new Error(body || "Streaming request failed");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let eventName = "message";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      const lines = frame.split("\n");
      let dataPayload = "";

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        }
        if (line.startsWith("data:")) {
          dataPayload += line.slice(5).trim();
        }
      }

      if (!dataPayload) continue;

      try {
        const parsed = JSON.parse(dataPayload) as ChatResult & { message?: string };
        if (eventName === "token") {
          handlers.onToken(parsed.text ?? "");
        } else if (eventName === "done") {
          handlers.onDone(parsed);
        } else if (eventName === "error") {
          handlers.onError(parsed.message ?? "Streaming error");
        }
      } catch {
        handlers.onError("Could not parse streaming payload");
      }
    }
  }
}

export async function transcribeAudio(audioBase64: string, mimeType: string, language: string) {
  return request<{ text: string }>("/stt", {
    method: "POST",
    body: JSON.stringify({
      audio_base64: audioBase64,
      mime_type: mimeType,
      language,
    })
  });
}

export async function requestTts(text: string, voice: string) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`${apiBaseUrl}/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({ text, voice })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(body || "TTS generation failed");
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const base64 = Buffer.from(bytes).toString("base64");
    return { base64, mimeType: "audio/wav" as const };
  } finally {
    clearTimeout(id);
  }
}
