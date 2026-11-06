import type { InlineKeyboardMarkup } from "@/lib/telegram/api";

export function languageKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        { text: "English", callback_data: "lang:en" },
        { text: "हिंदी", callback_data: "lang:hi" },
        { text: "ಕನ್ನಡ", callback_data: "lang:kn" },
      ],
    ],
  };
}

export function confirmKeyboard(draftId: string, labels: { save: string; edit: string; cancel: string }): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        { text: labels.save, callback_data: `save:${draftId}` },
        { text: labels.edit, callback_data: `edit:${draftId}` },
        { text: labels.cancel, callback_data: `cancel:${draftId}` },
      ],
    ],
  };
}

export function undoKeyboard(batchId: string, labels: { undo: string; cancel: string }): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        { text: labels.undo, callback_data: `undo:${batchId}` },
        { text: labels.cancel, callback_data: "undo_cancel" },
      ],
    ],
  };
}

export function dashboardKeyboard(url: string, label: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: label, url }]],
  };
}
