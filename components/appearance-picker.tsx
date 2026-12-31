"use client";

import { useSyncExternalStore } from "react";
import type { AppearanceControl, ColorModeSetting } from "@/games/types";

const MODES: readonly { id: ColorModeSetting; name: string }[] = [
  { id: "auto", name: "AUTO" },
  { id: "dark", name: "OSCURO" },
  { id: "light", name: "CLARO" },
];

/** Selector de skin y de modo de color del juego. */
export function AppearancePicker({ control }: { control: AppearanceControl }) {
  const { skinId, mode } = useSyncExternalStore(
    control.subscribe,
    control.get,
    control.get,
  );

  return (
    <>
      <OptionGroup
        label="Skin"
        options={control.skins}
        value={skinId}
        onSelect={control.setSkin}
      />
      <OptionGroup
        label="Modo"
        options={MODES}
        value={mode}
        onSelect={control.setMode}
      />
    </>
  );
}

function OptionGroup<Id extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: readonly { id: Id; name: string }[];
  value: Id;
  onSelect: (id: Id) => void;
}) {
  return (
    <div className="look-group" role="group" aria-label={label}>
      <span className="look-label" aria-hidden="true">
        {label}
      </span>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="look-option"
          aria-pressed={option.id === value}
          onClick={(event) => {
            // Sin foco en el botón, Espacio vuelve a ser del juego.
            event.currentTarget.blur();
            onSelect(option.id);
          }}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
