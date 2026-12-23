/**
 * Products without their own marketing texts show the standard Ukrainian copy from @udo/shared,
 * and the admin form saves that same copy into the product. Both cases are recognised by exact
 * text and shown in the visitor's language; texts written by an admin pass through unchanged.
 */
export function standardCopyTranslator(uk: Record<string, string>, target: Record<string, string>) {
  const byText = new Map(Object.entries(uk).map(([key, text]) => [text, target[key]]));
  return (text: string) => byText.get(text.trim()) ?? text;
}
