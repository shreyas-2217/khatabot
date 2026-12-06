const stats = [
  { value: "137", label: "Test Cases" },
  { value: "3", label: "Languages" },
  { value: "100%", label: "Free Tier" },
  { value: "<1s", label: "Response Time" },
];

export function Stats() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="text-center">
          <div className="text-3xl font-bold text-teal-800">{stat.value}</div>
          <div className="mt-1 text-sm text-slate-600">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}
