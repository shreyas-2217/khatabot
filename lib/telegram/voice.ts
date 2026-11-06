import type { BotContext } from "@/lib/telegram/context";
import type { TelegramVoice } from "@/lib/telegram/update";

export const MAX_VOICE_BYTES = 5 * 1024 * 1024;

export class VoiceTooLargeError extends Error {
  constructor() {
    super("Voice note is too large");
    this.name = "VoiceTooLargeError";
  }
}

export class VoiceDownloadError extends Error {
  constructor() {
    super("Voice note download failed");
    this.name = "VoiceDownloadError";
  }
}

export async function readVoice(
  ctx: BotContext,
  voice: TelegramVoice,
  maxBytes: number = MAX_VOICE_BYTES,
): Promise<{ data: Uint8Array; mimeType: string }> {
  if (voice.file_size != null && voice.file_size > maxBytes) {
    throw new VoiceTooLargeError();
  }

  let filePath: string;
  let fileSize: number | null;
  try {
    const file = await ctx.telegram.getFile(voice.file_id);
    filePath = file.filePath;
    fileSize = file.fileSize;
  } catch {
    throw new VoiceDownloadError();
  }

  if (fileSize != null && fileSize > maxBytes) throw new VoiceTooLargeError();

  let data: Uint8Array;
  try {
    data = await ctx.telegram.downloadFile(filePath);
  } catch {
    throw new VoiceDownloadError();
  }

  if (data.byteLength > maxBytes) throw new VoiceTooLargeError();

  return { data, mimeType: voice.mime_type ?? "audio/ogg" };
}
