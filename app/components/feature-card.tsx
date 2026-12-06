interface FeatureCardProps {
  icon: string;
  title: string;
  description: string;
}

export function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="card group p-6 transition-all hover:shadow-lg hover:-translate-y-0.5">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-800/10 text-2xl transition-transform group-hover:scale-110">
        {icon}
      </div>
      <h3 className="mb-2 font-semibold text-slate-900">{title}</h3>
      <p className="text-sm leading-relaxed text-slate-600">{description}</p>
    </div>
  );
}
