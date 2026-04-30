"use client";

import { PersonalityOption } from "@/app/types/chat";

type SettingsPanelProps = {
  options: PersonalityOption[];
  selectedId: string;
  onSelect: (id: string) => void;
};

export function SettingsPanel({
  options,
  selectedId,
  onSelect,
}: SettingsPanelProps) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <p className="mb-2 text-sm font-semibold text-zinc-800">Bot personality</p>
      <select
        aria-label="Bot personality selector"
        value={selectedId}
        onChange={(event) => onSelect(event.target.value)}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-indigo-500 focus:ring-2"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </section>
  );
}
