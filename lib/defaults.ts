import { defaultGate, phaseForState } from "./shop";
import { BoardData, Job, PHASE_NAMES, PhaseBar, PickItem, Room, StageHistoryEntry, StateTemplate, Subtask } from "./types";

function previewPhases(room: Room, lead: string): PhaseBar[] {
  if (room.phases?.length) return room.phases;
  const current = phaseForState(room.state);
  const start = new Date();
  start.setDate(start.getDate() - 10);
  return PHASE_NAMES.map((phase, i) => {
    const s = new Date(start);
    s.setDate(start.getDate() + i * 5);
    const e = new Date(s);
    e.setDate(s.getDate() + 4);
    const idx = PHASE_NAMES.indexOf(current);
    return {
      id: `${room.id}-${phase}`,
      phase,
      start: s.toISOString().slice(0, 10),
      end: e.toISOString().slice(0, 10),
      status: i < idx ? "Done" : i === idx ? "Active" : "Planned",
      employee: lead,
    };
  });
}

function ago(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function visit(stage: Room["state"], enteredDaysAgo: number, changedBy = "Andrew"): StageHistoryEntry {
  return { stage, enteredAt: ago(enteredDaysAgo), changedBy };
}

function room(
  id: string,
  name: string,
  state: Room["state"],
  enteredDaysAgo: number,
  extra: Partial<Room> = {}
): Room {
  return {
    id,
    name,
    state,
    stageEnteredAt: ago(enteredDaysAgo),
    stageHistory: [visit(state, enteredDaysAgo)],
    pickList: extra.pickList ?? [],
    phases: extra.phases ?? previewPhases({ id, name, state, pickList: extra.pickList ?? [] } as Room, ""),
    ...extra,
  };
}

function task(
  id: string,
  title: string,
  roomId: string,
  state: Subtask["state"],
  extra: Partial<Subtask> = {}
): Subtask {
  return {
    id,
    title,
    employee: extra.employee ?? "",
    due: extra.due ?? "",
    done: extra.done ?? false,
    status: extra.status ?? (extra.done ? "Complete" : "Queued"),
    state,
    roomId,
    ...extra,
  };
}

function pick(
  id: string,
  name: string,
  category: PickItem["category"],
  status: PickItem["status"],
  qty?: string,
  note?: string
): PickItem {
  return { id, name, category, status, qty, note };
}

const TEMPLATES: StateTemplate[] = [
  { id: "tpl-cut-1", state: "Cut", title: "Cut sheet goods to the cut list", employee: "Juan", sort: 1 },
  { id: "tpl-cut-2", state: "Cut", title: "Label parts and stage for assembly", employee: "Juan", sort: 2 },
  { id: "tpl-asm-1", state: "Assembly", title: "Assemble boxes and fit hardware", employee: "Martin", sort: 1 },
  { id: "tpl-fab-1", state: "FAB", title: "Machine doors, drawers, and applied panels", employee: "Riccardo", sort: 1 },
  { id: "tpl-fin-1", state: "Final Dimensions", title: "Confirm field dimensions before release", employee: "Anthony", sort: 1 },
  { id: "tpl-ins-1", state: "Installation", title: "Install and scribe to site conditions", employee: "Christian", sort: 1 },
  { id: "tpl-pack-1", state: "Pack", title: "Pad, wrap, and stage for delivery", employee: "Matt", sort: 1 },
];

// Real project list from the OGEE Current Project List handoff (2026-09-15),
// enriched for the v2 shop-ops preview: rooms, stage aging, blockers, pick lists.
const JOBS: Job[] = [
  {
    id: "156-liberty",
    name: "156 Liberty Street",
    client: "Tyler Dikman",
    clientPhone: "415-555-0134",
    clientEmail: "tyler.dikman@gmail.com",
    priority: "High",
    status: "In Progress",
    state: "Cut",
    lead: "Andrew",
    due: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    materials: "Partial",
    notes:
      "San Francisco. Large residential millwork package (~11 areas): wall bed, wellness bath/tambour work, entry bench, coat closet, fireplace bookshelves, banquette, guest wardrobe, office bath/linen, TV console, and bar. Most approval-ready items signed off. LED channel ordered; moving from engineering into production.\n\nAdditional contacts: Taylor Lightfoot — taylorlightfoot@gmail.com; Niklas Schenck — niklasschenck@gmail.com",
    dropbox: "",
    handoff: "",
    rooms: [
      room("156-kitchen", "Kitchen", "Cut", 5, {
        pickList: [
          pick("156-k-ply", "3/4 maple plywood", "Sheet goods", "Received", "18 sht"),
          pick("156-k-edge", "Maple edge banding", "Edge banding", "Received", "2 rolls"),
          pick("156-k-hinge", "Blum soft-close hinges", "Hardware", "Ordered", "46"),
          pick("156-k-led", "LED aluminum channel", "Hardware", "Missing", "12 pcs", "Backordered — needed before Assembly"),
        ],
      }),
      room("156-wellness", "Wellness Bath", "Assembly", 9, {
        pickList: [
          pick("156-w-tambour", "White oak tambour slats", "Custom", "Received", "1 lot"),
          pick("156-w-finish", "Hardwax oil — natural", "Finish", "Needed", "2 gal"),
        ],
      }),
      room("156-office", "Office / Library", "Production", 3, {
        pickList: [
          pick("156-o-ply", "Paint-grade MDF", "Sheet goods", "Received", "10 sht"),
          pick("156-o-pulls", "Library pulls", "Hardware", "Ordered", "14"),
        ],
      }),
    ],
    subtasks: [
      task("156-liberty-t1", "Cut kitchen carcasses", "156-kitchen", "Cut", { employee: "Juan", status: "In Progress" }),
      task("156-liberty-t2", "Assemble wellness vanity boxes", "156-wellness", "Assembly", { employee: "Martin", status: "In Progress" }),
      task("156-liberty-t3", "Machine office bookshelf parts", "156-office", "Production", { employee: "Riccardo", status: "Queued" }),
    ],
  },
  {
    id: "62-highgate",
    name: "62 Highgate Road",
    client: "Jim Fisher",
    clientPhone: "510-334-6684",
    clientEmail: "jimericfisher@gmail.com",
    priority: "High",
    status: "Queued",
    state: "Pre-Production",
    lead: "Anthony",
    due: "",
    materials: "Partial",
    notes:
      "Kensington, CA 94707. Estimate #1661 — $47,975. Complete custom kitchen cabinetry package: painted flat-panel doors, appliance cabinetry, applied panels, specialty storage, shelving, and under-cabinet lighting details. Field measurements and revised shop drawings complete — shop ready to begin cutting; lighting/valance coordination remaining.\n\nDesigner: Tetyana Pokotylo — tetyana_p@yahoo.com. Builder: Keene Builders — Jamie Tipton / Craig Ericksen.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("62-kitchen", "Kitchen", "Pre-Production", 12, {
        pickList: [
          pick("62-k-mdf", "Paint-grade MDF doors", "Sheet goods", "Ordered", "22 sht"),
          pick("62-k-ply", "3/4 maple plywood boxes", "Sheet goods", "Received", "16 sht"),
          pick("62-k-light", "Under-cabinet LED kit", "Hardware", "Needed", "1 kit"),
        ],
      }),
    ],
    subtasks: [
      task("62-highgate-t1", "Begin cutting", "62-kitchen", "Cut"),
      task("62-highgate-t2", "Lighting/valance coordination", "62-kitchen", "Engineering", { status: "In Progress", employee: "Anthony" }),
    ],
  },
  {
    id: "495-goodman",
    name: "495 Goodman Road",
    client: "Highland Build",
    clientPhone: "",
    clientEmail: "alan@highland-build.com",
    priority: "High",
    status: "Blocked",
    state: "Engineering",
    lead: "Jack",
    due: "",
    materials: "Waiting",
    notes:
      "Residential cabinetry and millwork package. Updated kitchen elevations and first-floor drawings received September 14. Coordinating cabinet inserts, HVAC grilles, electrical, and final design details before release to production.\n\nGC: Highland Build — Alan Hyland (alan@highland-build.com), Morgan Cambron (office@highland-build.com), Pat Creedon (pat@highland-build.com). Designers: Erin O'Brien (erin@lexizavad.com), Lexi Zavad (lexi@lexizavad.com). Electrical: Paul White (paulwhite7629@att.net).",
    dropbox: "",
    handoff: "",
    blocker: {
      category: "Drawing Revision",
      note: "Waiting on revised kitchen elevations with HVAC grille locations.",
      blockedAt: ago(6),
    },
    rooms: [
      room("495-kitchen", "Kitchen", "Engineering", 16, {
        blocker: {
          category: "Drawing Revision",
          note: "Need confirmed grille sizes before shop drawings can lock.",
          blockedAt: ago(6),
        },
        pickList: [
          pick("495-k-inserts", "Cabinet insert package", "Hardware", "Needed", "1 lot"),
          pick("495-k-grille", "HVAC wood grilles", "Custom", "Needed", "4"),
        ],
      }),
      room("495-mud", "Mudroom", "Design", 4),
    ],
    subtasks: [
      task("495-goodman-t1", "Coordinate cabinet inserts, HVAC grilles, electrical and final design details", "495-kitchen", "Engineering", {
        employee: "Jack",
        status: "Blocked",
        blocker: {
          category: "Drawing Revision",
          note: "Highland Build has not returned marked-up elevations.",
          blockedAt: ago(6),
        },
      }),
    ],
  },
  {
    id: "3015-pacific",
    name: "3015 Pacific Avenue",
    client: "Farallon Construction",
    clientPhone: "216-789-5809",
    clientEmail: "mike@farallonconstruction.com",
    priority: "Medium",
    status: "Install",
    state: "Adjustment",
    lead: "Christian",
    due: "",
    materials: "Ready",
    notes:
      "San Francisco. Large residential millwork: mudroom, laundry cabinetry, bathroom work, shelving, replacement doors/drawers, and miscellaneous finish items. Primary-bath mirror drawing approved September 14. Remaining work is installation, punch, and closeout.\n\nGC: Farallon Construction — Mike Krutsch (mike@farallonconstruction.com | 216-789-5809), Anthony Byrne (anthony@farallonconstruction.com), Erik Mattson (erik@farallonconstruction.com).",
    dropbox: "",
    handoff: "",
    rooms: [
      room("3015-mud", "Mudroom", "Installation", 2, {
        pickList: [pick("3015-m-scribe", "Scribe moulding", "Custom", "Received", "40 lf")],
      }),
      room("3015-laundry", "Laundry", "Adjustment", 6, {
        returnState: "Installation",
        blocker: {
          category: "Rework / Damage",
          note: "Filler panel split on install — remake in shop.",
          blockedAt: ago(2),
        },
      }),
      room("3015-bath", "Primary Bath", "Finish Coordination", 1),
    ],
    subtasks: [
      task("3015-pacific-t1", "Installation", "3015-mud", "Installation", { employee: "Christian", status: "In Progress" }),
      task("3015-pacific-t2", "Punch — remake laundry filler", "3015-laundry", "Adjustment", {
        employee: "Martin",
        status: "Blocked",
        blocker: {
          category: "Rework / Damage",
          note: "Filler panel split on install.",
          blockedAt: ago(2),
        },
      }),
      task("3015-pacific-t3", "Closeout", "3015-bath", "Closeout"),
    ],
  },
  {
    id: "20-conifer",
    name: "20 Conifer Lane",
    client: "Andrew Song",
    clientPhone: "",
    clientEmail: "andrew@ordinaryradical.ca",
    priority: "Medium",
    status: "Install",
    state: "Installation",
    lead: "Christian",
    due: "",
    materials: "Partial",
    notes:
      "Residential millwork: mahogany wall/baseboard work, closets, window-related work, and appliance-garage cabinetry. Appliance garage held until stone installation is complete. Remaining work is installation and finish coordination.\n\nPainting: Ulises Lara / Lara's Custom Painting — laracustompainting@gmail.com | 510-677-7893.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("20-closets", "Closets", "Installation", 3),
      room("20-garage", "Appliance Garage", "Installation", 8, {
        blocker: {
          category: "Site Not Ready",
          note: "Stone installer has not finished the counter run.",
          blockedAt: ago(8),
        },
        pickList: [pick("20-g-hinge", "Appliance garage lift hardware", "Hardware", "Received", "1 set")],
      }),
    ],
    subtasks: [
      task("20-conifer-t1", "Installation", "20-closets", "Installation", { employee: "Christian", status: "In Progress" }),
      task("20-conifer-t2", "Finish coordination", "20-closets", "Finish Coordination"),
      task("20-conifer-t3", "Appliance garage — held until stone installation is complete", "20-garage", "Installation", {
        employee: "Christian",
        status: "Blocked",
        blocker: {
          category: "Site Not Ready",
          note: "Waiting on stone.",
          blockedAt: ago(8),
        },
      }),
    ],
  },
  {
    id: "cws-158-159",
    name: "CWS 158/159 — SC/CHP & Clerk's Office",
    client: "CWS Construction Group",
    clientPhone: "831-428-9916",
    clientEmail: "Davids@cwsconstructiongroup.com",
    priority: "High",
    status: "In Progress",
    state: "Procurement",
    lead: "Anthony",
    due: "",
    materials: "Partial",
    notes:
      "Custom commercial wood-door package with glazing, electrified mortise hardware, transfer hardware, and card-reader/security coordination. Door design/submittals approved; proceeding into procurement/fabrication.\n\nGC: CWS Construction Group — David Scott (Davids@cwsconstructiongroup.com | 831-428-9916), Charlie Slack Jr. (charliejr@cwsconstructiongroup.com), Chris Slack (chriss@cwsconstructiongroup.com). Security: Juan Gonzalez / Empower Security — juan@empowersecure.com | 408-669-9038. Glass: Cassie Harker / Alliance Glass — cassieh@allianceglasscompany.com | 650-625-9108 / 510-207-9569.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("cws-158", "SC/CHP Doors", "Procurement", 11, {
        pickList: [
          pick("cws-leaf", "Staved-core door leaves", "Custom", "Ordered", "14"),
          pick("cws-mortise", "Electrified mortise locks", "Hardware", "Missing", "6", "Lead time slipped — Empower needs ship dates"),
          pick("cws-glass", "Door glazing lites", "Custom", "Ordered", "14"),
        ],
      }),
      room("cws-159", "Clerk's Office", "FAB", 2, {
        pickList: [pick("cws-clk-leaf", "Clerk door leaves", "Custom", "Received", "4")],
      }),
    ],
    subtasks: [
      task("cws-158-159-t1", "Procurement", "cws-158", "Procurement", { employee: "Anthony", status: "In Progress" }),
      task("cws-158-159-t2", "Fabrication", "cws-159", "FAB", { employee: "Riccardo", status: "Queued" }),
    ],
  },
  {
    id: "1525-shotwell",
    name: "1525 Shotwell Street",
    client: "Natalia Borecka",
    clientPhone: "857-288-8557",
    clientEmail: "natalia.borecka@gmail.com",
    priority: "High",
    status: "Queued",
    state: "Engineering",
    lead: "Jack",
    due: "",
    materials: "Waiting",
    notes:
      "San Francisco, CA 94110. Estimate #1664 — $31,780. Custom residential built-in wardrobe/cabinetry package. Design revisions and field measurements underway, including revised window treatment and transition toward maple/calibrated plywood construction with custom doors.\n\nSecondary contact: Marek — 206-855-6262.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("1525-wardrobe", "Wardrobe", "Engineering", 9, {
        pickList: [
          pick("1525-ply", "Calibrated maple plywood", "Sheet goods", "Needed", "12 sht"),
          pick("1525-door", "Custom wardrobe doors", "Custom", "Needed", "6"),
        ],
      }),
    ],
    subtasks: [
      task("1525-shotwell-t1", "Revise window treatment and field measure", "1525-wardrobe", "Engineering", {
        employee: "Jack",
        status: "In Progress",
      }),
    ],
  },
  {
    id: "ehsan-doors",
    name: "Ehsan Karimian — Door Package",
    client: "Ehsan Karimian",
    clientPhone: "",
    clientEmail: "ehsan_karimian@yahoo.com",
    priority: "Medium",
    status: "Blocked",
    state: "Procurement",
    lead: "Anthony",
    due: "",
    materials: "Waiting",
    notes:
      "Custom/pre-hung residential door package being procured through Truitt & White. Main package signed off; specialty oversized paint-grade pocket door still being sourced/quoted. Project address needs to be added to the PM file.",
    dropbox: "",
    handoff: "",
    blocker: {
      category: "Material Shortage",
      note: "Oversized paint-grade pocket door still unsourced.",
      blockedAt: ago(4),
    },
    rooms: [
      room("ehsan-main", "Door Package", "Procurement", 13, {
        blocker: {
          category: "Material Shortage",
          note: "Specialty pocket door quote outstanding from Truitt & White.",
          blockedAt: ago(4),
        },
        pickList: [
          pick("ehsan-std", "Pre-hung interior doors", "Custom", "Ordered", "8"),
          pick("ehsan-pocket", "Oversized paint-grade pocket door", "Custom", "Missing", "1", "No supplier confirmed"),
        ],
      }),
    ],
    subtasks: [
      task("ehsan-doors-t1", "Source/quote specialty paint-grade pocket door", "ehsan-main", "Procurement", {
        employee: "Anthony",
        status: "Blocked",
        blocker: {
          category: "Material Shortage",
          note: "Waiting on Truitt & White quote.",
          blockedAt: ago(4),
        },
      }),
      task("ehsan-doors-t2", "Add project address to PM file", "ehsan-main", "Discovery"),
    ],
  },
  {
    id: "frances-howell",
    name: "Frances Howell — White Oak Countertop",
    client: "Frances Howell",
    clientPhone: "",
    clientEmail: "franceskhowell@mac.com",
    priority: "Low",
    status: "Blocked",
    state: "Final Dimensions",
    lead: "Andrew",
    due: "",
    materials: "Ready",
    notes:
      "Estimate #1665 — $705.93. Small custom white-oak countertop/panel with mitered front edge for an existing tiled counter/sink condition. Contractor is handling pickup and installation. Final dimensions requested before fabrication.\n\nAlt email: franceskhowell@me.com.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("frances-top", "Countertop", "Final Dimensions", 10, {
        blocker: {
          category: "Client Approval",
          note: "Final dimensions requested; client has not confirmed.",
          blockedAt: ago(10),
        },
        pickList: [pick("frances-oak", "White oak slab / panel", "Sheet goods", "Received", "1")],
      }),
    ],
    subtasks: [
      task("frances-howell-t1", "Request final dimensions before fabrication", "frances-top", "Final Dimensions", {
        employee: "Andrew",
        status: "Blocked",
        blocker: {
          category: "Client Approval",
          note: "Waiting on Frances to confirm field dims.",
          blockedAt: ago(10),
        },
      }),
    ],
  },
  {
    id: "720-waller",
    name: "720 Waller",
    client: "",
    clientPhone: "",
    clientEmail: "",
    priority: "Low",
    status: "Install",
    state: "Closeout",
    lead: "Matt",
    due: "",
    materials: "Ready",
    notes:
      "San Francisco. Custom shelving/inserts and related residential millwork. Punch/closeout — confirm whether still open: verify whether any fabrication, installation, punch, or billing remains before keeping it on the active board.",
    dropbox: "",
    handoff: "",
    rooms: [room("720-main", "Main", "Closeout", 4)],
    subtasks: [
      task("720-waller-t1", "Verify whether any fabrication, installation, punch or billing remains", "720-main", "Closeout", {
        employee: "Matt",
      }),
    ],
  },
  {
    id: "600-wisconsin",
    name: "600 Wisconsin",
    client: "Wisconsin Residence",
    clientPhone: "415-555-0142",
    clientEmail: "studio@wisconsin.example",
    priority: "High",
    status: "In Progress",
    state: "Engineering",
    lead: "Andrew",
    due: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
    materials: "Waiting",
    notes: "Full kitchen and pantry package. Waiting on revised appliance specs before release.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("600-kitchen", "Kitchen", "Engineering", 8),
      room("600-pantry", "Pantry", "Approval", 4),
    ],
    subtasks: [
      task("600-wisconsin-t1", "Waiting on client approval for pantry elevations", "600-pantry", "Approval", { employee: "Andrew", status: "Blocked" }),
      task("600-wisconsin-t2", "Finish kitchen shop drawings", "600-kitchen", "Engineering", { employee: "Jack", due: new Date(Date.now() + 1 * 86400000).toISOString().slice(0, 10) }),
    ],
  },
  {
    id: "505-montgomery",
    name: "505 Montgomery",
    client: "Montgomery Build",
    clientPhone: "415-555-0198",
    clientEmail: "pm@montgomery.example",
    priority: "Medium",
    status: "In Progress",
    state: "Assembly",
    lead: "Martin",
    due: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10),
    materials: "Partial",
    notes: "Lobby millwork and reception desk. Hardware is on order.",
    dropbox: "",
    handoff: "",
    rooms: [
      room("505-lobby", "Lobby", "Assembly", 3),
      room("505-desk", "Reception Desk", "Cut", 2),
    ],
    subtasks: [
      task("505-montgomery-t1", "Assemble lobby panels", "505-lobby", "Assembly", { employee: "Martin" }),
      task("505-montgomery-t2", "Cut reception desk parts", "505-desk", "Cut", { employee: "Juan" }),
    ],
  },
  {
    id: "shop-equipment",
    name: "Shop & Equipment",
    client: "OGEE Millwork",
    clientPhone: "",
    clientEmail: "",
    priority: "Low",
    status: "Queued",
    state: "Discovery",
    lead: "Matt",
    due: "",
    materials: "Ready",
    notes: "Internal shop maintenance, tooling, and equipment follow-up.",
    dropbox: "",
    handoff: "",
    rooms: [room("shop-main", "Shop", "Discovery", 1)],
    subtasks: [
      task("shop-equipment-t1", "Order replacement CNC spoilboard", "shop-main", "Discovery", { employee: "" }),
    ],
  },
];

export const OGEE_DEFAULTS: BoardData = {
  employees: ["Jack", "Andrew", "Anthony", "Juan", "Riccardo", "Martin", "Christian", "Matt"],
  employeeEmails: {},
  clients: [],
  priorities: ["Urgent", "High", "Medium", "Low"],
  statuses: ["Queued", "In Progress", "Blocked", "Install", "Complete"],
  templates: TEMPLATES,
  jobs: JOBS,
};

// Seed the client list from the bundled jobs so the dropdown starts useful.
OGEE_DEFAULTS.clients = Array.from(new Set(OGEE_DEFAULTS.jobs.map((j) => j.client).filter(Boolean)));

const VENDORS: Record<string, { vendor: string; leadTime: string }> = {
  "Sheet goods": { vendor: "MacBeath", leadTime: "3 days" },
  Hardware: { vendor: "Häfele", leadTime: "5 days" },
  "Edge banding": { vendor: "Richelieu", leadTime: "2 days" },
  Finish: { vendor: "ICA", leadTime: "4 days" },
  Custom: { vendor: "OGEE Shop", leadTime: "1 week" },
};

for (const job of OGEE_DEFAULTS.jobs) {
  job.rooms = job.rooms.map((room) => ({
    ...room,
    release: room.release ?? defaultGate(room),
    phases: room.phases?.length ? room.phases : previewPhases(room, job.lead),
    pickList: (room.pickList ?? []).map((item) => ({
      ...item,
      vendor: item.vendor ?? VENDORS[item.category]?.vendor,
      leadTime: item.leadTime ?? VENDORS[item.category]?.leadTime,
    })),
  }));
}

const frances = OGEE_DEFAULTS.jobs.find((j) => j.id === "frances-howell");
if (frances) {
  frances.approvals = [
    {
      token: "approve-frances",
      roomId: "frances-top",
      title: "White oak countertop — final dimensions & edge profile",
      status: "Pending",
      createdAt: ago(2),
    },
  ];
  frances.activity = [
    { id: "act-frances-1", at: ago(2), text: "Sent customer approval link for final dimensions.", by: "Andrew" },
  ];
  const top = frances.rooms.find((r) => r.id === "frances-top");
  if (top) top.release = { drawingsApproved: true, fieldDims: false, materialsOnHand: true };
}

const goodman = OGEE_DEFAULTS.jobs.find((j) => j.id === "495-goodman");
if (goodman) {
  goodman.approvals = [
    {
      token: "approve-goodman",
      roomId: "495-kitchen",
      title: "Kitchen elevations — HVAC grille locations",
      status: "Pending",
      createdAt: ago(6),
    },
  ];
  const kitchen = goodman.rooms.find((r) => r.id === "495-kitchen");
  if (kitchen) kitchen.release = { drawingsApproved: false, fieldDims: true, materialsOnHand: false };
}

const liberty = OGEE_DEFAULTS.jobs.find((j) => j.id === "156-liberty");
if (liberty) {
  liberty.approvals = [
    {
      token: "approve-liberty",
      roomId: "156-kitchen",
      title: "Kitchen drawings — signed",
      status: "Approved",
      createdAt: ago(20),
      respondedAt: ago(18),
      signedBy: "Tyler Dikman",
    },
  ];
  const kitchen = liberty.rooms.find((r) => r.id === "156-kitchen");
  if (kitchen) {
    kitchen.release = { drawingsApproved: true, fieldDims: true, materialsOnHand: false };
    kitchen.releasedToShop = true;
  }
}

const highgate = OGEE_DEFAULTS.jobs.find((j) => j.id === "62-highgate");
if (highgate) {
  const kitchen = highgate.rooms.find((r) => r.id === "62-kitchen");
  if (kitchen) kitchen.release = { drawingsApproved: true, fieldDims: true, materialsOnHand: true };
}
