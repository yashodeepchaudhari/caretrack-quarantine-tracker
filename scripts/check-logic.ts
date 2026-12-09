// Sanity checks for the core business rules. Run: npx tsx scripts/check-logic.ts
import assert from "node:assert/strict";
import * as L from "../lib/logic";
import { createSeedState } from "../lib/seed";
import { addDays } from "../lib/date";

let s = createSeedState("2026-12-09");
const st = L.computeStats(s);
console.log("stats", { active: st.active, temps: st.tempsToday, visits: st.visitsToday, eligible: st.awaitingConfirmation, admin: st.awaitingAdmin, overdue: st.dischargeOverdue, closed: st.closed, mortality: st.mortalityRate, prolonged: st.prolongedFever });
assert.equal(st.active, 72);
assert.equal(st.closed, 47);
assert.equal(st.deceased, 7);
assert.equal(st.awaitingAdmin, 2);
assert.equal(st.dischargeOverdue, 1);

const active = L.activePatients(s);
const twoDay = active.find((p) => p.room === 1)!;
assert.equal(L.feverFreeStreak(s, twoDay.id), 2);
assert.equal(L.meetsDischargeRule(s, twoDay), false);
const missing = active.find((p) => p.room === 11)!;
assert.equal(L.feverFreeStreak(s, missing.id), 1, "missing day breaks streak");

// validation
assert.equal(L.validateTemperature("").ok, false);
assert.equal(L.validateTemperature("33.9").ok, false);
assert.equal(L.validateTemperature("43.1").ok, false);
assert.equal(L.validateTemperature("37.45").ok, false);
assert.equal(L.validateTemperature("37.4").ok, true);

// role checks
assert.equal(L.recordTemperature(s, "d1", twoDay.id, "37", "10:00").ok, false);

// visit before temp blocked
let r = L.recordVisit(s, "d1", twoDay.id, "ok", "", "10:00");
assert.equal(r.ok, false);

// record normal temp -> eligible
r = L.recordTemperature(s, "n1", twoDay.id, "37.0", "10:00");
assert.ok(r.ok); s = r.state;
assert.equal(L.awaitingDoctorConfirmation(s, s.patients.find((p) => p.id === twoDay.id)!), true);

// duplicate blocked
r = L.recordTemperature(s, "n2", twoDay.id, "37.1", "10:05");
assert.equal(r.ok, false); console.log("dup msg:", !r.ok && r.error);

// admin can't discharge before doctor
assert.equal(L.completeDischarge(s, "ad1", twoDay.id, "10:10").ok, false);

// visit + confirm + discharge
r = L.recordVisit(s, "d1", twoDay.id, "Afebrile", "None", "10:20"); assert.ok(r.ok); s = r.state;
assert.equal(L.recordVisit(s, "d2", twoDay.id, "again", "", "10:30").ok, false);
r = L.confirmDischarge(s, "d1", twoDay.id, "10:25"); assert.ok(r.ok); s = r.state;

// fever correction revokes confirmation
const reading = L.readingOn(s, twoDay.id, s.today)!;
r = L.correctTemperature(s, "n1", reading.id, "38.4", "", "10:40"); assert.equal(r.ok, false, "reason required");
r = L.correctTemperature(s, "n1", reading.id, "38.4", "re-measured", "10:40"); assert.ok(r.ok);
assert.equal(r.state.patients.find((p) => p.id === twoDay.id)!.dischargeConfirmed, undefined);

r = L.completeDischarge(s, "ad1", twoDay.id, "11:00"); assert.ok(r.ok); s = r.state;
assert.equal(L.freeRooms(s).includes(1), true);
assert.equal(L.recordTemperature(s, "n1", twoDay.id, "37", "11:05").ok, false, "closed record read-only");

// admissions until full
r = L.admitPatient(s, "ad1", { name: "A B", age: "30", gender: "M", room: "23" }, "12:00"); assert.ok(r.ok); s = r.state;
assert.equal(L.admitPatient(s, "ad1", { name: "C D", age: "30", gender: "F", room: "23" }, "12:00").ok, false, "occupied room");
r = L.admitPatient(s, "ad1", { name: "C D", age: "30", gender: "F", room: "58" }, "12:00"); assert.ok(r.ok); s = r.state;
r = L.admitPatient(s, "ad1", { name: "E F", age: "30", gender: "F", room: "1" }, "12:00"); assert.ok(r.ok); s = r.state;
const full = L.admitPatient(s, "ad1", { name: "G H", age: "30", gender: "F", room: "2" }, "12:00");
assert.equal(full.ok, false); console.log("full msg:", !full.ok && full.error);

// next day: streak still counts yesterday
s = { ...s, today: addDays(s.today, 1) };
const room2 = L.activePatients(s).find((p) => p.room === 2)!;
console.log("room2 streak next day:", L.feverFreeStreak(s, room2.id));
console.log("ALL CHECKS PASSED");
