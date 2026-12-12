/** Availability changes visibility and play permission, never the stored schedule. */
(function (root) {
  "use strict";
  function divisions(data, event) {
    return Object.values(data.divisions || {})
      .filter(
        (d) =>
          Number(d.id) > 0 &&
          Number(d.league_competition_id) === Number(event.id),
      )
      .sort(
        (a, b) =>
          Number(a.tier_order || 0) - Number(b.tier_order || 0) ||
          Number(a.id) - Number(b.id),
      );
  }
  function matchEnabled(data, match) {
    const event = (data.competitions || []).find(
      (c) => Number(c.id) === Number(match.competition_id),
    );
    if (!event) return true;
    if (Number(event.execution_enabled ?? 1) === 0) return false;
    if (event.type !== "league") return true;
    const division =
      data.divisions?.[match.division] ||
      Object.values(data.divisions || {}).find(
        (d) =>
          Number(match.division_id) > 0 &&
          Number(d.id) === Number(match.division_id),
      );
    return (
      !division ||
      Number(division.league_competition_id) !== Number(event.id) ||
      Number(division.execution_enabled ?? 1) !== 0
    );
  }
  const api = Object.freeze({ divisions, matchEnabled });
  root.StationXAvailability = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
