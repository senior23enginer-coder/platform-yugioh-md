(function (root) {
  "use strict";
  const labels = {
    subtract: "Restar LP",
    add: "Sumar LP",
    half: "Reducir a la mitad",
    reset: "Restablecer LP iniciales",
  };

  /** Preserve the recorded order and values; reading history never changes LP. */
  function rowsForSide(history, side) {
    return (Array.isArray(history) ? history : [])
      .filter((row) => row && String(row.side || "").toLowerCase() === side)
      .map((row) => ({
        before: row.before,
        after: row.after,
        action: labels[row.operation] || row.action || "Cambio de LP",
      }));
  }

  let dialog = null;
  function close() {
    if (dialog?.open) dialog.close();
  }
  function open({ history = [], players = {}, duel = 1, initial = {} } = {}) {
    const parent = root.document?.querySelector("[data-result-capture-modal]");
    if (!parent) return;
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "result-lp-history-dialog";
      dialog.setAttribute("aria-labelledby", "result-lp-history-title");
      dialog.innerHTML =
        '<header><h2 id="result-lp-history-title">Historial de LP</h2><button type="button" class="btn btn-outline-light" data-lp-history-close aria-label="Cerrar historial">Cerrar</button></header><p data-lp-history-context></p><div class="result-lp-history-players"></div>';
      parent.appendChild(dialog);
      dialog
        .querySelector("[data-lp-history-close]")
        .addEventListener("click", close);
      dialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") event.stopPropagation();
      });
      parent.addEventListener("hide.bs.modal", close);
    }
    const format = (value) =>
      value === null || value === undefined || !Number.isFinite(Number(value))
        ? "No registrado"
        : new Intl.NumberFormat("es-CO").format(Number(value));
    dialog.querySelector("[data-lp-history-context]").textContent =
      `Duelo D${duel} · Movimientos más recientes primero.`;
    const container = dialog.querySelector(".result-lp-history-players");
    container.replaceChildren();
    ["a", "b"].forEach((side) => {
      const rows = rowsForSide(history, side);
      const section = document.createElement("section");
      section.dataset.lpHistoryPlayer = side;
      const title = document.createElement("h3");
      title.textContent = players[side] || `Jugador ${side.toUpperCase()}`;
      const summary = document.createElement("p");
      summary.textContent = `LP iniciales: ${format(initial[side])} · ${rows.length} ${rows.length === 1 ? "movimiento" : "movimientos"}`;
      section.append(title, summary);
      if (!rows.length) {
        const empty = document.createElement("p");
        empty.textContent = "Sin movimientos registrados para este jugador.";
        section.appendChild(empty);
      } else {
        const list = document.createElement("ol");
        rows.forEach((row) => {
          const item = document.createElement("li");
          const action = document.createElement("strong");
          action.textContent = row.action;
          const values = document.createElement("span");
          values.textContent = `Antes: ${format(row.before)} LP → Después: ${format(row.after)} LP`;
          item.append(action, values);
          list.appendChild(item);
        });
        section.appendChild(list);
      }
      container.appendChild(section);
    });
    if (!dialog.open) dialog.showModal();
  }

  const api = Object.freeze({ open, close, rowsForSide });
  root.StationXLpHistory = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
