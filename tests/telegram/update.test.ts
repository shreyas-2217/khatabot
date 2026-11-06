import { expect, it } from "vitest";
import { chatIdForUpdate, classifyUpdate, commandOf, parseUpdate } from "@/lib/telegram/update";

it("normalizes ids to strings and classifies updates", () => {
  const update = parseUpdate({
    update_id: 42,
    message: { message_id: 1, chat: { id: 99, type: "private" }, text: "/today@KhataBot" },
  });
  expect(update?.update_id).toBe("42");
  expect(chatIdForUpdate(update!)).toBe("99");
  expect(classifyUpdate(update!)).toBe("command");
  expect(commandOf("/today@KhataBot")).toBe("/today");
});

it("classifies voice and callbacks", () => {
  const voice = parseUpdate({
    update_id: 1,
    message: { message_id: 1, chat: { id: 9, type: "private" }, voice: { file_id: "f", duration: 3 } },
  });
  const callback = parseUpdate({
    update_id: 2,
    callback_query: {
      id: "c",
      data: "save:d1",
      message: { message_id: 2, chat: { id: 9, type: "private" } },
    },
  });
  expect(classifyUpdate(voice!)).toBe("voice");
  expect(classifyUpdate(callback!)).toBe("callback");
  expect(chatIdForUpdate(callback!)).toBe("9");
});
