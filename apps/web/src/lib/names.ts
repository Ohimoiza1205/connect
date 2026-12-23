const TITLES =
  /^(mr|mrs|ms|miss|mx|dr|prof|professor|sir|madam|rev|pastor|chief|coach|teacher)\.?$/i;

/** What to call someone in a sentence: "Grace", but "Ms. Adeyemi" when they gave a title. */
export function firstName(name: string): string {
  const words = name.trim().split(/\s+/);
  return TITLES.test(words[0]!) && words[1] ? name.trim() : words[0]!;
}
