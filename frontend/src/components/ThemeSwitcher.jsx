import { CheckIcon, ChevronDownIcon, PaletteIcon } from "lucide-react";
import { APP_THEMES, useTheme } from "../hooks/useTheme";

function ThemeSwatches({ colors }) {
  return (
    <div className="flex shrink-0 items-center -space-x-2">
      {colors.map((color) => (
        <span
          key={color}
          className="size-5 rounded-full border-2 border-base-100 shadow-sm"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export default function ThemeSwitcher({
  compact = false,
  align = "end",
  className = "",
  buttonClassName = "",
}) {
  const { theme, setTheme, activeTheme } = useTheme();
  const alignClass = align === "start" ? "dropdown-start" : "dropdown-end";
  const wrapperClassName = ["dropdown", alignClass, className].filter(Boolean).join(" ");
  const triggerClassName = [
    "btn btn-ghost btn-sm rounded-xl border border-base-300/70 bg-base-100/70 px-3 hover:bg-base-200/90",
    buttonClassName,
  ].filter(Boolean).join(" ");

  return (
    <div className={wrapperClassName}>
      <button type="button" tabIndex={0} className={triggerClassName}>
        <PaletteIcon className="size-4 text-primary" />
        {!compact && <span className="hidden sm:inline">Theme</span>}
        <span className="hidden lg:inline text-base-content/60">{activeTheme.label}</span>
        <ChevronDownIcon className="size-4 text-base-content/45" />
      </button>

      <div className="dropdown-content z-[80] mt-3 w-80 max-w-[calc(100vw-1rem)] rounded-3xl border border-base-300 bg-base-100/96 p-2 shadow-2xl backdrop-blur-xl">
        <div className="px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-base-content/45">Appearance</p>
          <p className="mt-1 text-sm text-base-content/65">Choose the look that fits how you want to work. Your choice stays saved on this device.</p>
        </div>

        <div className="mt-1 grid gap-1.5">
          {APP_THEMES.map((themeOption) => {
            const isActive = theme === themeOption.name;
            return (
              <button
                key={themeOption.name}
                type="button"
                onClick={(event) => {
                  setTheme(themeOption.name);
                  event.currentTarget.blur();
                }}
                className={[
                  "flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all",
                  isActive
                    ? "border-primary/40 bg-primary/10 shadow-sm"
                    : "border-transparent hover:border-base-300 hover:bg-base-200/70",
                ].join(" ")}
              >
                <ThemeSwatches colors={themeOption.swatches} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{themeOption.label}</span>
                    {isActive && <span className="badge badge-primary badge-xs">Active</span>}
                  </div>
                  <p className="text-xs text-base-content/55">{themeOption.description}</p>
                </div>

                {isActive ? (
                  <CheckIcon className="size-4 shrink-0 text-primary" />
                ) : (
                  <span className="size-4 shrink-0 rounded-full border border-base-300" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}