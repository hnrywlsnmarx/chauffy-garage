import type { Metadata } from "next";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { localePath } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).login.submit };
}

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle labels={{ dark: t.common.darkMode, light: t.common.lightMode }} />
            <LanguageSwitcher current={locale} label={t.language.label} names={t.language.names} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">{t.login.title}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{t.login.subtitle}</p>
          <Suspense fallback={<div className="h-52" />}>
            <LoginFormWithNext searchParams={searchParams} fallback={localePath(locale, "/dashboard")} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function LoginFormWithNext({
  searchParams,
  fallback,
}: {
  searchParams: PageProps<"/[lang]/login">["searchParams"];
  fallback: string;
}) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : fallback;
  return (
    <LoginForm
      next={next}
      locale={locale}
      labels={{
        email: t.login.email,
        password: t.login.password,
        showPassword: t.login.showPassword,
        hidePassword: t.login.hidePassword,
        submit: t.login.submit,
        submitting: t.login.submitting,
      }}
    />
  );
}
