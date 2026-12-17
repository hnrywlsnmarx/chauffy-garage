import type { Metadata } from "next";
import { signOut } from "@/app/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { currentLocale, getDictionary } from "@/i18n/dictionary";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).noAccess.title };
}

export default async function NoAccessPage() {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm text-center">
        <div className="mb-8 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle labels={{ dark: t.common.darkMode, light: t.common.lightMode }} />
            <LanguageSwitcher current={locale} label={t.language.label} names={t.language.names} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">{t.noAccess.title}</h1>
          <p className="mb-6 mt-2 text-sm text-slate-500">{t.noAccess.body}</p>
          <form action={signOut}>
            <input type="hidden" name="lang" value={locale} />
            <button className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              {t.common.signOut}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
