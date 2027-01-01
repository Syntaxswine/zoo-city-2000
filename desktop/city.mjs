// Only this worker owns live simulation state. Neither the WPF event loop nor
// drawing has to finish a month or serialize a save before accepting input.
import { parentPort } from "node:worker_threads";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { createCity } from "../js/sim/world.js";
import { computeFields, recountRosters } from "../js/sim/fields.js";
import { apply, undo } from "../js/sim/ops.js";
import { load, save } from "../js/sim/save.js";
import { tick } from "../js/sim/tick.js";

let city;

function saveTo(path) {
  if (!/\.json$/i.test(path)) throw new Error("Choose a .json city file.");
  const tmp = path + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(tmp, save(city, {compact: true}), {flag: "wx", flush: true});
    renameSync(tmp, path);
  } catch (e) {
    if (e.code !== "EEXIST") {
      try { unlinkSync(tmp); } catch { /* write failed before creating it */ }
    }
    throw e;
  }
}

function picture(w) {
  // Keep references within a single structured clone (rosters, people, jobs).
  // Omit RNG functions, long-lived history and scratch arrays used by tick().
  const view = {...w, rng: null, rngNames: null, undoStack: [], history: [], log: [], legacy: []};
  for (const key of ["_emit", "_mess", "_plantPol", "_dreadEmit", "_streetEmit",
    "_crimeW", "_crimeU", "_cnear", "_cstain", "_ddist", "_dprev", "_dbuckets", "_seen"]) {
    delete view[key];
  }
  return view;
}

parentPort.on("message", command => {
  const {type} = command;
  const start = performance.now();
  try {
    let message = "";
    const reset = type === "new" || type === "open";
    if (reset) {
      const next = type === "open" ? load(readFileSync(command.path, "utf8").trim())
        : createCity({seed: command.seed, campaign: !!command.campaign, size: command.size});
      if (!next.last) {
        computeFields(next);
        recountRosters(next);
      }
      city = next;
    } else if (type === "save") {
      saveTo(command.path);
      parentPort.postMessage({type, message: "City saved.", tick: city.tick});
      return;
    } else if (type === "step") {
      if (!city.events.choice) tick(city);
    } else if (type === "edit" || type === "undo") {
      const result = type === "undo" ? undo(city) : apply(city, command.op);
      if (!result.ok) {
        parentPort.postMessage({type, message: result.reason || "Cannot build here."});
        return;
      }
      message = result.notices?.join(" ") || result.reason || (type === "undo" ? "Undone and refunded." :
        result.cost ? "Built for $" + result.cost.toLocaleString("en-US") : "City updated.");
    } else {
      throw new Error("Unknown city command");
    }
    parentPort.postMessage({type, reset, message, view: picture(city), ms: performance.now() - start});
  } catch (error) {
    parentPort.postMessage({type, error: error.message});
  }
});
