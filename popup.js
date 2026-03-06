// FB Grow — Popup Script

// ─── Best Times Data ─────────────────────────────────────────
// heat: 0 = cool, 1 = warm, 2 = hot
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = ["6AM", "9AM", "12PM", "3PM", "6PM", "9PM"];

const HEAT_MAP = {
  // [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
  "6AM":  [0, 0, 1, 0, 0, 0, 0],
  "9AM":  [1, 2, 2, 2, 2, 1, 0],
  "12PM": [1, 1, 2, 2, 1, 1, 0],
  "3PM":  [1, 2, 2, 2, 2, 0, 0],
  "6PM":  [0, 1, 1, 1, 1, 0, 0],
  "9PM":  [0, 0, 0, 0, 1, 0, 0],
};

const POST_TYPE_ICONS = {
  photo: "📷", status: "✍️", link: "🔗",
  story: "✨", reel: "🎬", event: "📅"
};

// ─── Build Best Times Grid ────────────────────────────────────
function buildTimesGrid() {
  const grid = document.getElementById("timesGrid");
  grid.innerHTML = "";
  DAYS.forEach((day, di) => {
    const col = document.createElement("div");
    col.className = "day-col";
    const label = document.createElement("div");
    label.className = "day-label";
    label.textContent = day;
    col.appendChild(label);
    TIMES.forEach((t) => {
      const heat = HEAT_MAP[t][di];
      const slot = document.createElement("div");
      slot.className = `time-slot ${heat === 2 ? "hot" : heat === 1 ? "warm" : "cool"}`;
      slot.title = `${day} ${t}`;
      col.appendChild(slot);
    });
    grid.appendChild(col);
  });
}

// ─── Tabs ─────────────────────────────────────────────────────
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add("active");
    if (tab.dataset.tab === "reminders") renderReminders();
  });
});

// ─── Storage Helpers ──────────────────────────────────────────
function getReminders(cb) {
  chrome.storage.local.get(["reminders"], (r) => cb(r.reminders || []));
}
function saveReminders(reminders, cb) {
  chrome.storage.local.set({ reminders }, cb);
}

// ─── Add Reminder ─────────────────────────────────────────────
document.getElementById("addReminderBtn").addEventListener("click", () => {
  const label = document.getElementById("reminderLabel").value.trim();
  const timeVal = document.getElementById("reminderTime").value;
  const postType = document.getElementById("postType").value;
  const note = document.getElementById("reminderNote").value.trim();

  if (!label || !timeVal) {
    alert("Please enter a label and pick a date & time.");
    return;
  }

  const timestamp = new Date(timeVal).getTime();
  if (timestamp <= Date.now()) {
    alert("Please choose a future date and time.");
    return;
  }

  const id = `r_${Date.now()}`;
  const reminder = { id, label, timestamp, postType, note, fired: false };

  getReminders((reminders) => {
    reminders.push(reminder);
    saveReminders(reminders, () => {
      // Schedule alarm
      chrome.alarms.create(`reminder_${id}`, { when: timestamp });

      // Reset form
      document.getElementById("reminderLabel").value = "";
      document.getElementById("reminderTime").value = "";
      document.getElementById("reminderNote").value = "";

      showToast("✓ Reminder scheduled!");
    });
  });
});

// ─── Render Reminders ─────────────────────────────────────────
function renderReminders() {
  getReminders((reminders) => {
    const list = document.getElementById("remindersList");
    const statsRow = document.getElementById("statsRow");

    reminders.sort((a, b) => a.timestamp - b.timestamp);

    const pending = reminders.filter((r) => !r.fired);
    const done = reminders.filter((r) => r.fired);
    const total = reminders.length;

    statsRow.innerHTML = `
      <div class="stat-box">
        <div class="stat-val">${total}</div>
        <div class="stat-label">Total Scheduled</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${pending.length}</div>
        <div class="stat-label">Pending</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${done.length}</div>
        <div class="stat-label">Completed</div>
      </div>
    `;

    if (reminders.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="emoji">📭</div>
          <p>No reminders yet.<br>Go to the Schedule tab to add one!</p>
        </div>
      `;
      return;
    }

    list.innerHTML = reminders.map((r) => {
      const dt = new Date(r.timestamp);
      const dateStr = dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
      const timeStr = dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
      const icon = POST_TYPE_ICONS[r.postType] || "📌";
      const badge = r.fired
        ? `<span class="reminder-badge badge-done">✓ Done</span>`
        : `<span class="reminder-badge badge-pending">Pending</span>`;

      return `
        <div class="reminder-item ${r.fired ? "fired" : ""}">
          <div class="reminder-icon">${icon}</div>
          <div class="reminder-body">
            <div class="reminder-label">${escHtml(r.label)}</div>
            <div class="reminder-time">📅 ${dateStr} · ${timeStr}</div>
            ${r.note ? `<div class="reminder-note">${escHtml(r.note)}</div>` : ""}
            <div style="margin-top:6px; display:flex; gap:6px; align-items:center;">
              ${badge}
              <button class="btn btn-danger" onclick="deleteReminder('${r.id}')">✕ Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join("");
  });
}

window.deleteReminder = function (id) {
  getReminders((reminders) => {
    const updated = reminders.filter((r) => r.id !== id);
    saveReminders(updated, () => {
      chrome.alarms.clear(`reminder_${id}`);
      renderReminders();
      showToast("Reminder removed");
    });
  });
};

// ─── Toast ────────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

// ─── Escape HTML ──────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ─── Set default datetime to next best time ──────────────────
function setDefaultDateTime() {
  const now = new Date();
  now.setHours(now.getHours() + 1, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  const formatted = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
  document.getElementById("reminderTime").value = formatted;
}

// ─── Init ─────────────────────────────────────────────────────
buildTimesGrid();
setDefaultDateTime();
