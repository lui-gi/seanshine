// Simulation 1 logic. Render into the #sim element.
const stage = document.getElementById("sim");

const TARGET = "jsmith@10.0.0.25";

// The fewest commands that get the job done, in order.
const SOLUTION = ["keygen", "copy-id", "ssh"];

const COMMANDS = [
  { id: "keygen", text: "ssh-keygen -t ed25519" },
  { id: "copy-id", text: `ssh-copy-id ${TARGET}` },
  { id: "ssh", text: `ssh ${TARGET}` },
  // Distractors
  { id: "scp-pub", text: `scp ~/.ssh/id_ed25519.pub ${TARGET}:~` },
  { id: "scp-priv", text: `scp ~/.ssh/id_ed25519 ${TARGET}:~/.ssh/` },
  { id: "cat-auth", text: "cat ~/.ssh/id_ed25519.pub >> ~/.ssh/authorized_keys" },
  { id: "chmod", text: "chmod 600 ~/.ssh/authorized_keys" },
  { id: "ssh-add", text: "ssh-add ~/.ssh/id_ed25519" },
  { id: "keyscan", text: "ssh-keyscan 10.0.0.25 >> ~/.ssh/known_hosts" },
  { id: "keygen-r", text: "ssh-keygen -R 10.0.0.25" },
  { id: "ssh-pub", text: `ssh -i ~/.ssh/id_ed25519.pub ${TARGET}` },
  { id: "telnet", text: "telnet 10.0.0.25" },
];

const byId = Object.fromEntries(COMMANDS.map((c) => [c.id, c]));

// Fisher-Yates shuffle so the bank order gives nothing away.
const bankOrder = COMMANDS.map((c) => c.id);
for (let i = bankOrder.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [bankOrder[i], bankOrder[j]] = [bankOrder[j], bankOrder[i]];
}

let answer = [];
let flagged = [];
let solved = false;

stage.classList.add("sim1");
stage.innerHTML = `
  <h2>Set up key-based SSH login</h2>
  <p>
    You are logged in to your workstation as <code>admin@ws01</code>. You have a password for the
    account <code>jsmith</code> on the server <code>10.0.0.25</code>, but no SSH keys exist yet.
  </p>
  <p>
    Create a public key, get it onto the server, and log in to the server with it.
    Drag commands into the terminal in the order you would run them, using the
    <strong>fewest commands possible</strong>. Not every command is needed.
  </p>
  <div class="dnd">
    <section>
      <h3>Available commands</h3>
      <div id="bank" class="dropzone bank"></div>
    </section>
    <section>
      <h3>Terminal (run order, top to bottom)</h3>
      <div id="answer" class="dropzone answer"></div>
    </section>
  </div>
  <div class="actions">
    <button id="submit" type="button">Submit</button>
    <button id="reset" type="button" class="secondary">Reset</button>
  </div>
  <p id="feedback" class="feedback" role="status"></p>
`;

const bankEl = document.getElementById("bank");
const answerEl = document.getElementById("answer");
const feedbackEl = document.getElementById("feedback");

function chip(id, inAnswer) {
  const el = document.createElement("div");
  el.className = "chip";
  if (inAnswer && flagged.includes(id)) el.classList.add("bad");
  else if (inAnswer && solved) el.classList.add("good");
  el.dataset.id = id;
  el.textContent = inAnswer ? `admin@ws01:~$ ${byId[id].text}` : byId[id].text;
  if (solved) return el;

  el.draggable = true;
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.title = inAnswer ? "Drag to reorder, or click to remove" : "Drag to the terminal, or click to add";
  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  });
  // Click / keyboard fallback: toggle between bank and end of the answer.
  const toggle = () => move(id, inAnswer ? null : answer.length);
  el.addEventListener("click", toggle);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });
  return el;
}

// Put a command at `index` in the answer, or back in the bank if index is null.
function move(id, index) {
  answer = answer.filter((a) => a !== id);
  if (index !== null) answer.splice(index, 0, id);
  flagged = [];
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  render();
}

function render() {
  bankEl.replaceChildren(...bankOrder.filter((id) => !answer.includes(id)).map((id) => chip(id, false)));
  answerEl.replaceChildren(...answer.map((id) => chip(id, true)));
  if (!answer.length) {
    const hint = document.createElement("p");
    hint.className = "placeholder";
    hint.textContent = "Drop commands here";
    answerEl.append(hint);
  }
}

function setUpZone(zone, indexFor) {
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
    move(id, indexFor(e, id));
  });
}

setUpZone(bankEl, () => null);
setUpZone(answerEl, (e, id) => {
  // Insert before the first chip whose midpoint is below the cursor.
  const others = [...answerEl.querySelectorAll(".chip")].filter((el) => el.dataset.id !== id);
  return others.filter((el) => {
    const r = el.getBoundingClientRect();
    return e.clientY > r.top + r.height / 2;
  }).length;
});

function showFeedback(text, kind) {
  feedbackEl.textContent = text;
  feedbackEl.className = `feedback ${kind}`;
}

// Longest run of required commands that appear in the right relative order.
function inOrderCount(ids) {
  const best = ids.map(() => 1);
  for (let i = 0; i < ids.length; i++) {
    for (let j = 0; j < i; j++) {
      if (SOLUTION.indexOf(ids[j]) < SOLUTION.indexOf(ids[i])) best[i] = Math.max(best[i], best[j] + 1);
    }
  }
  return Math.max(0, ...best);
}

// Grading happens only here, once, when the user submits.
document.getElementById("submit").addEventListener("click", () => {
  if (solved) return;
  if (!answer.length) {
    showFeedback("Drag your commands into the terminal before submitting.", "error");
    return;
  }
  solved = true;
  flagged = answer.filter((id) => !SOLUTION.includes(id));
  const correct = inOrderCount(answer.filter((id) => SOLUTION.includes(id)));
  const score = Math.max(0, correct - flagged.length);
  const perfect = score === SOLUTION.length;

  let detail = `${correct} of ${SOLUTION.length} required commands selected in the right order`;
  if (flagged.length) detail += `, minus ${flagged.length} for unnecessary or wrong commands`;
  showFeedback(
    `Score: ${score} / ${SOLUTION.length} (${detail}). ` +
      (perfect
        ? "ssh-keygen creates the key pair, ssh-copy-id installs the public key on the server, and ssh logs in with it."
        : "Press Reset to try again."),
    perfect ? "success" : "error"
  );
  document.getElementById("submit").disabled = true;
  render();
});

document.getElementById("reset").addEventListener("click", () => {
  answer = [];
  flagged = [];
  solved = false;
  document.getElementById("submit").disabled = false;
  showFeedback("", "");
  render();
});

render();
