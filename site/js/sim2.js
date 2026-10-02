// Simulation 2 logic. Render into the #sim element.
const stage = document.getElementById("sim");

const APPLIANCES = [
  { id: "router", text: "Router" },
  { id: "firewall", text: "Firewall" },
  { id: "waf", text: "WAF" },
  { id: "web", text: "Web server" },
  { id: "switch", text: "Switch" },
  { id: "db", text: "Database server" },
];

// Each slot on the diagram and the appliance that belongs in it.
const SLOTS = {
  edge: "router",
  perimeter: "firewall",
  "dmz-front": "waf",
  "dmz-back": "web",
  "lan-core": "switch",
  "lan-host": "db",
};

const byId = Object.fromEntries(APPLIANCES.map((a) => [a.id, a]));

// Fisher-Yates shuffle so the bank order gives nothing away.
const bankOrder = APPLIANCES.map((a) => a.id);
for (let i = bankOrder.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [bankOrder[i], bankOrder[j]] = [bankOrder[j], bankOrder[i]];
}

let placed = {}; // slot id -> appliance id
let selected = null; // bank appliance picked by click/keyboard, waiting for a slot
let solved = false;

// Line-art icons, drawn on a 32x32 grid.
const ICONS = {
  internet: '<path d="M9 24a6 6 0 0 1-1-11.9A8 8 0 0 1 23.5 11 6.5 6.5 0 0 1 24 24z"/>',
  router: '<circle cx="16" cy="16" r="12"/><path d="M16 7v18M7 16h18M13 10l3-3 3 3M13 22l3 3 3-3M10 13l-3 3 3 3M22 13l3 3-3 3"/>',
  firewall: '<rect x="4" y="6" width="24" height="20"/><path d="M4 12.7h24M4 19.3h24M12 6v6.7M20 6v6.7M8 12.7v6.6M16 12.7v6.6M24 12.7v6.6M12 19.3V26M20 19.3V26"/>',
  waf: '<path d="M16 3l11 4v8c0 7-4.5 11.5-11 14C9.500 26.500 5 22 5 15V7z"/><path d="M11 16l4 4 6-8"/>',
  web: '<rect x="5" y="4" width="22" height="7"/><rect x="5" y="14" width="22" height="7"/><path d="M9 7.500h2M9 17.500h2M16 21v4M8 27h16"/><circle cx="16" cy="27" r="2"/>',
  switch: '<rect x="3" y="9" width="26" height="14" rx="2"/><path d="M8 14h13M18 11.500l3 2.500-3 2.500M24 19H11M14 16.500L11 19l3 2.500"/>',
  db: '<ellipse cx="16" cy="8" rx="10" ry="4"/><path d="M6 8v16c0 2.200 4.500 4 10 4s10-1.800 10-4V8M6 16c0 2.200 4.500 4 10 4s10-1.800 10-4"/>',
  workstations: '<rect x="4" y="5" width="24" height="16" rx="1"/><path d="M16 21v5M10 27h12"/>',
};

const icon = (name) => `<svg class="icon" viewBox="0 0 32 32" aria-hidden="true">${ICONS[name]}</svg>`;
const tile = (name, text) => `${icon(name)}<span>${text}</span>`;
const at = (x, y) => `style="left:${x}px;top:${y}px"`;
const slot = (id, x, y, label) => `<div class="slot" data-slot="${id}" ${at(x, y)} aria-label="${label}"></div>`;

stage.classList.add("sim2");
stage.innerHTML = `
  <h2>Place a WAF to protect the web server</h2>
  <p>
    The company hosts a public web server in a screened subnet, with its database server and
    workstations on the internal network. A single firewall separates the internet, the screened
    subnet and the internal network.
  </p>
  <p>
    Traffic flows left to right. Drag each appliance into the correct empty slot on the diagram. The web application firewall
    (WAF) must inspect all traffic before it reaches the web server.
  </p>
  <h3>Available appliances</h3>
  <div id="bank" class="dropzone bank"></div>
  <h3>Network diagram</h3>
  <div class="net-scroll">
    <div class="net">
      <svg class="links" viewBox="0 0 850 455" aria-hidden="true">
        <path d="M110 215H150M280 215H320M450 215H475M475 95V335M475 95H520M475 335H520"/>
        <path d="M650 95H700M650 335H675M675 290V380M675 290H700M675 380H700"/>
      </svg>
      <div class="zone" style="left:500px;top:20px;height:150px"><span>Screened subnet</span></div>
      <div class="zone" style="left:500px;top:215px;height:230px"><span>Corporate internal network</span></div>
      <div class="node" ${at(0, 173)}>${tile("internet", "Internet")}</div>
      ${slot("edge", 150, 173, "Slot between the internet and the perimeter")}
      ${slot("perimeter", 320, 173, "Slot joining the internet, screened subnet and internal network")}
      ${slot("dmz-front", 520, 53, "Screened subnet slot nearest the perimeter")}
      ${slot("dmz-back", 700, 53, "Screened subnet slot furthest from the perimeter")}
      ${slot("lan-core", 520, 293, "Internal network slot connecting the internal devices")}
      ${slot("lan-host", 700, 248, "Internal network host slot")}
      <div class="node" ${at(700, 338)}>${tile("workstations", "Workstations")}</div>
    </div>
  </div>
  <div class="actions">
    <button id="submit" type="button">Submit</button>
    <button id="reset" type="button" class="secondary">Reset</button>
  </div>
  <p id="feedback" class="feedback" role="status"></p>
`;

const bankEl = document.getElementById("bank");
const slotEls = [...stage.querySelectorAll(".slot")];
const feedbackEl = document.getElementById("feedback");

function onActivate(el, fn) {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  });
}

function chip(id, inSlot) {
  const el = document.createElement("div");
  el.className = "chip";
  if (id === selected) el.classList.add("selected");
  el.dataset.id = id;
  el.innerHTML = tile(id, byId[id].text);
  if (solved) return el;

  el.draggable = true;
  el.title = inSlot ? "Drag to another slot, or click to remove" : "Drag to a slot, or click then click a slot";
  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  });
  if (!inSlot) {
    // Click / keyboard fallback: pick an appliance, then pick a slot.
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    onActivate(el, () => {
      selected = selected === id ? null : id;
      render();
    });
  }
  return el;
}

// Put an appliance in `slotId`, or back in the bank if slotId is null.
// Dropping onto an occupied slot swaps the two (or bumps the occupant to the bank).
function place(id, slotId) {
  const from = Object.keys(placed).find((s) => placed[s] === id);
  const occupant = slotId ? placed[slotId] : undefined;
  if (from) delete placed[from];
  if (slotId) {
    placed[slotId] = id;
    if (from && occupant && occupant !== id) placed[from] = occupant;
  }
  selected = null;
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  render();
}

function render() {
  const used = Object.values(placed);
  bankEl.replaceChildren(...bankOrder.filter((id) => !used.includes(id)).map((id) => chip(id, false)));
  if (used.length === bankOrder.length) {
    const hint = document.createElement("p");
    hint.className = "placeholder";
    hint.textContent = "All appliances placed";
    bankEl.append(hint);
  }
  for (const el of slotEls) {
    const id = placed[el.dataset.slot];
    el.replaceChildren(...(id ? [chip(id, true)] : []));
    el.classList.toggle("good", solved && id === SLOTS[el.dataset.slot]);
    el.classList.toggle("bad", solved && id !== SLOTS[el.dataset.slot]);
    el.tabIndex = solved ? -1 : 0;
  }
}

function setUpZone(zone, slotId) {
  zone.addEventListener("dragover", (e) => {
    if (solved) return;
    e.preventDefault();
    zone.classList.add("over");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("over"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("over");
    const id = e.dataTransfer.getData("text/plain");
    if (solved || !byId[id]) return;
    place(id, slotId);
  });
}

setUpZone(bankEl, null);
for (const el of slotEls) {
  const slotId = el.dataset.slot;
  setUpZone(el, slotId);
  onActivate(el, () => {
    if (solved) return;
    if (selected) place(selected, slotId);
    else if (placed[slotId]) place(placed[slotId], null);
  });
}

function showFeedback(text, kind) {
  feedbackEl.textContent = text;
  feedbackEl.className = `feedback ${kind}`;
}

// Grading happens only here, once, when the user submits.
document.getElementById("submit").addEventListener("click", () => {
  if (solved) return;
  if (!Object.keys(placed).length) {
    showFeedback("Drag the appliances onto the diagram before submitting.", "error");
    return;
  }
  solved = true;
  selected = null;
  const total = Object.keys(SLOTS).length;
  const score = Object.keys(SLOTS).filter((s) => placed[s] === SLOTS[s]).length;
  const perfect = score === total;
  const wafOk = placed["dmz-front"] === "waf";

  showFeedback(
    `Score: ${score} / ${total} appliances correctly placed. ` +
      (perfect
        ? "The router connects to the internet, the firewall splits traffic between the screened subnet and the internal network, and the WAF sits in front of the web server so every request is inspected first. The database stays on the internal network behind the switch."
        : `${wafOk ? "The WAF is in the right place." : "The WAF is not protecting the web server."} Press Reset to try again.`),
    perfect ? "success" : "error"
  );
  document.getElementById("submit").disabled = true;
  render();
});

document.getElementById("reset").addEventListener("click", () => {
  placed = {};
  selected = null;
  solved = false;
  document.getElementById("submit").disabled = false;
  showFeedback("", "");
  render();
});

render();
