"use client";

import { useState } from "react";
import { Logo } from "@/components/logo";

const iconButton = "rounded-lg p-1.5 text-nav-muted transition hover:bg-nav-hover hover:text-nav-fg";

export function Sidebar({
  children,
  footer,
  labels,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
  labels: { open: string; close: string; toggle: string };
}) {
  const [open, setOpen] = useState(false);

  function toggleCollapsed() {
    const root = document.documentElement;
    const collapsed = root.dataset.sidebar !== "collapsed";
    if (collapsed) {
      root.dataset.sidebar = "collapsed";
    } else {
      delete root.dataset.sidebar;
    }
    try {
      localStorage.setItem("chauffy_sidebar", collapsed ? "collapsed" : "expanded");
    } catch {}
  }

  function closeOnLink(event: React.MouseEvent<HTMLElement>) {
    if (event.target instanceof Element && event.target.closest("a")) {
      setOpen(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-nav-line bg-nav px-4 py-3 text-nav-fg md:hidden">
        <button type="button" aria-label={labels.open} aria-expanded={open} onClick={() => setOpen(true)} className={iconButton}>
          <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <Logo />
      </header>

      {open && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" aria-hidden="true" onClick={() => setOpen(false)} />}

      <aside
        data-sidebar-root
        onClick={closeOnLink}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col gap-6 overflow-y-auto bg-nav p-4 text-nav-fg transition-[transform,width] duration-200 md:sticky md:top-0 md:z-auto md:h-screen md:w-60 md:shrink-0 md:translate-x-0 md:self-start md:p-5 md:collapsed:w-16 md:collapsed:px-2 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between gap-2 md:collapsed:flex-col">
          <Logo />
          <button type="button" aria-label={labels.close} onClick={() => setOpen(false)} className={`${iconButton} md:hidden`}>
            <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={labels.toggle}
            title={labels.toggle}
            onClick={toggleCollapsed}
            className={`${iconButton} hidden md:block`}
          >
            <svg viewBox="0 0 24 24" fill="none" className="size-5 md:collapsed:rotate-180" aria-hidden="true">
              <path d="M15 6l-6 6 6 6M20 4v16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {children}
        <div className="mt-auto space-y-4 border-t border-nav-line pt-4">{footer}</div>
      </aside>
    </>
  );
}
