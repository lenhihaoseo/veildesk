/**
 * Safely parse JSON returned by either Gemini Cloud or Chrome's on-device Gemini Nano,
 * stripping optional markdown fences or stray prefix/suffix chatter.
 */
export function parseModelJson<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip ```json ... ``` wrappers if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Attempt extracting outermost JSON object or array
    const firstObj = candidate.indexOf("{");
    const lastObj = candidate.lastIndexOf("}");
    if (firstObj !== -1 && lastObj > firstObj) {
      try {
        return JSON.parse(candidate.slice(firstObj, lastObj + 1)) as T;
      } catch {
        // continue
      }
    }
    const firstArr = candidate.indexOf("[");
    const lastArr = candidate.lastIndexOf("]");
    if (firstArr !== -1 && lastArr > firstArr) {
      try {
        return JSON.parse(candidate.slice(firstArr, lastArr + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}
