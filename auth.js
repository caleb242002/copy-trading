// Demo authentication. Accounts live in localStorage only; nothing is sent anywhere.
const USERS_KEY = "twc_users";
const SESSION_KEY = "twc_session";
const DEMO = { name: "Demo Investor", email: "demo@tradewithcaleb.com", password: "demo1234" };

const params = new URLSearchParams(location.search);
const next = params.get("next") || "#/dashboard";

const getUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
const setUsers = (u) => localStorage.setItem(USERS_KEY, JSON.stringify(u));

// Make sure the demo account always exists
const users = getUsers();
if (!users[DEMO.email]) {
  users[DEMO.email] = DEMO;
  setUsers(users);
}

// Already signed in → go straight to the app
if (localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)) {
  location.replace("app.html" + next);
}

function signIn(user, remember = true) {
  const session = JSON.stringify({ name: user.name, email: user.email });
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, session);
  location.href = "app.html" + next;
}

function toast(msg, kind = "") {
  const el = document.createElement("div");
  el.className = "toast" + (kind ? " toast--" + kind : "");
  el.textContent = msg;
  document.getElementById("toasts").appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ----- Tabs -----
const titles = {
  login: ["Welcome back", "Sign in to your investor account."],
  register: ["Create your account", "Start with $10,000 in simulated funds."],
};

function showTab(name) {
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.tab === name);
    b.setAttribute("aria-selected", b.dataset.tab === name);
  });
  document.querySelectorAll("[data-form]").forEach((f) => f.classList.toggle("is-active", f.dataset.form === name));
  document.getElementById("authTitle").textContent = titles[name][0];
  document.getElementById("authSub").textContent = titles[name][1];
  history.replaceState(null, "", location.search + (name === "register" ? "#register" : "#login"));
}

document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
showTab(location.hash === "#register" ? "register" : "login");

// ----- Validation helpers -----
function setError(input, msg) {
  const err = input.closest(".field").querySelector(".error");
  err.textContent = msg || "";
  input.classList.toggle("is-invalid", !!msg);
  return !msg;
}

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// ----- Login -----
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const { email, password, remember } = loginForm.elements;
  const mail = email.value.trim().toLowerCase();
  let ok = setError(email, !mail ? "Enter your email" : !isEmail(mail) ? "Enter a valid email" : "");
  ok = setError(password, !password.value ? "Enter your password" : "") && ok;
  if (!ok) return;

  const user = getUsers()[mail];
  if (!user || user.password !== password.value) {
    setError(password, "Email or password is incorrect");
    return;
  }
  signIn(user, remember.checked);
});

document.getElementById("demoBtn").addEventListener("click", () => signIn(DEMO));

document.getElementById("forgot").addEventListener("click", (e) => {
  e.preventDefault();
  toast("Password reset is disabled in the demo. Use the demo login above.");
});

// ----- Register -----
const regForm = document.getElementById("registerForm");
const strengthBars = document.querySelectorAll("#strength i");
const strengthColors = ["#ff5a6a", "#ffb547", "#4a9df8", "#2ed18b"];

function scorePassword(p) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
  return s;
}

regForm.elements.password.addEventListener("input", (e) => {
  const s = scorePassword(e.target.value);
  strengthBars.forEach((bar, i) => (bar.style.background = i < s ? strengthColors[s - 1] : ""));
});

regForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const { name, email, password, confirm, terms } = regForm.elements;
  const mail = email.value.trim().toLowerCase();
  const all = getUsers();

  let ok = setError(name, name.value.trim().length < 2 ? "Enter your full name" : "");
  ok = setError(email, !isEmail(mail) ? "Enter a valid email" : all[mail] ? "An account with this email already exists" : "") && ok;
  ok = setError(password, password.value.length < 8 ? "Use at least 8 characters" : "") && ok;
  ok = setError(confirm, confirm.value !== password.value ? "Passwords do not match" : "") && ok;
  ok = setError(terms, !terms.checked ? "Please accept to continue" : "") && ok;
  if (!ok) return;

  const user = { name: name.value.trim(), email: mail, password: password.value };
  all[mail] = user;
  setUsers(all);
  signIn(user);
});

// Clear an error as soon as the user edits the field
document.querySelectorAll(".auth__form input").forEach((input) =>
  input.addEventListener("input", () => setError(input, ""))
);
