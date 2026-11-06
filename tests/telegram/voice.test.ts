import { expect, it, vi } from "vitest";
import {
  readVoice,
  VoiceDownloadError,
  VoiceTooLargeError,
} from "@/lib/telegram/voice";
import { handleLedgerMessage } from "@/lib/telegram/ledger";
import { makeCtx, makeShop, voiceMessage, voiceResult } from "../helpers/fakes";

it("rejects a voice note over the byte limit before downloading", async () => {
  const { ctx, telegram } = makeCtx();
  await expect(
    readVoice(ctx, { file_id: "f", duration: 5, file_size: 6_000_000 }),
  ).rejects.toBeInstanceOf(VoiceTooLargeError);
  expect(telegram.calls.some((call) => call.method === "getFile")).toBe(false);
});

it("downloads a small voice note as audio/ogg", async () => {
  const { ctx } = makeCtx();
  const audio = await readVoice(ctx, {
    file_id: "f",
    duration: 3,
    file_size: 100,
    mime_type: "audio/ogg",
  });
  expect(audio.mimeType).toBe("audio/ogg");
  expect(audio.data.byteLength).toBe(3);
});

it("reports a failed file lookup as a download error", async () => {
  const { ctx, telegram } = makeCtx();
  telegram.getFile = vi.fn(async () => {
    throw new Error("telegram down");
  });
  await expect(readVoice(ctx, { file_id: "f", duration: 3 })).rejects.toBeInstanceOf(
    VoiceDownloadError,
  );
});

it("reports a failed file download as a download error", async () => {
  const { ctx, telegram } = makeCtx();
  telegram.downloadFile = vi.fn(async () => {
    throw new Error("network");
  });
  await expect(readVoice(ctx, { file_id: "f", duration: 3 })).rejects.toBeInstanceOf(
    VoiceDownloadError,
  );
});

it("rejects a downloaded file that exceeds the byte limit", async () => {
  const { ctx, telegram } = makeCtx();
  telegram.downloadFile = vi.fn(async () => new Uint8Array(11));
  await expect(
    readVoice(ctx, { file_id: "f", duration: 3, file_size: 10 }, 10),
  ).rejects.toBeInstanceOf(VoiceTooLargeError);
});

it("parses a voice note and shows the transcript", async () => {
  const { ctx, repos, telegram } = makeCtx({
    parser: voiceResult("sale", "biscuit", 50, "paanch biscuit becha pachaas rupaye"),
  });
  await handleLedgerMessage(ctx, makeShop(), voiceMessage());
  expect(ctx.parser?.parseVoice).toHaveBeenCalledOnce();
  expect(repos.state.drafts[0]).toMatchObject({
    source: "voice",
    transcript: "paanch biscuit becha pachaas rupaye",
  });
  expect(telegram.calls.at(-1)?.text).toContain("Heard:");
});
