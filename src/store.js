// Buying Follow voice for good in the Microsoft Store's own window (native/store.cc). The add-on is found by its Product
// ID and its price is the Store's own, so the app offers it only where the Store sells it; everywhere else, and in a copy
// that did not come from the Store, the app sends people to yapcam.cc as before.
const path = require("node:path");

const ADD_ON = "voice"; // the add-on's Product ID in Partner Center
const PATIENCE_MS = 8000;

let checkout = null;
function native() {
  if (checkout === null) {
    checkout = false;
    // Only a copy that Windows installed as a package has a Store behind it.
    if (process.windowsStore) {
      try {
        checkout = require(path.join(process.resourcesPath, "yapcam_store.node"));
      } catch (error) {
        console.error("store:", error.message);
      }
    }
  }
  return checkout;
}

/** The Store may be slow or not there at all, and nobody waits for it longer than this. */
const soon = (promise) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error("no answer")), PATIENCE_MS)))]).finally(() => clearTimeout(timer));
};

module.exports = {
  /** What the Store says now: do they own it, and if not, what it costs. Throws where there is no Store to ask. */
  async look(window) {
    const store = native();
    if (!store) throw new Error("no Store");
    const handle = window.getNativeWindowHandle();
    if ((await soon(store.owned(handle))).includes(ADD_ON)) return { owned: true, offer: null };
    const one = (await soon(store.products(handle))).find((product) => product.token === ADD_ON);
    return { owned: one?.owned === true, offer: one && !one.owned ? { id: one.id, price: one.price } : null };
  },
  /** Opens the Store's window over ours: "bought", "owned", "closed" (their choice), "network" or "server". */
  buy: (window, id) => native().buy(window.getNativeWindowHandle(), id),
  /** The checks put a Store of their own here. */
  use(other) {
    checkout = other;
  },
};
