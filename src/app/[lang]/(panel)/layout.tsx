import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NavLinks, NavSkeleton } from "@/components/nav-links";
import { PageSkeleton } from "@/components/page-skeleton";
import { Sidebar } from "@/components/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { requireStaff } from "@/lib/auth";
import { menuVisibility, navKeys } from "@/lib/menu-access";
import { canEdit } from "@/lib/staff";

export default async function PanelLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <Sidebar
        labels={{ open: t.common.openMenu, close: t.common.closeMenu, toggle: t.common.toggleSidebar }}
        footer={
          <>
            <LanguageSwitcher current={locale} label={t.language.label} names={t.language.names} tone="nav" />
            <ThemeToggle labels={{ dark: t.common.darkMode, light: t.common.lightMode }} tone="nav" />
            <Suspense fallback={<div className="h-14" />}>
              <UserBox />
            </Suspense>
          </>
        }
      >
        <Suspense fallback={<NavSkeleton />}>
          <StaffNav />
        </Suspense>
      </Sidebar>

      <main className="min-w-0 flex-1 bg-slate-50 p-5 md:p-8">
        <Suspense fallback={<PageSkeleton />}>
          <StaffGate>{children}</StaffGate>
        </Suspense>
      </main>
    </div>
  );
}

async function StaffGate({ children }: { children: React.ReactNode }) {
  await requireStaff();
  return <>{children}</>;
}

async function StaffNav() {
  const user = await requireStaff();
  const locale = await currentLocale();
  const visibility = await menuVisibility();
  return <NavLinks locale={locale} labels={getDictionary(locale).nav} keys={navKeys(visibility, user)} />;
}

async function UserBox() {
  const user = await requireStaff();
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <div>
      <div className="md:collapsed:hidden">
        <p className="truncate text-sm font-medium text-nav-fg">{user.name || user.email}</p>
        <p className="mt-0.5 flex items-center gap-2 text-xs text-nav-muted">
          <span>{t.roles[user.role]}</span>
          {!canEdit(user) && (
            <span className="rounded bg-nav-active px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-nav-fg">
              {t.common.viewOnly}
            </span>
          )}
        </p>
      </div>
      <form action={signOut} className="mt-2 md:collapsed:mt-0">
        <input type="hidden" name="lang" value={locale} />
        <button
          title={t.common.signOut}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-nav-muted transition hover:bg-nav-hover hover:text-nav-fg md:collapsed:justify-center md:collapsed:px-0"
        >
          <svg viewBox="0 0 24 24" fill="none" className="size-4 shrink-0" aria-hidden="true">
            <path
              d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="md:collapsed:sr-only">{t.common.signOut}</span>
        </button>
      </form>
    </div>
  );
}
