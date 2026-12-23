// The text the code carries for a key that Tolgee does not have yet: one
// English sentence, or one sentence per language.
export type FallbackText = string | ({ en: string } & Record<string, string>);

export const fallbackText = (
  fallback: FallbackText,
  locale: string,
  values?: Record<string, string | number>,
): string => {
  const text =
    typeof fallback === "string" ? fallback : (fallback[locale] ?? fallback.en);

  // The fallback uses the same {name} placeholders as the messages.
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    values && name in values ? String(values[name]) : match,
  );
};
