// Deterministic demo data so every reviewer sees the same realistic starting point.
import { addDays, toISODate } from "./date";
import type { AppState, AuditEntry, Patient, Staff, TempReading, Visit } from "./types";

const STAFF: Staff[] = [
  { id: "n1", name: "Nurse Priya Sharma", role: "nurse" },
  { id: "n2", name: "Nurse Rahul Patil", role: "nurse" },
  { id: "n3", name: "Nurse Anjali Deshmukh", role: "nurse" },
  { id: "d1", name: "Dr. Arjun Mehta", role: "doctor" },
  { id: "d2", name: "Dr. Sana Khan", role: "doctor" },
  { id: "ad1", name: "Sneha Kulkarni (Admin)", role: "admin" },
];

const FIRST = [
  "Aarav", "Vivaan", "Aditya", "Ishaan", "Rohan", "Kabir", "Arjun", "Sai", "Reyansh", "Krishna",
  "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Myra", "Pari", "Meera", "Isha", "Riya",
  "Neha", "Pooja", "Kavya", "Tanvi", "Omkar", "Siddharth", "Varun", "Nikhil", "Lakshmi", "Farhan",
  "Zoya", "Imran", "Gurpreet", "Harpreet", "Joseph", "Maria", "Ritika", "Snehal", "Tejas", "Yash",
];
const LAST = [
  "Joshi", "Kulkarni", "Patil", "Deshpande", "Shah", "Mehta", "Iyer", "Nair", "Reddy", "Gupta",
  "Singh", "Verma", "Khan", "Sheikh", "D'Souza", "Pawar", "Jadhav", "More", "Chavan", "Bhosale",
  "Rao", "Menon", "Agarwal", "Bansal", "Kapoor", "Malhotra", "Gill", "Fernandes", "Naik", "Sawant",
];
const TREATMENTS = [
  "Paracetamol 650 mg TDS",
  "IV fluids 1 L NS",
  "Antiviral course day {d}",
  "Oxygen support 2 L/min",
  "Continue current treatment",
  "Tepid sponging + oral fluids",
];
const NOTES = [
  "Febrile, mild body ache. Hydration advised.",
  "Fever persisting, appetite low.",
  "Responding to treatment, fever reducing.",
  "Afebrile, comfortable. Monitor.",
  "Stable vitals, no new complaints.",
];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type DayPlan = "F" | "N" | "-"; // fever, normal, missing

export function createSeedState(today: string = toISODate(new Date())): AppState {
  const rand = rng(20261209);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const between = (a: number, b: number) => a + rand() * (b - a);
  const time = (fromH: number, toH: number) => {
    const mins = Math.floor(between(fromH * 60, toH * 60));
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  };

  let n = 1;
  const id = (p: string) => `${p}${n++}`;
  const usedNames = new Set<string>();
  const name = () => {
    for (;;) {
      const nm = `${pick(FIRST)} ${pick(LAST)}`;
      if (!usedNames.has(nm)) {
        usedNames.add(nm);
        return nm;
      }
    }
  };

  const patients: Patient[] = [];
  const readings: TempReading[] = [];
  const visits: Visit[] = [];
  const audit: AuditEntry[] = [];
  const nurses = STAFF.filter((s) => s.role === "nurse");
  const doctors = STAFF.filter((s) => s.role === "doctor");

  const feverC = () => Math.round(between(38.2, 39.9) * 10) / 10;
  const normalC = () => Math.round(between(36.4, 37.6) * 10) / 10;

  /** plan[i] is the day i days before today, oldest first; last entry = yesterday. */
  function addHistory(p: Patient, plan: DayPlan[], todayPlan: { c?: DayPlan; visited?: boolean }) {
    const days = plan.length;
    plan.forEach((kind, idx) => {
      const date = addDays(today, -(days - idx));
      if (kind === "-") return;
      const nurse = pick(nurses);
      const t = time(8, 11);
      readings.push({ id: id("r"), patientId: p.id, date, time: t, valueC: kind === "F" ? feverC() : normalC(), nurseId: nurse.id });
      const dayNo = idx + 1;
      visits.push({
        id: id("v"),
        patientId: p.id,
        date,
        time: time(11, 17),
        doctorId: pick(doctors).id,
        notes: kind === "F" ? pick(NOTES.slice(0, 3)) : pick(NOTES.slice(2)),
        treatment: pick(TREATMENTS).replace("{d}", String(dayNo)),
      });
    });
    if (todayPlan.c && todayPlan.c !== "-") {
      const nurse = pick(nurses);
      const t = time(7, 9);
      readings.push({ id: id("r"), patientId: p.id, date: today, time: t, valueC: todayPlan.c === "F" ? feverC() : normalC(), nurseId: nurse.id });
      audit.push({ id: id("a"), patientId: p.id, date: today, time: t, staffId: nurse.id, action: "Recorded temperature" });
      if (todayPlan.visited) {
        const doc = pick(doctors);
        const vt = time(9, 10);
        visits.push({
          id: id("v"),
          patientId: p.id,
          date: today,
          time: vt,
          doctorId: doc.id,
          notes: todayPlan.c === "F" ? pick(NOTES.slice(0, 3)) : pick(NOTES.slice(2)),
          treatment: pick(TREATMENTS).replace("{d}", String(days + 1)),
        });
        audit.push({ id: id("a"), patientId: p.id, date: today, time: vt, staffId: doc.id, action: "Visited patient" });
      }
    }
  }

  // ---- 72 active patients in rooms 1-74 (rooms 23 and 58 left free so admission can be demoed) ----
  const rooms = Array.from({ length: 74 }, (_, i) => i + 1).filter((r) => r !== 23 && r !== 58);
  rooms.forEach((room, i) => {
    let plan: DayPlan[];
    let todayPlan: { c?: DayPlan; visited?: boolean } = {};
    let confirmed: Patient["dischargeConfirmed"];

    const fevers = (k: number): DayPlan[] => Array(k).fill("F");
    if (i < 5) {
      // Two fever-free days so far: becomes eligible once today's normal reading is recorded.
      plan = [...fevers(3 + (i % 3)), "N", "N"];
    } else if (i < 8) {
      // Already meets the 3-day rule, waiting for doctor confirmation.
      plan = [...fevers(2 + (i % 2)), "N", "N", "N"];
      if (i === 7) todayPlan = { c: "N" };
    } else if (i === 8) {
      // Doctor confirmed yesterday - admin is late (> 24 h).
      plan = [...fevers(3), "N", "N", "N"];
      confirmed = { by: "d1", date: addDays(today, -1), time: "15:40" };
      todayPlan = { c: "N", visited: false };
    } else if (i === 9) {
      // Doctor confirmed today.
      plan = [...fevers(2), "N", "N"];
      todayPlan = { c: "N", visited: true };
      confirmed = { by: "d2", date: today, time: "09:55" };
    } else if (i === 10) {
      // A missed reading breaks the streak: not eligible even though readings are normal.
      plan = [...fevers(2), "N", "N", "-", "N"];
    } else if (i < 14) {
      // Prolonged fever - flagged for the doctor.
      plan = fevers(6 + i - 11);
      todayPlan = i === 11 ? { c: "F" } : {};
    } else {
      const d = Math.floor(between(0, 6));
      plan = fevers(d);
      if (d >= 3 && rand() < 0.6) plan[d - 1] = "N"; // starting to recover
      const r = rand();
      if (r < 0.45) todayPlan = { c: rand() < 0.75 ? "F" : "N", visited: rand() < 0.5 };
    }

    const p: Patient = {
      id: id("p"),
      name: name(),
      age: Math.floor(between(18, 82)),
      gender: rand() < 0.5 ? "M" : "F",
      room,
      admittedOn: addDays(today, -plan.length),
      status: "admitted",
      dischargeConfirmed: confirmed,
    };
    patients.push(p);
    addHistory(p, plan, todayPlan);
  });

  // ---- Closed cases: 40 recovered, 7 deceased (14.9% mortality - just inside the 15% benchmark) ----
  for (let i = 0; i < 47; i++) {
    const deceased = i % 7 === 3;
    // Closed within the last 30 days so the outcome trend chart has recent data.
    const closedOn = addDays(today, -Math.floor(between(1, 31)));
    const stay = deceased ? Math.floor(between(3, 10)) : Math.floor(between(5, 12));
    const admittedOn = addDays(closedOn, -stay);
    patients.push({
      id: id("p"),
      name: name(),
      age: Math.floor(between(18, 85)),
      gender: rand() < 0.5 ? "M" : "F",
      room: Math.floor(between(1, 75)),
      admittedOn,
      status: deceased ? "deceased" : "discharged",
      closedOn,
      closedBy: deceased ? pick(doctors).id : "ad1",
    });
  }

  return { version: 1, today, staff: STAFF, patients, readings, visits, audit, nextId: n };
}
