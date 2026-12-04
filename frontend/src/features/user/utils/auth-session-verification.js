// A failed connection is not evidence that a previously verified session expired.
async function verifySession({ session, loadSession, fetchUser, isCurrent, onVerified, onUnauthorized, onUnavailable }) {
  try {
    const token = session?.token || await loadSession();
    if (!isCurrent() || !token) return;
    const user = await fetchUser(token);
    if (isCurrent()) onVerified({ token, user });
  } catch (error) {
    if (!isCurrent()) return;
    if (error.status === 401) await onUnauthorized();
    else onUnavailable();
  }
}

module.exports = { verifySession };
