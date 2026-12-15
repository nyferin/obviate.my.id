// Mark navigations that start on the landing page, so only they get the staged delays.
addEventListener("pagereveal", (event) => {
  const transition = event.viewTransition;
  if (!transition) return;
  // The browser skips some transitions: handle the rejection, so it does not show as an uncaught error.
  transition.ready.catch(() => {});
  try {
    const from = window.navigation?.activation?.from?.url ?? document.referrer;
    const url = new URL(from);
    if (url.origin !== location.origin || url.pathname !== "/") return;
  } catch {
    return;
  }
  const root = document.documentElement;
  root.classList.add("vt-from-landing");
  // A skipped transition rejects "finished": handle both results, so no unhandled rejection shows.
  const clear = () => root.classList.remove("vt-from-landing");
  transition.finished.then(clear, clear);
});
