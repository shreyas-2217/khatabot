"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  id: number;
  type: "user" | "bot";
  text: string;
  buttons?: { label: string; action: string }[];
  timestamp: Date;
}

const DEMO_RESPONSES: Record<string, { text: string; buttons?: { label: string; action: string }[] }> = {
  "/start": {
    text: "Choose the language you want to use.",
    buttons: [
      { label: "English", action: "lang:en" },
      { label: "हिंदी", action: "lang:hi" },
      { label: "ಕನ್ನಡ", action: "lang:kn" },
    ],
  },
  "lang:en": {
    text: "What is your shop name? Send it as a text message.",
  },
  "lang:hi": {
    text: "आपकी दुकान का नाम क्या है? टेक्स्ट में भेजें।",
  },
  shop_name: {
    text: "Welcome, {name}! Send a sale, expense, or credit in English, Hindi, or Kannada — by text or voice.\n\nTry: \"5 biscuit packets sold 50 rupees\" or \"bought rice 2000\".",
  },
  sale: {
    text: "📝 <b>Sale</b>\nItem: Biscuit packets\nQuantity: 5\nAmount: ₹50\n\n<b>Total: ₹50</b>\n\nSave this entry?",
    buttons: [
      { label: "✓ Save", action: "save" },
      { label: "✎ Edit", action: "edit" },
      { label: "✕ Cancel", action: "cancel" },
    ],
  },
  expense: {
    text: "📝 <b>Expense</b>\nItem: Rice\nAmount: ₹2000\n\n<b>Total: ₹2000</b>\n\nSave this entry?",
    buttons: [
      { label: "✓ Save", action: "save" },
      { label: "✎ Edit", action: "edit" },
      { label: "✕ Cancel", action: "cancel" },
    ],
  },
  credit: {
    text: "📝 <b>Credit given</b>\nParty: Ramesh\nAmount: ₹300\n\n<b>Total: ₹300</b>\n\nSave this entry?",
    buttons: [
      { label: "✓ Save", action: "save" },
      { label: "✎ Edit", action: "edit" },
      { label: "✕ Cancel", action: "cancel" },
    ],
  },
  save: {
    text: "✅ Saved.",
  },
  cancel: {
    text: "Cancelled.",
  },
  edit: {
    text: "Send the entry again with the correction.",
  },
  "/today": {
    text: "📒 <b>Demo Kirana</b> — Today\n\nSales: ₹2,350\nExpenses: ₹800\nProfit: ₹1,550\nEntries: 12\n\nTop items: Biscuits (₹450), Tea (₹320), Bread (₹280)\nCredit given today: ₹300\nOutstanding credit: ₹1,200",
  },
  "/summary": {
    text: "📒 <b>Demo Kirana</b> — Today's summary\n\nSales: ₹2,350\nExpenses: ₹800\nProfit: ₹1,550\nEntries: 12\n\nTop items: Biscuits (₹450), Tea (₹320), Bread (₹280)\nCredit given today: ₹300\nOutstanding credit: ₹1,200",
  },
  "/dashboard": {
    text: "Your dashboard link is valid for 7 days.",
    buttons: [{ label: "📊 Open dashboard", action: "dashboard" }],
  },
  "/help": {
    text: "Here is what I can do:\n• Send a sale, expense, or credit in text or voice\n• /today — today's totals\n• /summary — this evening's summary\n• /dashboard — open your dashboard\n• /undo — remove the last saved batch\n• /cancel — discard a pending entry\n• /language — change language\n\nEvery entry is shown to you before it is saved.",
  },
  "/undo": {
    text: "Undo these 2 entries?\n\n• Sale: Biscuits ₹50\n• Expense: Rice ₹2000",
    buttons: [
      { label: "↩ Undo", action: "undone" },
      { label: "Keep", action: "kept" },
    ],
  },
  undone: {
    text: "Undone.",
  },
  kept: {
    text: "Kept.",
  },
  dashboard: {
    text: "🔗 Opening dashboard preview...",
  },
};

const SUGGESTIONS = [
  { label: "/start", hint: "Begin setup" },
  { label: "5 biscuits sold 50 rupees", hint: "Record a sale" },
  { label: "bought rice 2000", hint: "Record expense" },
  { label: "Ramesh took 300 on credit", hint: "Credit entry" },
  { label: "/today", hint: "Today's summary" },
  { label: "/dashboard", hint: "Open dashboard" },
  { label: "/undo", hint: "Undo last" },
];

function parseMessage(input: string): string {
  const lower = input.toLowerCase().trim();
  if (lower === "/start") return "/start";
  if (lower === "/today") return "/today";
  if (lower === "/summary") return "/summary";
  if (lower === "/dashboard") return "/dashboard";
  if (lower === "/help") return "/help";
  if (lower === "/undo") return "/undo";
  if (lower.includes("sold") || lower.includes("biscuit") || lower.includes("sale")) return "sale";
  if (lower.includes("bought") || lower.includes("rice") || lower.includes("expense")) return "expense";
  if (lower.includes("credit") || lower.includes("udhaar") || lower.includes("ramesh")) return "credit";
  return "shop_name";
}

export function DemoChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      type: "bot",
      text: "👋 Welcome to the KhataBot demo!\n\nThis is a simulation of how the bot works in Telegram. Try sending /start to begin, or tap one of the suggestions below.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [shopName, setShopName] = useState<string | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<"start" | "language" | "name" | "ready">("start");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const addBotMessage = (responseKey: string, customText?: string) => {
    setIsTyping(true);
    // Use a fixed delay for consistent behavior
    const delay = 800;
    setTimeout(() => {
      const response = DEMO_RESPONSES[responseKey];
      if (response) {
        let text = customText || response.text;
        if (shopName) {
          text = text.replace("{name}", shopName);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            type: "bot",
            text,
            buttons: response.buttons,
            timestamp: new Date(),
          },
        ]);
      }
      setIsTyping(false);
    }, delay);
  };

  const handleSend = (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText) return;

    setMessages((prev) => [
      ...prev,
      { id: Date.now(), type: "user", text: messageText, timestamp: new Date() },
    ]);
    setInput("");

    if (onboardingStep === "name") {
      setShopName(messageText);
      setOnboardingStep("ready");
      setTimeout(() => {
        setIsTyping(true);
        setTimeout(() => {
          const response = DEMO_RESPONSES.shop_name;
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now(),
              type: "bot",
              text: response.text.replace("{name}", messageText),
              timestamp: new Date(),
            },
          ]);
          setIsTyping(false);
        }, 800);
      }, 100);
      return;
    }

    const responseKey = parseMessage(messageText);
    if (responseKey === "/start") {
      setOnboardingStep("language");
    }
    addBotMessage(responseKey);
  };

  const handleButtonClick = (action: string) => {
    if (action.startsWith("lang:")) {
      setOnboardingStep("name");
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          type: "user",
          text: action === "lang:en" ? "English" : action === "lang:hi" ? "हिंदी" : "ಕನ್ನಡ",
          timestamp: new Date(),
        },
      ]);
      addBotMessage(action);
      return;
    }

    if (action === "dashboard") {
      window.open("/dashboard-demo", "_blank");
      addBotMessage(action);
      return;
    }

    addBotMessage(action);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="mx-auto flex h-[600px] max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-100 bg-teal-800 px-4 py-3 text-white">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-lg">
          📒
        </div>
        <div className="flex-1">
          <div className="font-semibold">KhataBot</div>
          <div className="text-xs text-teal-100">Demo • Interactive Simulation</div>
        </div>
        <div className="h-2 w-2 rounded-full bg-green-400" title="Online" />
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#f0ebe3] p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2 ${
                msg.type === "user"
                  ? "rounded-br-md bg-teal-700 text-white"
                  : "rounded-bl-md bg-white text-slate-800 shadow-sm"
              }`}
            >
              <div
                className="whitespace-pre-wrap text-sm"
                dangerouslySetInnerHTML={{
                  __html: msg.text
                    .replace(/</g, "&lt;")
                    .replace(/&lt;b&gt;/g, "<b>")
                    .replace(/&lt;\/b&gt;/g, "</b>"),
                }}
              />
              {msg.buttons && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {msg.buttons.map((btn) => (
                    <button
                      key={btn.action}
                      onClick={() => handleButtonClick(btn.action)}
                      className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition hover:bg-teal-100"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              )}
              <div
                className={`mt-1 text-[10px] ${
                  msg.type === "user" ? "text-teal-200" : "text-slate-400"
                }`}
              >
                {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "0ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "150ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestions */}
      <div className="flex gap-2 overflow-x-auto border-t border-slate-100 bg-white/80 px-3 py-2">
        {SUGGESTIONS.slice(0, 4).map((s) => (
          <button
            key={s.label}
            onClick={() => handleSend(s.label)}
            className="flex-shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-teal-300 hover:bg-teal-50"
            title={s.hint}
          >
            {s.label.length > 20 ? s.label.slice(0, 20) + "…" : s.label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 border-t border-slate-100 bg-white p-3">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
        />
        <button
          onClick={() => handleSend()}
          disabled={!input.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
}
