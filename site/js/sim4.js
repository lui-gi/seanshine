// Simulation 4 logic. Render into the #sim element.
const stage = document.getElementById("sim");

const HOSTNAME = "web01";
const LOCAL_IP = "10.0.5.10";
const PROMPT = `root@${HOSTNAME}:~#`;

// Processes that must be killed to get full marks.
const TARGETS = [2217, 2304, 2388, 3391];

// Everything running on the server. `prog` is the short name netstat shows.
const PROCESSES = [
  { pid: 1, ppid: 0, user: "root", prog: "systemd", cmd: "/sbin/init" },
  { pid: 612, ppid: 1, user: "syslog", prog: "rsyslogd", cmd: "/usr/sbin/rsyslogd -n" },
  { pid: 655, ppid: 1, user: "root", prog: "cron", cmd: "/usr/sbin/cron -f" },
  { pid: 701, ppid: 1, user: "root", prog: "sshd", cmd: "sshd: /usr/sbin/sshd -D [listener]" },
  { pid: 988, ppid: 1, user: "mysql", prog: "mysqld", cmd: "/usr/sbin/mysqld" },
  { pid: 1042, ppid: 1, user: "root", prog: "apache2", cmd: "/usr/sbin/apache2 -k start" },
  { pid: 1043, ppid: 1042, user: "www-data", prog: "apache2", cmd: "/usr/sbin/apache2 -k start" },
  { pid: 1044, ppid: 1042, user: "www-data", prog: "apache2", cmd: "/usr/sbin/apache2 -k start" },
  { pid: 2190, ppid: 1, user: "root", prog: "bkupd", cmd: "/usr/sbin/bkupd --daemon" },
  { pid: 2217, ppid: 1, user: "root", prog: "agentd", cmd: "/opt/agent/bin/agentd --config /etc/agent.conf" },
  { pid: 2251, ppid: 1, user: "www-data", prog: "logship", cmd: "/usr/bin/logship -f /var/log/apache2/access.log" },
  { pid: 2304, ppid: 1, user: "root", prog: "syncd", cmd: "/usr/local/bin/syncd --push /var/www/exports" },
  { pid: 2388, ppid: 1, user: "www-data", prog: "connector", cmd: "/opt/connector/connector --interval 300" },
  { pid: 2420, ppid: 1, user: "root", prog: "pkgmirror", cmd: "/usr/bin/pkgmirror --check-updates" },
  { pid: 3391, ppid: 1, user: "www-data", prog: "kworkerd", cmd: "/tmp/.cache/kworkerd" },
  { pid: 3502, ppid: 701, user: "root", prog: "bash", cmd: "-bash" },
];

// Open sockets. No `remote` means the process is listening on `local`.
const SOCKETS = [
  { pid: 701, local: "0.0.0.0:22" },
  { pid: 1042, local: "0.0.0.0:80" },
  { pid: 1042, local: "0.0.0.0:443" },
  { pid: 988, local: "127.0.0.1:3306" },
  { pid: 3391, local: "0.0.0.0:4444" },
  { pid: 1043, local: `${LOCAL_IP}:443`, remote: "198.51.100.201:51844" },
  { pid: 1044, local: `${LOCAL_IP}:443`, remote: "203.0.113.9:40312" },
  { pid: 2190, local: `${LOCAL_IP}:47120`, remote: "203.0.113.115:443" },
  { pid: 2217, local: `${LOCAL_IP}:49152`, remote: "198.51.100.23:443" },
  { pid: 2251, local: `${LOCAL_IP}:50233`, remote: "192.0.2.140:443" },
  { pid: 2304, local: `${LOCAL_IP}:51718`, remote: "203.0.113.40:22" },
  { pid: 2388, local: `${LOCAL_IP}:52660`, remote: "192.0.2.77:443" },
  { pid: 2420, local: `${LOCAL_IP}:53004`, remote: "198.51.100.64:443" },
  { pid: 3502, local: `${LOCAL_IP}:22`, remote: "10.0.9.14:60122" },
];

// Remote hosts nc can reach: what the IP resolves to and which ports answer.
const REMOTE_HOSTS = [
  { ip: "198.51.100.23", name: "rmm.heliormm.example", ports: { 443: "https" } },
  { ip: "203.0.113.40", name: "transfer.northwind-mft.example", ports: { 22: "ssh", 443: "https" }, banner: { 22: "SSH-2.0-NorthwindMFT_8.2" } },
  { ip: "192.0.2.77", name: "api.paycrest.example", ports: { 443: "https" } },
  { ip: "203.0.113.115", name: "ingest.vaultline-backup.example", ports: { 443: "https" } },
  { ip: "192.0.2.140", name: "logs.edgecache-cdn.example", ports: { 443: "https" } },
  { ip: "198.51.100.64", name: "mirror.distropkg.example", ports: { 80: "http", 443: "https" } },
];

const LOCAL_NAMES = ["localhost", "127.0.0.1", LOCAL_IP, HOSTNAME];
const LOCAL_SERVICES = { 22: "ssh", 80: "http", 443: "https", 3306: "mysql", 4444: "*" };
const LOCAL_BANNERS = { 22: "SSH-2.0-OpenSSH_9.6p1", 4444: "sh-5.2$ " };

const INTEL = [
  "CYBER THREAT INTELLIGENCE BULLETIN  TLP:AMBER",
  "",
  "Recently compromised industries",
  "  - Managed file transfer (MFT) providers",
  "  - Payroll and HR software-as-a-service",
  "  - Remote monitoring and management (RMM) tooling",
  "",
  "Vendors with confirmed breaches in the last 14 days",
  "  - HelioRMM          attacker pushed commands through customer agents",
  "  - Northwind MFT     transfer infrastructure under attacker control",
  "  - PayCrest          API credentials and customer data stolen",
  "",
  "Observed on affected customer hosts",
  "  - Unexpected service listening on tcp/4444 (interactive shell, no login)",
  "",
  "Recommended action: disconnect affected vendors and services until",
  "each vendor confirms remediation. Leave unrelated services running.",
];

const HELP = [
  "Available commands:",
  "  help                    Show this list",
  "  intel                   Show the threat intelligence bulletin",
  "  ps                      List running processes",
  "  netstat                 List listening ports and active connections, with owning PID",
  "  nc -zv <host> <port>    Test a TCP port and show which host answers",
  "  nc -v <host> <port>     Same, and print the service banner if there is one",
  "  kill <pid>              Terminate a process, closing its connections",
  "  clear                   Clear the screen",
];

let killed = []; // every pid that is no longer running
let wrong = []; // pids the user killed that should have been left alone
let history = [];
let historyPos = 0;
let solved = false;

stage.classList.add("sim4");
stage.innerHTML = `
  <h2>Disconnect compromised vendors from the web server</h2>
  <p>
    You are logged in as <code>root</code> on <code>${HOSTNAME}</code>, an Apache web server. Several
    third-party vendor agents and services run on it. New threat intelligence names industries and
    vendors that were recently compromised.
  </p>
  <p>
    Use <code>nc</code> to work out who the server is talking to, then <code>kill</code> the process
    behind every possibly compromised vendor or service. Keep the website and unaffected vendors
    running. Type <code>help</code> to list the available commands, and press Submit when you are done.
  </p>
  <h3>Threat intelligence</h3>
  <pre class="intel">${INTEL.join("\n")}</pre>
  <h3>Terminal</h3>
  <div id="term" class="term">
    <div id="term-out"></div>
    <label class="term-line">
      <span>${PROMPT}</span>
      <input id="term-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal input">
    </label>
  </div>
  <div class="actions">
    <button id="submit" type="button">Submit</button>
    <button id="reset" type="button" class="secondary">Reset</button>
  </div>
  <p id="feedback" class="feedback" role="status"></p>
`;

const termEl = document.getElementById("term");
const outEl = document.getElementById("term-out");
const inputEl = document.getElementById("term-in");
const feedbackEl = document.getElementById("feedback");

const running = () => PROCESSES.filter((p) => !killed.includes(p.pid));
const liveSockets = () => SOCKETS.filter((s) => !killed.includes(s.pid));

function print(lines) {
  for (const text of [].concat(lines)) {
    const line = document.createElement("div");
    line.textContent = text || " ";
    outEl.append(line);
  }
}

function ps() {
  const rows = running().map((p) => `${p.user.padEnd(9)}${String(p.pid).padStart(5)}${String(p.ppid).padStart(6)}  ${p.cmd}`);
  return [`${"USER".padEnd(9)}${"PID".padStart(5)}${"PPID".padStart(6)}  COMMAND`, ...rows];
}

function netstat() {
  const byPid = Object.fromEntries(PROCESSES.map((p) => [p.pid, p]));
  const rows = liveSockets().map(
    (s) =>
      `tcp    ${s.local.padEnd(21)}${(s.remote || "0.0.0.0:*").padEnd(23)}` +
      `${(s.remote ? "ESTABLISHED" : "LISTEN").padEnd(13)}${s.pid}/${byPid[s.pid].prog}`
  );
  return [`Proto  ${"Local Address".padEnd(21)}${"Foreign Address".padEnd(23)}${"State".padEnd(13)}PID/Program name`, ...rows];
}

function nc(args) {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const [host, portArg] = args.filter((a) => !a.startsWith("-"));
  const port = Number(portArg);
  if (!host || !portArg) return "usage: nc [-zv] <host> <port>";
  if (!Number.isInteger(port) || port < 1 || port > 65535) return `nc: port number invalid: ${portArg}`;

  const refused = (target) => `nc: connect to ${target} port ${port} (tcp) failed: Connection refused`;
  const ok = (target, service, banner) => {
    const out = [`Connection to ${target} ${port} port [tcp/${service}] succeeded!`];
    if (banner && !flags.includes("z")) out.push(banner);
    return out;
  };

  if (LOCAL_NAMES.includes(host)) {
    const open = liveSockets().some((s) => !s.remote && s.local.endsWith(`:${port}`));
    return open ? ok(host, LOCAL_SERVICES[port], LOCAL_BANNERS[port]) : refused(host);
  }
  const remote = REMOTE_HOSTS.find((h) => h.ip === host || h.name === host);
  if (!remote) {
    return /^\d+(\.\d+){3}$/.test(host)
      ? `nc: connect to ${host} port ${port} (tcp) failed: Connection timed out`
      : `nc: getaddrinfo for host "${host}" port ${port}: Name or service not known`;
  }
  const target = `${remote.name} (${remote.ip})`;
  return remote.ports[port] ? ok(target, remote.ports[port], remote.banner?.[port]) : refused(target);
}

function kill(args) {
  // Skip signal options such as -9, -KILL or -s TERM.
  const pids = args.filter((a, i) => !a.startsWith("-") && args[i - 1] !== "-s");
  if (!pids.length) return "kill: usage: kill [-signal] <pid>";
  const out = [];
  for (const arg of pids) {
    const pid = Number(arg);
    if (!/^\d+$/.test(arg)) out.push(`kill: ${arg}: arguments must be process or job IDs`);
    else if (!running().some((p) => p.pid === pid)) out.push(`kill: (${pid}) - No such process`);
    else if (pid === 1) continue; // init ignores the signal
    else if (pid === 3502) out.push("kill: refusing to end your own login shell");
    else {
      // A dying parent takes its children with it.
      const doomed = [pid];
      for (const p of running()) if (doomed.includes(p.ppid)) doomed.push(p.pid);
      killed.push(...doomed);
      if (!TARGETS.includes(pid)) wrong.push(pid);
    }
  }
  return out;
}

const COMMANDS = {
  help: () => HELP,
  intel: () => INTEL,
  ps,
  netstat,
  ss: netstat,
  nc,
  kill,
  clear: () => {
    outEl.replaceChildren();
    return [];
  },
};

function run(text) {
  print(`${PROMPT} ${text}`);
  const [name, ...args] = text.trim().split(/\s+/);
  if (!name) return;
  const command = COMMANDS[name];
  print(command ? command(args) : `-bash: ${name}: command not found (type 'help' for available commands)`);
}

inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const text = inputEl.value;
    inputEl.value = "";
    if (text.trim()) history.push(text);
    historyPos = history.length;
    run(text);
    termEl.scrollTop = termEl.scrollHeight;
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    // Step through previously entered commands.
    e.preventDefault();
    historyPos = Math.max(0, Math.min(history.length, historyPos + (e.key === "ArrowUp" ? -1 : 1)));
    inputEl.value = history[historyPos] || "";
  }
});

// Clicking anywhere in the terminal focuses the prompt, unless the user is selecting text.
termEl.addEventListener("click", () => {
  if (!String(getSelection())) inputEl.focus();
});

function showFeedback(text, kind) {
  feedbackEl.textContent = text;
  feedbackEl.className = `feedback ${kind}`;
}

function start() {
  killed = [];
  wrong = [];
  history = [];
  historyPos = 0;
  solved = false;
  inputEl.disabled = false;
  outEl.replaceChildren();
  print([`Last login: Thu Oct  1 22:41:07 2026 from 10.0.9.14`, "Type 'help' to list available commands.", ""]);
}

// Grading happens only here, once, when the user submits.
document.getElementById("submit").addEventListener("click", () => {
  if (solved) return;
  if (!killed.length) {
    showFeedback("Investigate in the terminal and kill at least one process before submitting.", "error");
    return;
  }
  solved = true;
  inputEl.disabled = true;
  const correct = TARGETS.filter((pid) => killed.includes(pid)).length;
  const score = Math.max(0, correct - wrong.length);
  const perfect = score === TARGETS.length;

  let detail = `${correct} of ${TARGETS.length} compromised vendors and services disconnected`;
  if (wrong.length) detail += `, minus ${wrong.length} for killing processes that should have kept running`;
  showFeedback(
    `Score: ${score} / ${TARGETS.length} (${detail}). ` +
      (perfect
        ? "nc showed that agentd talks to HelioRMM, syncd to Northwind MFT and connector to PayCrest, all named in the bulletin, and that kworkerd was the shell listening on tcp/4444. Apache, MySQL, SSH and the backup, CDN and package mirror vendors were left alone."
        : "Press Reset to try again."),
    perfect ? "success" : "error"
  );
  document.getElementById("submit").disabled = true;
});

document.getElementById("reset").addEventListener("click", () => {
  document.getElementById("submit").disabled = false;
  showFeedback("", "");
  start();
  inputEl.focus();
});

start();
