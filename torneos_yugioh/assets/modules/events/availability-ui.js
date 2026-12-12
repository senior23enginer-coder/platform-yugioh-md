/** Native modal/form adapter. Opening or cancelling never writes availability. */
(function (root) {
  "use strict";
  let current;
  let initialized = false;
  const node = (selector) => document.querySelector(selector);
  function configure(event, data) {
    const activeDialog = node("[data-event-availability-dialog]");
    if (activeDialog?.open) activeDialog.close();
    current = { event, data };
    node("[data-competition-availability-id]").value = String(event.id);
    node("[data-competition-availability-expected]").value = Number(
      event.execution_enabled ?? 1,
    )
      ? "1"
      : "0";
    const divisions = root.StationXAvailability.divisions(data, event);
    const active = divisions.filter(
      (d) =>
        Number(event.execution_enabled ?? 1) !== 0 &&
        Number(d.execution_enabled ?? 1) !== 0,
    ).length;
    node("[data-competition-availability-toggle]").textContent =
      "Activación y divisiones";
    node("[data-competition-availability-label]").textContent = divisions.length
      ? `${active} de ${divisions.length} divisiones activadas`
      : Number(event.execution_enabled ?? 1)
        ? "Evento activado"
        : "Evento desactivado";
    node("[data-competition-availability-toggle]").disabled =
      data.canEditEvents === false;
    if (initialized) return;
    initialized = true;
    const dialog = node("[data-event-availability-dialog]");
    node("[data-competition-availability-toggle]").addEventListener(
      "click",
      open,
    );
    dialog
      .querySelectorAll("[data-event-availability-close]")
      .forEach((button) =>
        button.addEventListener("click", () => dialog.close()),
      );
    dialog.addEventListener("change", update);
    for (const [selector, checked] of [
      ["[data-event-availability-all]", true],
      ["[data-event-availability-none]", false],
    ]) {
      node(selector).addEventListener("click", () => {
        node("[data-event-availability-scope]").value = "divisions";
        dialog.querySelectorAll('[name="division_ids[]"]').forEach((input) => {
          input.checked = checked;
        });
        update();
      });
    }
    node("#competitionAvailabilityForm").addEventListener("submit", (event) => {
      if (!update()) event.preventDefault();
    });
  }
  function open() {
    const { event, data } = current;
    const divisions =
      event.type === "league"
        ? root.StationXAvailability.divisions(data, event)
        : [];
    node("[data-event-availability-name]").textContent =
      root.StationXLabels?.text(event.name) || event.name;
    const scope = node("[data-event-availability-scope]");
    scope.querySelector('[value="event"]').textContent =
      event.type === "league" ? "Toda la liga" : "Todo el evento";
    scope.value = "event";
    scope.querySelector('[value="divisions"]').disabled = !divisions.length;
    node("[data-event-availability-divisions]").hidden = !divisions.length;
    node("[data-event-availability-action]").value =
      Number(event.execution_enabled ?? 1) &&
      (!divisions.length ||
        divisions.some((d) => Number(d.execution_enabled ?? 1) !== 0))
        ? "0"
        : "1";
    node("[data-event-availability-snapshot]").value = JSON.stringify(
      Object.fromEntries(
        divisions.map((d) => [d.id, Number(d.execution_enabled ?? 1)]),
      ),
    );
    const rows = node("[data-event-availability-rows]");
    rows.replaceChildren();
    divisions.forEach((division) => {
      const label = document.createElement("label");
      label.className = "event-availability-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "division_ids[]";
      input.value = String(division.id);
      const name = document.createElement("span");
      name.textContent =
        root.StationXLabels?.text(division.name) || division.name;
      const state = document.createElement("small");
      state.textContent =
        Number(event.execution_enabled ?? 1) &&
        Number(division.execution_enabled ?? 1)
          ? "Activada"
          : "Desactivada";
      label.append(input, name, state);
      rows.append(label);
    });
    update();
    node("[data-event-availability-dialog]").showModal();
  }
  function update() {
    if (!current) return false;
    const selected =
      node("[data-event-availability-scope]").value === "divisions";
    const inputs = Array.from(
      node("[data-event-availability-dialog]").querySelectorAll(
        '[name="division_ids[]"]',
      ),
    );
    inputs.forEach((input) => {
      input.disabled = !selected;
    });
    const count = inputs.filter((input) => input.checked).length;
    const enabled = node("[data-event-availability-action]").value;
    node("[data-competition-availability-value]").value = enabled;
    node("[data-event-availability-summary]").textContent = selected
      ? count
        ? `${enabled === "1" ? "Activar" : "Desactivar"} ${count} divisiones seleccionadas.`
        : "Selecciona al menos una división."
      : `${enabled === "1" ? "Activar" : "Desactivar"} todo el evento y todas sus divisiones.`;
    node("[data-event-availability-save]").disabled = selected && !count;
    return !selected || count > 0;
  }
  root.StationXEventAvailabilityUi = Object.freeze({ configure });
})(window);
