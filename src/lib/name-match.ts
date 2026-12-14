/**
 * Loose name matching for linking a student's login to their name on the
 * class list. Ignores case, spacing, punctuation and doubled letters, so
 * "Abdullah Afzaal" matches "abdullah  afzal" but "Zainab" never matches "Zarnab".
 */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "")
    .replace(/(.)\1+/g, "$1");
}

type Named = { id: string; name: string };

/**
 * Pairs each login with the one class-list name it matches. A pair is made only
 * when the match is unambiguous on both sides, so nobody is linked by guesswork.
 */
export function pairByName(logins: Named[], listed: Named[]): { loginId: string; studentId: string }[] {
  const group = (items: Named[]) => {
    const map = new Map<string, string[]>();
    for (const item of items) {
      const key = nameKey(item.name);
      if (!key) continue;
      map.set(key, [...(map.get(key) ?? []), item.id]);
    }
    return map;
  };
  const byLogin = group(logins);
  const byListed = group(listed);
  const pairs: { loginId: string; studentId: string }[] = [];
  for (const [key, loginIds] of byLogin) {
    const studentIds = byListed.get(key);
    if (loginIds.length === 1 && studentIds?.length === 1) pairs.push({ loginId: loginIds[0], studentId: studentIds[0] });
  }
  return pairs;
}
