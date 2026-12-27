import en from "./en.json" with { type: "json" };

// Simulation state stores language-independent values. Resolve the game's
// Chinese source strings only when drawing a view or constructing a message.
export function english() {
  return globalThis.document?.documentElement?.lang === "en";
}
export function tr(message) {
  return english() && Object.hasOwn(en, message) ? en[message] : message;
}

// Static labels are captured once before the scene creates dynamic controls.
// Updating a text node preserves SVG icons and existing event handlers.
export function bindShell() {
  const updates = [];
  for (const root of document.querySelectorAll(
    "#layer, #visits, #screen, #impactBar, #landingFilm",
  )) {
    const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      const key = node.nodeValue.trim();
      if (Object.hasOwn(en, key))
        updates.push(() => {
          node.nodeValue = tr(key);
        });
    }
    for (const el of root.querySelectorAll("[title],[aria-label]")) {
      for (const name of ["title", "aria-label"]) {
        const key = el.getAttribute(name);
        if (key && Object.hasOwn(en, key))
          updates.push(() => el.setAttribute(name, tr(key)));
      }
    }
  }
  const render = () => updates.forEach((update) => update());
  render();
  window.addEventListener("skyport-language", render);
}
