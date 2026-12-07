// Demo data for LOCAL development only. Re-runnable: running it again resets the demo accounts and demo services.
// Refuses to run unless DATABASE_URL points to localhost or 127.0.0.1 (CLAUDE.md hard rule 9).
import "dotenv/config";
import { formatInTimeZone } from "date-fns-tz";
import { addMinutes } from "date-fns";
import { createPrisma } from "../src/lib/prismaFactory.js";
import { hashPassword } from "../src/lib/password.js";
import { serviceCode } from "../src/lib/code.js";
import { firstSlotStart } from "../src/lib/slots.js";
import { addDaysToDateString, dateInZone, zonedToUtc } from "../src/lib/time.js";
import { priceFor, payoutFor } from "../src/rules/pricing.js";
import type { PaymentMode, Priority, ServiceStatus, ServiceType } from "../src/rules/types.js";

// Placeholder: change these to your own area (docs/SPEC.md §16).
const SEED_LAT = 11.0168;
const SEED_LNG = 76.9558;
const SEED_ADDRESS = "Demo address, Central region";

const TZ = process.env["APP_TIMEZONE"] || "Asia/Kolkata";
const DEMO_PASSWORD = "Sah@12345";

function assertLocalDatabase(): string {
  const url = process.env["DATABASE_URL"];
  if (!url) {
    console.error("DATABASE_URL is not set. Create api/.env from api/.env.example first.");
    process.exit(1);
  }
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    console.error("DATABASE_URL is not a valid URL.");
    process.exit(1);
  }
  if (host !== "localhost" && host !== "127.0.0.1") {
    console.error(
      `Refusing to seed: DATABASE_URL points to "${host}", not localhost or 127.0.0.1. The seed only runs on your local database.`,
    );
    process.exit(1);
  }
  return url;
}

const prisma = createPrisma(assertLocalDatabase());

const REGIONS = ["North", "South", "East", "West", "Central"];

const USERS = [
  { email: "admin@sah.test", name: "Demo Admin", role: "ADMIN", phone: "+919000000001" },
  { email: "coordinator@sah.test", name: "Demo Coordinator", role: "COORDINATOR", phone: "+919000000002" },
  { email: "tech@sah.test", name: "Demo Technician", role: "TECHNICIAN", phone: "+919000000003" },
  { email: "trainee@sah.test", name: "Demo Trainee", role: "TRAINEE", phone: "+919000000004" },
  { email: "client@sah.test", name: "Demo Client", role: "CLIENT", phone: "+919000000005" },
] as const;

const MODULES = [
  { title: "Safety and hygiene basics", description: "Keeping yourself, the client and the home safe and clean while you work." },
  { title: "Elder care essentials", description: "Respectful, patient support for older people at home." },
  { title: "Household and meal tasks", description: "Cleaning, laundry and simple meal preparation done well." },
  { title: "Using the S@H app", description: "Starting a service, the two checklists, requests and chat." },
];

interface DemoService {
  id: string;
  status: ServiceStatus;
  type: ServiceType;
  priority: Priority;
  paymentMode: PaymentMode;
  startAt: Date;
  endAt: Date;
  primaryEmail?: string;
  coTechEmail?: string;
  isSample?: boolean;
  careNotes: string;
}

async function main() {
  const now = new Date();
  const today = dateInZone(now, TZ);
  const at = (daysFromToday: number, time: string) => zonedToUtc(addDaysToDateString(today, daysFromToday), time, TZ);

  // Regions
  const regions = new Map<string, string>();
  for (const name of REGIONS) {
    const region = await prisma.region.upsert({ where: { name }, update: { isActive: true }, create: { name } });
    regions.set(name, region.id);
  }
  const central = regions.get("Central")!;

  // Demo accounts
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const users = new Map<string, { id: string }>();
  for (const u of USERS) {
    const data = { name: u.name, role: u.role, passwordHash, isActive: true, regionId: central, phone: u.phone };
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: data,
      create: { email: u.email, ...data },
      select: { id: true },
    });
    users.set(u.email, user);
  }
  const id = (email: string) => users.get(email)!.id;

  // Training modules (60 minutes each) and the trainee's assignments
  const moduleIds: string[] = [];
  for (const m of MODULES) {
    const existing = await prisma.trainingModule.findFirst({ where: { title: m.title } });
    const row = existing
      ? await prisma.trainingModule.update({ where: { id: existing.id }, data: { ...m, durationMinutes: 60, isActive: true } })
      : await prisma.trainingModule.create({ data: { ...m, durationMinutes: 60 } });
    moduleIds.push(row.id);
  }
  const trainingPlan = [
    { status: "COMPLETED" as const, scheduledFor: at(-3, "10:00"), completedAt: at(-3, "11:00") },
    { status: "SCHEDULED" as const, scheduledFor: at(3, "10:00"), completedAt: null },
    { status: "SCHEDULED" as const, scheduledFor: at(7, "10:00"), completedAt: null },
    { status: "SCHEDULED" as const, scheduledFor: at(12, "10:00"), completedAt: null },
  ];
  for (const [i, moduleId] of moduleIds.entries()) {
    const plan = trainingPlan[i]!;
    const data = { ...plan, assignedById: id("coordinator@sah.test") };
    await prisma.trainingAssignment.upsert({
      where: { traineeId_moduleId: { traineeId: id("trainee@sah.test"), moduleId } },
      update: data,
      create: { traineeId: id("trainee@sah.test"), moduleId, ...data },
    });
  }

  // Demo services for client@sah.test
  const slot = firstSlotStart(now, TZ);
  const slotStart = zonedToUtc(slot.date, slot.time, TZ);
  const demo: DemoService[] = [
    {
      id: "seed_service_a",
      status: "UNASSIGNED",
      type: "HOUSEHOLD",
      priority: "MEDIUM",
      paymentMode: "PAY_AFTER",
      startAt: at(1, "10:00"),
      endAt: at(1, "12:00"),
      careNotes: "Demo: general cleaning of the living room and kitchen.",
    },
    {
      id: "seed_service_b",
      status: "ASSIGNED",
      type: "ELDER_CARE",
      priority: "HIGH",
      paymentMode: "PAY_AFTER",
      startAt: at(2, "14:00"),
      endAt: at(2, "16:00"),
      primaryEmail: "tech@sah.test",
      coTechEmail: "trainee@sah.test",
      careNotes: "Demo: companionship and help with the afternoon routine.",
    },
    {
      id: "seed_service_c",
      status: "ASSIGNED",
      type: "MEAL_PREP",
      priority: "MEDIUM",
      paymentMode: "PAY_AFTER",
      startAt: slotStart,
      endAt: addMinutes(slotStart, 60),
      primaryEmail: "tech@sah.test",
      careNotes: "Demo: prepare a simple lunch. No peanuts, please.",
    },
    {
      id: "seed_service_d",
      status: "COMPLETED",
      type: "GARDENING",
      priority: "LOW",
      paymentMode: "PAY_AFTER",
      startAt: at(-7, "09:00"),
      endAt: at(-7, "11:00"),
      primaryEmail: "tech@sah.test",
      careNotes: "Demo: tidy the front garden and water the plants.",
    },
    {
      id: "seed_service_e",
      status: "ASSIGNED",
      type: "HOUSEHOLD",
      priority: "LOW",
      paymentMode: "PAY_AFTER",
      startAt: at(3, "11:00"),
      endAt: at(3, "12:00"),
      primaryEmail: "trainee@sah.test",
      isSample: true,
      careNotes: "Demo: sample service for the trainee to practise the service day.",
    },
  ];
  const ids = demo.map((d) => d.id);

  // Remove everything that hangs off the demo services so re-running gives exactly the listed state.
  await prisma.notification.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.message.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.liveLocation.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.serviceRequest.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.checklistEntry.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.review.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.payout.deleteMany({ where: { serviceId: { in: ids } } });
  await prisma.serviceAssignment.deleteMany({ where: { serviceId: { in: ids } } });

  const clientId = id("client@sah.test");
  const coordinatorId = id("coordinator@sah.test");
  const summary: { code: string; status: string; type: string; when: string; people: string; amount: number }[] = [];

  for (const d of demo) {
    const durationMinutes = Math.round((d.endAt.getTime() - d.startAt.getTime()) / 60000);
    const amountPaise = priceFor({ type: d.type, durationMinutes, overnight: false });
    const completed = d.status === "COMPLETED";
    const fields = {
      clientId,
      createdById: clientId,
      type: d.type,
      regionId: central,
      address: SEED_ADDRESS,
      lat: SEED_LAT,
      lng: SEED_LNG,
      priority: d.priority,
      careNotes: d.careNotes,
      paymentMode: d.paymentMode,
      startAt: d.startAt,
      endAt: d.endAt,
      overnight: false,
      extensionApproved: false,
      extensionApprovedById: null,
      isSample: d.isSample ?? false,
      status: d.status,
      amountPaise,
      reminderSentAt: null,
      startedAt: completed ? d.startAt : null,
      completedAt: completed ? d.endAt : null,
      cancelledAt: null,
      cancelReason: null,
      cancelNote: null,
      cancelledById: null,
    };
    const service = await prisma.service.upsert({
      where: { id: d.id },
      update: fields,
      create: { id: d.id, ...fields },
    });

    const paymentFields = completed
      ? { amountPaise, status: "PAID" as const, method: "CASH" as const, paidAt: d.endAt, razorpayOrderId: null, razorpayPaymentId: null, refundedAt: null }
      : { amountPaise, status: "PENDING" as const, method: null, paidAt: null, razorpayOrderId: null, razorpayPaymentId: null, refundedAt: null };
    await prisma.payment.upsert({
      where: { serviceId: d.id },
      update: paymentFields,
      create: { serviceId: d.id, ...paymentFields },
    });

    if (d.primaryEmail) {
      await prisma.serviceAssignment.create({
        data: { serviceId: d.id, userId: id(d.primaryEmail), role: "PRIMARY", assignedById: coordinatorId },
      });
    }
    if (d.coTechEmail) {
      await prisma.serviceAssignment.create({
        data: { serviceId: d.id, userId: id(d.coTechEmail), role: "CO_TECH", assignedById: coordinatorId },
      });
    }

    if (completed && d.primaryEmail) {
      const techId = id(d.primaryEmail);
      const allChecked = ["area_safe", "home_condition", "care_notes", "client_informed", "area_tidy"].map((key) => ({ key, checked: true }));
      await prisma.checklistEntry.createMany({
        data: [
          { serviceId: d.id, phase: "PRE", items: allChecked, homeConditionNote: "Garden was a little overgrown; no safety concerns.", recordedById: techId, recordedAt: d.startAt },
          { serviceId: d.id, phase: "POST", items: allChecked, recordedById: techId, recordedAt: d.endAt },
        ],
      });
      await prisma.review.create({ data: { serviceId: d.id, clientId, rating: 5, comment: "Very neat work", createdAt: d.endAt } });
      await prisma.payout.create({
        data: { serviceId: d.id, technicianId: techId, amountPaise: payoutFor(amountPaise), status: "PENDING" },
      });
    }

    const people = [d.primaryEmail && `primary ${d.primaryEmail}`, d.coTechEmail && `co-tech ${d.coTechEmail}`].filter(Boolean).join(", ");
    summary.push({
      code: serviceCode(service.number),
      status: d.status,
      type: d.type + (d.isSample ? " (sample)" : ""),
      when: `${formatInTimeZone(d.startAt, TZ, "EEE d MMM, HH:mm")}–${formatInTimeZone(d.endAt, TZ, "HH:mm")}`,
      people: people || "nobody assigned",
      amount: amountPaise,
    });
  }

  console.log("\nSeed finished (local database).\n");
  console.log("Demo accounts (password is in CLAUDE.md):");
  for (const u of USERS) console.log(`  ${u.email.padEnd(24)} ${u.role.padEnd(12)} ${u.name}`);
  console.log("\nDemo services for client@sah.test:");
  for (const s of summary) {
    console.log(`  ${s.code}  ${s.status.padEnd(11)} ${s.type.padEnd(22)} ${s.when}  ₹${(s.amount / 100).toFixed(2)}  – ${s.people}`);
  }
  console.log(`\nTimes are shown in ${TZ}. Training: trainee has 1 of 4 modules completed.\n`);
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
