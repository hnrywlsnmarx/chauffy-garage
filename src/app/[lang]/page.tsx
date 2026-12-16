import { redirect } from "next/navigation";
import { localePath } from "@/i18n/config";
import { currentLocale } from "@/i18n/dictionary";

export default async function Home() {
  redirect(localePath(await currentLocale(), "/dashboard"));
}
