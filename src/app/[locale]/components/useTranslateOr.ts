import { useLocale, useTranslations } from "next-intl";

import { fallbackText, type FallbackText } from "@/lib/fallbackText";

/**
 * InteractivePanel translations with a built-in fallback.
 *
 * Translations are served by Tolgee (src/i18n/tolgee.ts), so a key added in
 * code can be missing there for a while. This shows the given text instead of
 * a raw key until the key exists: one English sentence, or one sentence per
 * language ({ en, id }) where the screen must not fall back to English.
 */
export const useTranslateOr = () => {
  const t = useTranslations("InteractivePanel");
  const locale = useLocale();

  return (
    key: string,
    fallback: FallbackText,
    values?: Record<string, string | number>,
  ) => {
    const messageKey = key as Parameters<typeof t>[0];
    if (t.has(messageKey)) return t(messageKey, values);

    return fallbackText(fallback, locale, values);
  };
};
