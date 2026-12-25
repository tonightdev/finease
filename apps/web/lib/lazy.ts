const RELOAD_KEY = "finease_chunk_reload";

/**
 * Loads a part of the app on demand. After a deployment an open app may ask for
 * a file that no longer exists; one reload picks up the new version.
 */
export async function loadPart<T>(load: () => Promise<T>): Promise<T> {
  try {
    const part = await load();
    sessionStorage.removeItem(RELOAD_KEY);
    return part;
  } catch (error) {
    if (navigator.onLine && !sessionStorage.getItem(RELOAD_KEY)) {
      sessionStorage.setItem(RELOAD_KEY, "1");
      window.location.reload();
      return new Promise<T>(() => {});
    }
    throw error;
  }
}
