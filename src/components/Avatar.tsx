/** A round monogram, as iOS Contacts draws one: the person's initials on a soft tint of one of the system colours.
 * The colour comes from the name, so the same person always has the same one, on every page and in both themes. */
const TINTS = 9;

export function initials(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const first = words[0][0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] ?? "" : "";
  return (first + last).toUpperCase();
}

export function tintOf(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h % TINTS;
}

export function Avatar({ name, size }: { name: string; size?: "lg" }) {
  return <span className={`avatar t${tintOf(name)}${size ? ` ${size}` : ""}`} aria-hidden="true">{initials(name)}</span>;
}
