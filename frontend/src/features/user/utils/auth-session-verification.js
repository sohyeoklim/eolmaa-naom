// A failed connection is not evidence that a previously verified session expired.
async function verifySession({ session, loadSession, fetchUser, isCurrent, onVerified, onUnauthorized, onUnavailable, preferStored=false, onChecking, onMissing }) {
  let token;
  try {
    token = preferStored?await loadSession():session?.token||await loadSession();
    if (!isCurrent()) return;
    if(!token){onMissing?.();return;}
    onChecking?.(token);
    const user = await fetchUser(token);
    if (isCurrent()) onVerified({ token, user });
  } catch (error) {
    if (!isCurrent()) return;
    if (error.status === 401) await onUnauthorized(token);
    else onUnavailable();
  }
}

module.exports = { verifySession };
