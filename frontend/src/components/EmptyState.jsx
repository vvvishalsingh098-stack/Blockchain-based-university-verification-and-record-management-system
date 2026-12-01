import { Inbox } from "lucide-react";

export default function EmptyState({ title, description, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-1 text-sm font-semibold text-navy-950">{title}</p>
      {description && (
        <p className="max-w-md text-sm leading-6 text-slate-500">{description}</p>
      )}
    </div>
  );
}
