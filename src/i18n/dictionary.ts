import "server-only";
import { lang } from "next/root-params";
import { defaultLocale, hasLocale, type Locale } from "./config";
import { en, type Dictionary } from "./dictionaries/en";
import { id } from "./dictionaries/id";
import { it } from "./dictionaries/it";

const dictionaries: Record<Locale, Dictionary> = { en, id, it };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export async function currentLocale(): Promise<Locale> {
  const value = await lang();
  return hasLocale(value) ? value : defaultLocale;
}
