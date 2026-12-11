export function initSecurityGuard() {
  if (import.meta.env.PROD) {
    const noop = () => {};
    console.log = noop;
    console.info = noop;
    console.debug = noop;
    console.warn = noop;
  }

  const isEditable = (target) => {
    if (!target || !(target instanceof Element)) return false;
    return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
  };

  document.addEventListener("contextmenu", (e) => {
    if (!isEditable(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener("copy", (e) => {
    if (!isEditable(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener("cut", (e) => {
    if (!isEditable(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener("dragstart", (e) => {
    e.preventDefault();
  });

  document.addEventListener("keydown", (e) => {
    const key = (e.key || "").toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (key === "F12") {
      e.preventDefault();
      return;
    }
    if (ctrlOrMeta && e.shiftKey && (key === "I" || key === "J" || key === "C")) {
      e.preventDefault();
      return;
    }
    if (ctrlOrMeta && (key === "U" || key === "S")) {
      e.preventDefault();
    }
  });
}
