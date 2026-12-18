const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* Clinic calendar.
   CLOSED: confirmed closed dates as YYYY-MM-DD. The form will not accept them.
   CHECK:  holiday dates still to be confirmed. The form accepts them with a reminder. */
const CLOSED = [];
const CHECK = ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];

/* Everything runs on clinic time, wherever the visitor is */
const manila = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
const today = `${manila.getFullYear()}-${String(manila.getMonth() + 1).padStart(2, "0")}-${String(manila.getDate()).padStart(2, "0")}`;
$("#year").textContent = manila.getFullYear();

if (manila.getDay() !== 0 && !CLOSED.includes(today) && !CHECK.includes(today)) {
  const hour = manila.getHours();
  if (hour < 10) $("#open-now").textContent = "Open today, 10 AM to 5 PM";
  else if (hour < 17) $("#open-now").textContent = "Open now until 5 PM";
}

/* Menu */
const header = $(".site-header"), menuBtn = $(".menu-btn");
const setMenu = open => {
  header.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("open")));
$$("a", header).forEach(a => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("click", e => { if (!header.contains(e.target)) setMenu(false); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && header.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
});

/* Highlight the current section in the menu */
const links = new Map($$("#menu a").map(a => [a.hash.slice(1), a]));
const spy = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  links.forEach(a => a.removeAttribute("aria-current"));
  links.get(e.target.dataset.nav || e.target.id)?.setAttribute("aria-current", "true");
}), { rootMargin: "-35% 0px -60% 0px" });
$$("main > section").forEach(s => spy.observe(s));

/* Choosing a service anywhere on the page fills it in on the form */
$$("[data-service]").forEach(a => a.addEventListener("click", () => { $("#f-service").value = a.dataset.service; }));

/* Before and after cases */
const pair = $(".case-pair"), tabs = $$(".case-tabs button");
tabs.forEach(b => b.addEventListener("click", async () => {
  tabs.forEach(t => t.setAttribute("aria-pressed", t === b));
  const src = side => `assets/img/case-${b.dataset.case}-${side}.webp`;
  pair.classList.add("swap");
  await Promise.all(["before", "after"].map(side => {
    const img = new Image(); img.src = src(side); return img.decode().catch(() => {});
  }));
  if (b.getAttribute("aria-pressed") !== "true") return;
  $("#case-before").src = src("before");
  $("#case-before").alt = `Before treatment: ${b.dataset.alt}`;
  $("#case-after").src = src("after");
  $("#case-after").alt = "After treatment: the same teeth, even and bright";
  pair.classList.remove("swap");
}));

/* Gallery viewer */
const viewer = $("#viewer"), shots = $$(".gallery img");
let at = 0;
const show = i => {
  at = (i + shots.length) % shots.length;
  const img = $("img", viewer);
  img.src = shots[at].src;
  img.alt = shots[at].alt;
  $("p", viewer).textContent = shots[at].alt;
};
$$(".gallery button").forEach((b, i) => b.addEventListener("click", () => { show(i); viewer.showModal(); }));
$$("[data-step]", viewer).forEach(b => b.addEventListener("click", () => show(at + Number(b.dataset.step))));
$("[data-close]", viewer).addEventListener("click", () => viewer.close());
viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") show(at + 1);
  if (e.key === "ArrowLeft") show(at - 1);
});

/* Booking request. Nothing is stored: it opens the visitor's own Messenger or email with the message ready. */
const form = $("#book-form"), status = $("#form-status");
form.date.min = today;
const dayOf = v => new Date(`${v}T00:00`);
const checks = {
  name: v => v.trim() ? "" : "Please enter your name.",
  phone: v => /^(\+?63|0)9\d{9}$/.test(v.replace(/[\s().-]/g, "")) ? "" : "Please enter a mobile number like 0917 123 4567.",
  date: v => !v ? "Please choose a date."
    : v < today ? "Please choose today or a later date."
    : dayOf(v).getDay() === 0 ? "We’re closed on Sundays. Please choose another day."
    : CLOSED.includes(v) ? "We’re closed that day. Please choose another date." : ""
};
const check = name => {
  const input = form.elements[name], err = $(`#e-${name}`), msg = checks[name](input.value);
  err.textContent = msg;
  input.setAttribute("aria-invalid", Boolean(msg));
  input.setAttribute("aria-describedby", err.id);
  return !msg;
};
Object.keys(checks).forEach(n => form.elements[n].addEventListener("change", () => check(n)));

form.addEventListener("submit", async e => {
  e.preventDefault();
  const bad = Object.keys(checks).filter(n => !check(n));
  if (bad.length) { status.textContent = ""; form.elements[bad[0]].focus(); return; }

  const f = form.elements;
  const lines = [
    "Hi Kidlap Dental Clinic, I would like to book an appointment.",
    `Name: ${f.name.value.trim()}`,
    `Mobile: ${f.phone.value.trim()}`,
    `Service: ${f.service.value}`,
    `Date: ${dayOf(f.date.value).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`,
    `Time: ${f.time.value}`
  ];
  if (f.note.value.trim()) lines.push(`Note: ${f.note.value.trim()}`);
  const text = lines.join("\n"), body = encodeURIComponent(text);
  const holiday = CHECK.includes(f.date.value) ? " Our hours may change over the holidays, so please wait for our reply before coming in." : "";

  if (e.submitter?.value === "email") {
    location.href = `mailto:kidlapdental.gg@gmail.com?subject=${encodeURIComponent("Appointment request")}&body=${body}`;
    status.textContent = `Your email is ready. Press send to finish.${holiday}`;
    return;
  }
  /* Open the tab before awaiting the clipboard, or browsers treat it as a pop-up */
  const tab = window.open("", "_blank");
  let copied = true;
  try { await navigator.clipboard.writeText(text); } catch { copied = false; }
  const url = `https://m.me/kidlapdental?text=${body}`;
  if (tab) { tab.opener = null; tab.location = url; } else location.href = url;
  status.textContent = `Messenger is opening. ${copied ? "If the message box is empty, paste: your details are already copied." : "If the message box is empty, please type your details there."} Press send to finish.${holiday}`;
});
