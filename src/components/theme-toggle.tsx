"use client";

export function ThemeToggle({
  labels,
  tone = "light",
}: {
  labels: { dark: string; light: string };
  tone?: "light" | "nav";
}) {
  function toggle() {
    const root = document.documentElement;
    const dark = root.classList.toggle("dark");
    try {
      localStorage.setItem("chauffy_theme", dark ? "dark" : "light");
    } catch {}
  }

  const style =
    tone === "nav"
      ? "text-nav-muted hover:bg-nav-hover hover:text-nav-fg md:collapsed:justify-center md:collapsed:px-0"
      : "text-slate-500 hover:bg-slate-200 hover:text-slate-900";

  return (
    <button
      type="button"
      onClick={toggle}
      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold transition ${style}`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-4 shrink-0 dark:hidden" aria-hidden="true">
        <path
          d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <svg viewBox="0 0 24 24" fill="none" className="hidden size-4 shrink-0 dark:block" aria-hidden="true">
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className={tone === "nav" ? "md:collapsed:sr-only" : "sr-only"}>
        <span className="dark:hidden">{labels.dark}</span>
        <span className="hidden dark:inline">{labels.light}</span>
      </span>
    </button>
  );
}
