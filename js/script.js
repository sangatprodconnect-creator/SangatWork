/* ================= GLOBAL STATE ================= */

let CURRENT_EMAIL = null;
let CURRENT_ROLE = null;
let SELECTED_MEMBER = null;

/* ================= ROLES ================= */

const ROLES = {
  "ceo@sangat.com": "admin",
  "director@sangat.com": "admin",
  "manager@sangat.com": "admin",
  "designer@sangat.com": "worker",
  "wordpress@sangat.com": "worker",
  "editor@sangat.com": "worker"
};

/* ================= LOGIN ================= */

async function login() {
  const email = loginUser.value;
  const password = document.getElementById("password").value;

  if (!email || !password) {
    alert("Select user and enter password");
    return;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    alert(error.message);
    return;
  }

  CURRENT_EMAIL = data.user.email;
  CURRENT_ROLE = ROLES[CURRENT_EMAIL] || "worker";

  document.getElementById("login").remove();
  document.getElementById("app").classList.remove("hidden");

  renderSidebar();
  openMyTasks();
}

async function logout() {
  await supabase.auth.signOut();
  location.reload();
}

/* ================= SIDEBAR ================= */

function renderSidebar() {
  sidebar.innerHTML = `
    <button class="menu-btn" onclick="openMyTasks()">My Tasks</button>
    <button class="menu-btn" onclick="openMyNotices()">My Notices</button>

    ${CURRENT_ROLE === "admin" ? `
      <button class="menu-btn" onclick="openTeamTasks()">Team Tasks</button>
      <button class="menu-btn" onclick="openAllNotices()">All Notices</button>
      <button class="menu-btn" onclick="openSendNotice()">Send Notice</button>
      <button class="menu-btn" onclick="openAdminCleanup()">Data Cleanup</button>
    ` : ""}
  `;
}

/* ================= MY TASKS ================= */

async function openMyTasks() {
  panelTitle.innerText = "My Tasks";

  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("assigned_to", CURRENT_EMAIL)
    .order("deadline");

  let html = `
    <div class="panel">
      <table>
        <tr><th>Date</th><th>Task</th><th>Done</th></tr>
  `;

  if (data.length === 0) {
    html += `
      <tr>
        <td colspan="3" style="text-align:center;color:#a1a1aa">
          No tasks assigned
        </td>
      </tr>`;
  }

  data.forEach(t => {
    html += `
      <tr>
        <td>${t.deadline}</td>
        <td>${t.text}</td>
        <td>
          <input type="checkbox" ${t.done ? "checked" : ""}
            onchange="toggleTask('${t.id}', ${t.done})">
        </td>
      </tr>`;
  });

  html += `</table></div>`;
  panelContent.innerHTML = html;
}

async function toggleTask(id, done) {
  await supabase
    .from("tasks")
    .update({ done: !done })
    .eq("id", id);

  openMyTasks(); // refresh instantly
}

/* ================= TEAM TASKS (ADMIN) ================= */

function openTeamTasks() {
  panelTitle.innerText = "Team Tasks";

  panelContent.innerHTML = `
    <div class="panel">
      <select onchange="selectMember(this.value)">
        <option value="">Select Member</option>
        ${Object.keys(ROLES).map(e => `<option>${e}</option>`).join("")}
      </select>
    </div>`;
}

async function selectMember(email) {
  if (!email) return;
  SELECTED_MEMBER = email;

  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("assigned_to", email)
    .order("deadline");

  let html = `
    <div class="panel">
      <textarea id="taskText" placeholder="Task"></textarea>
      <input type="date" id="taskDate">
      <button class="primary" onclick="assignTask()">Assign</button>
    </div>

    <div class="panel">
      <table>
        <tr><th>Date</th><th>Task</th><th>Status</th><th>Action</th></tr>
  `;

  data.forEach(t => {
    html += `
      <tr>
        <td>${t.deadline}</td>
        <td>${t.text}</td>
        <td>${t.done ? "Done" : "Pending"}</td>
        <td>
          <button class="delete-btn"
            onclick="deleteTask('${t.id}')">Delete</button>
        </td>
      </tr>`;
  });

  html += `</table></div>`;
  panelContent.innerHTML = html;
}

async function assignTask() {
  if (!taskText.value || !taskDate.value) {
    alert("Task and date required");
    return;
  }

  await supabase.from("tasks").insert({
    text: taskText.value,
    deadline: taskDate.value,
    done: false,
    assigned_to: SELECTED_MEMBER,
    assigned_by: CURRENT_EMAIL
  });

  taskText.value = "";
  selectMember(SELECTED_MEMBER); // refresh instantly
}

/* ================= DELETE TASK (FIXED) ================= */

async function deleteTask(id) {
  if (!confirm("Delete this task?")) return;

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  // 🔄 instant refresh
  if (CURRENT_ROLE === "admin" && SELECTED_MEMBER) {
    selectMember(SELECTED_MEMBER);
  } else {
    openMyTasks();
  }
}

/* ================= NOTICES ================= */

async function openMyNotices() {
  panelTitle.innerText = "My Notices";

  const { data } = await supabase
    .from("notices")
    .select("*")
    .or(`to_user.eq.${CURRENT_EMAIL},to_user.eq.ALL`)
    .order("created_at", { ascending: false });

  let html = `<div class="panel">`;

  data.forEach(n => {
    html += `
      <p>
        <small>${n.by_user}</small><br>
        ${n.text}
      </p>`;
  });

  html += `</div>`;
  panelContent.innerHTML = html;
}

/* ================= ALL NOTICES (ADMIN) ================= */

async function openAllNotices() {
  panelTitle.innerText = "All Notices";

  const { data } = await supabase
    .from("notices")
    .select("*")
    .order("created_at", { ascending: false });

  let html = `<div class="panel">`;

  data.forEach(n => {
    html += `
      <p>
        <small>${n.by_user} → ${n.to_user}</small><br>
        ${n.text}<br>
        <button class="delete-btn"
          onclick="deleteNotice('${n.id}')">Delete</button>
      </p>`;
  });

  html += `</div>`;
  panelContent.innerHTML = html;
}

/* ================= DELETE NOTICE (FIXED) ================= */

async function deleteNotice(id) {
  if (!confirm("Delete this notice?")) return;

  const { error } = await supabase
    .from("notices")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  openAllNotices(); // instant refresh
}

/* ================= SEND NOTICE ================= */

function openSendNotice() {
  panelTitle.innerText = "Send Notice";

  panelContent.innerHTML = `
    <div class="panel">
      <textarea id="noticeText"></textarea>
      <select id="noticeTo">
        <option value="ALL">All</option>
        ${Object.keys(ROLES).map(e => `<option>${e}</option>`).join("")}
      </select>
      <button class="primary" onclick="sendNotice()">Send</button>
    </div>`;
}

async function sendNotice() {
  if (!noticeText.value) {
    alert("Notice text required");
    return;
  }

  await supabase.from("notices").insert({
    text: noticeText.value,
    to_user: noticeTo.value,
    by_user: CURRENT_EMAIL
  });

  noticeText.value = "";
  alert("Notice sent");
}

/* ================= ADMIN CLEANUP ================= */

function openAdminCleanup() {
  panelTitle.innerText = "Data Cleanup";

  panelContent.innerHTML = `
    <div class="panel">
      <button class="primary" onclick="deleteLastMonthTasks()">
        Delete Last Month Tasks
      </button>
      <br><br>
      <button class="primary" style="background:red"
        onclick="deleteAllTasks()">
        Delete ALL Tasks
      </button>
    </div>`;
}

async function deleteLastMonthTasks() {
  if (!confirm("Delete tasks older than 30 days?")) return;

  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const cutoff = d.toISOString().split("T")[0];

  await supabase.from("tasks").delete().lt("deadline", cutoff);

  openAdminCleanup(); // refresh
}

async function deleteAllTasks() {
  if (!confirm("DELETE ALL TASKS?")) return;

  await supabase.from("tasks").delete().neq("id", "");

  openAdminCleanup(); // refresh
}
