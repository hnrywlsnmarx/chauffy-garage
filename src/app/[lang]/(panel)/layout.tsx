import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { NavLinks, NavSkeleton } from "@/components/nav-links";
import { PageSkeleton } from "@/components/page-skeleton";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { requireStaff } from "@/lib/auth";
import { menuVisibility, navKeys } from "@/lib/menu-access";
import { canEdit } from "@/lib/staff";

export default async function PanelLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="flex flex-col gap-6 bg-stone-900 p-4 text-white md:w-60 md:p-5">
        <Logo />
        <Suspense fallback={<NavSkeleton />}>
          <StaffNav />
        </Suspense>
        <div className="mt-auto space-y-4 border-t border-stone-800 pt-4">
          <LanguageSwitcher current={locale} label={t.language.label} names={t.language.names} tone="dark" />
          <Suspense fallback={<div className="h-14" />}>
            <UserBox />
          </Suspense>
        </div>
      </aside>

      <main className="flex-1 bg-stone-50 p-5 md:p-8">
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
      <p className="truncate text-sm font-medium text-white">{user.name || user.email}</p>
      <p className="mt-0.5 flex items-center gap-2 text-xs text-stone-400">
        <span>{t.roles[user.role]}</span>
        {!canEdit(user) && (
          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400">
            {t.common.viewOnly}
          </span>
        )}
      </p>
      <form action={signOut} className="mt-2">
        <input type="hidden" name="lang" value={locale} />
        <button className="text-sm font-medium text-amber-400 hover:text-amber-300">
          {t.common.signOut}
        </button>
      </form>
    </div>
  );
}
