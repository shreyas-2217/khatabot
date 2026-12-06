interface TechBadge {
  name: string;
  icon: string;
  color: string;
}

const techs: TechBadge[] = [
  { name: "Next.js 16", icon: "▲", color: "bg-black text-white" },
  { name: "React 19", icon: "⚛", color: "bg-sky-500 text-white" },
  { name: "TypeScript", icon: "TS", color: "bg-blue-600 text-white" },
  { name: "Tailwind 4", icon: "🎨", color: "bg-cyan-500 text-white" },
  { name: "Postgres", icon: "🐘", color: "bg-blue-800 text-white" },
  { name: "Gemini AI", icon: "✨", color: "bg-purple-600 text-white" },
  { name: "Telegram", icon: "✈", color: "bg-sky-400 text-white" },
  { name: "Vercel", icon: "▲", color: "bg-slate-800 text-white" },
];

export function TechStack() {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {techs.map((tech) => (
        <span
          key={tech.name}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${tech.color}`}
        >
          <span>{tech.icon}</span>
          {tech.name}
        </span>
      ))}
    </div>
  );
}
