(function (root) {
  "use strict";
  let dialog = null;
  let pending = null;

  /** A cancelled confirmation never changes or persists duel state. */
  function confirm({ text = "" } = {}) {
    if (pending) return Promise.resolve(false);
    const parent = document.querySelector("[data-result-capture-modal]");
    if (!parent) return Promise.resolve(false);
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "result-turn-confirmation";
      dialog.setAttribute("aria-labelledby", "result-turn-confirmation-title");
      dialog.setAttribute("aria-describedby", "result-turn-confirmation-copy");
      dialog.innerHTML =
        '<h2 id="result-turn-confirmation-title">Pasar al siguiente turno</h2><p id="result-turn-confirmation-copy"></p><footer><button type="button" class="btn btn-outline-light" data-turn-cancel autofocus>Cancelar</button><button type="button" class="btn btn-primary fw-bold" data-turn-confirm>Terminar turno</button></footer>';
      parent.appendChild(dialog);
      dialog
        .querySelector("[data-turn-cancel]")
        .addEventListener("click", () => dialog.close("cancel"));
      dialog
        .querySelector("[data-turn-confirm]")
        .addEventListener("click", () => dialog.close("confirm"));
      dialog.addEventListener("cancel", () => {
        dialog.returnValue = "cancel";
      });
      dialog.addEventListener("close", () => {
        const resolve = pending;
        pending = null;
        if (resolve) resolve(dialog.returnValue === "confirm");
      });
      parent.addEventListener("hide.bs.modal", () => {
        if (dialog.open) dialog.close("cancel");
      });
    }
    dialog.querySelector("p").textContent = text;
    dialog.returnValue = "";
    return new Promise((resolve) => {
      pending = resolve;
      try {
        dialog.showModal();
      } catch (error) {
        pending = null;
        resolve(false);
      }
    });
  }

  root.StationXTurnConfirmation = Object.freeze({ confirm });
})(typeof window !== "undefined" ? window : globalThis);
