const MIN_LENGTH = 16;

const digest = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/**
 * Checks HTTP Basic credentials (any user name). Refuses everyone if the password
 * is unset or too short to resist guessing.
 */
export async function isAdmin(authorization, password) {
  if (!password || password.length < MIN_LENGTH || !authorization?.startsWith('Basic ')) return false;
  let decoded;
  try {
    decoded = new TextDecoder().decode(Uint8Array.from(atob(authorization.slice(6)), (c) => c.charCodeAt(0)));
  } catch {
    return false;
  }
  const given = decoded.slice(decoded.indexOf(':') + 1);
  const [a, b] = await Promise.all([digest(given), digest(password)]);
  // Compare every byte so timing does not reveal how much matched.
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
}
