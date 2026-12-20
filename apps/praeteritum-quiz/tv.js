// TV-only: the 0 key on the remote moves to the next question (same as "Weiter" / OK).
if (document.documentElement.classList.contains("tv")) {
  window.addEventListener("keydown", (e) => {
    if (e.key !== "0" || e.defaultPrevented) return;
    const next = document.getElementById("next");
    if (!next) return; // not answered yet: 0 does nothing
    e.preventDefault();
    next.click();
  });
}
