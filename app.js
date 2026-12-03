const app = document.getElementById("app");
const statusBox = document.getElementById("status");
const KEY = "shownest-bookings-v1";
let redrawSeats = null;

const say = text => { statusBox.textContent = text; };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
  catch (e) { say("Could not save. Check your browser's storage settings."); return false; }
}
const withLock = fn => (navigator.locks ? navigator.locks.request(KEY, fn) : fn());
const today = offset => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");           // YYYY-MM-DD, local time
};

function home() {
  const options = key => [...new Set(MOVIES.map(m => m[key]))].map(v => `<option>${v}</option>`).join("");
  app.innerHTML = `<h1>Now showing</h1>
    <div class="controls">
      <input id="q" type="search" placeholder="Search movies" aria-label="Search movies">
      <select id="lang" aria-label="Language"><option value="">All languages</option>${options("language")}</select>
      <select id="genre" aria-label="Genre"><option value="">All genres</option>${options("genre")}</select>
    </div><div class="movies" id="list"></div>`;
  const q = document.getElementById("q"), lang = document.getElementById("lang"), genre = document.getElementById("genre");
  const draw = () => {
    const found = MOVIES.filter(m =>
      m.title.toLowerCase().includes(q.value.trim().toLowerCase()) &&
      (!lang.value || m.language === lang.value) && (!genre.value || m.genre === genre.value));
    document.getElementById("list").innerHTML = found.map(m => `
      <a class="card" href="#/movie/${m.id}">
        <div class="poster" style="background:${m.color}">${m.title}</div>
        <div><strong>${m.title}</strong><br>${m.language} · ${m.genre}</div>
      </a>`).join("") || "<p>No movies match.</p>";
  };
  app.oninput = draw;
  draw();
}

function movie(m) {
  app.innerHTML = `<h1>${m.title}</h1><p>${m.language} · ${m.genre} · ${m.mins} min</p>
    <div class="controls"><label for="date">Date</label>
    <input id="date" type="date" min="${today(0)}" max="${today(6)}" value="${today(1)}"></div>
    <div id="shows"></div>`;
  const date = document.getElementById("date");
  const draw = () => {
    const now = new Date();
    const valid = date.value >= today(0) && date.value <= today(6);
    document.getElementById("shows").innerHTML = !valid ? "<p>Pick a date within the next week.</p>" :
      THEATRES.map((t, i) => `<section class="theatre"><h3>${t}</h3>${
        TIMES.filter(time => new Date(`${date.value}T${time}`) > now)
          .map(time => `<a class="time" href="#/seats/${m.id}/${i}/${date.value}/${time}">${time}</a>`)
          .join("") || "No more shows on this date."}</section>`).join("");
  };
  app.oninput = draw;
  draw();
}

function seatsPage(m, t, date, time) {
  const show = [m.id, t, date, time].join("|");
  const selected = new Set();
  const grid = [];
  // A few seats are pre-booked so the demo hall looks realistic
  const booked = () => new Set(["C5", "C6", "E7", "F1", "F2",
    ...load().filter(b => b.show === show).flatMap(b => b.seats)]);
  const total = () => [...selected].reduce((sum, id) => sum + price(id[0]), 0);
  const summary = () => selected.size ? `${[...selected].join(", ")} · ₹${total()}` : "No seats selected.";

  app.innerHTML = `<h1>${m.title}</h1><p>${THEATRES[t]} · ${date} · ${time}</p>
    <form class="controls" id="finder"><label for="count">Seats together</label>
      <input id="count" type="number" min="1" max="6" value="2" required><button>Find best seats</button></form>
    <p>A to C ₹160, D to F ₹220, G to H ₹300. ✓ selected, ✕ booked. Use arrow keys to move between seats.</p>
    <div class="scroll"><div class="hall" id="hall" role="group" aria-label="Seating layout">
      <div class="screen">Screen this way</div></div></div>
    <div class="bar"><p id="summary"></p><button id="book">Book seats</button></div>`;
  const hall = document.getElementById("hall");

  ROWS.forEach((letter, r) => {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<span aria-hidden="true">${letter}</span>`;
    let n = 0;
    grid[r] = [...PLAN].map((type, c) => {
      const el = document.createElement(type === "S" ? "button" : "div");
      row.appendChild(el);
      if (type !== "S") { el.className = "aisle"; return null; }
      el.type = "button";
      Object.assign(el.dataset, { id: letter + ++n, n, r, c });
      el.tabIndex = r === 0 && c === 0 ? 0 : -1;
      return el;
    });
    hall.appendChild(row);
  });
  const all = grid.flat().filter(Boolean);
  const tabStop = seat => { all.forEach(s => s.tabIndex = -1); seat.tabIndex = 0; };

  function draw() {
    const taken = booked();
    all.forEach(s => {
      const id = s.dataset.id;
      if (taken.has(id)) selected.delete(id);
      const state = taken.has(id) ? "booked" : selected.has(id) ? "selected" : "available";
      s.className = "seat " + state;
      s.textContent = state === "booked" ? "✕" : state === "selected" ? "✓" : s.dataset.n;
      s.setAttribute("aria-label", `Seat ${id}, ${state}, ${price(id[0])} rupees`);
      s.setAttribute("aria-pressed", state === "selected");
      s.setAttribute("aria-disabled", state === "booked");
    });
    document.getElementById("summary").textContent = summary();
  }

  document.getElementById("finder").onsubmit = e => {
    e.preventDefault();
    const n = Number(document.getElementById("count").value);
    const taken = booked();
    let best = null;
    grid.forEach((row, r) => {
      for (let start = 0; start + n <= row.length; start++) {
        const block = row.slice(start, start + n);
        if (block.some(s => !s || taken.has(s.dataset.id))) continue;
        const score = Math.abs(start + (n - 1) / 2 - (PLAN.length - 1) / 2) + Math.abs(r - 4) * 1.5;
        if (!best || score < best.score) best = { block, score };
      }
    });
    selected.clear();
    if (best) {
      best.block.forEach(s => selected.add(s.dataset.id));
      tabStop(best.block[0]);
      best.block[0].scrollIntoView({ block: "nearest", inline: "center" });
    }
    draw();
    say(best ? `Best seats: ${summary()}` : `No ${n} seats together. Try a smaller group.`);
  };

  hall.onclick = e => {
    const s = e.target.closest(".seat");
    if (!s) return;
    tabStop(s);
    const id = s.dataset.id;
    if (booked().has(id)) return say(`Seat ${id} is already booked.`);
    selected.has(id) ? selected.delete(id) : selected.add(id);
    draw();
    say(summary());
  };

  hall.onkeydown = e => {
    const s = e.target.closest(".seat");
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!s || !move) return;
    e.preventDefault();
    let r = Number(s.dataset.r), c = Number(s.dataset.c);
    do { r += move[0]; c += move[1]; } while (grid[r] && grid[r][c] === null);
    const next = grid[r] && grid[r][c];
    if (next) { tabStop(next); next.focus(); }
  };

  document.getElementById("book").onclick = () => withLock(() => {
    if (!selected.size) return say("Select at least one seat first.");
    if (new Date(`${date}T${time}`) <= new Date()) return say("This show has already started.");
    const taken = booked();
    if ([...selected].some(id => taken.has(id))) { draw(); return say("A seat was just taken. Nothing was booked."); }
    const booking = { id: "SN" + Date.now(), show, title: m.title, theatre: THEATRES[t], date, time,
      seats: [...selected], total: total() };
    if (!save([...load(), booking])) return;
    location.hash = "#/bookings";
    setTimeout(() => say(`Booking confirmed: ${booking.id}`), 50);
  });

  redrawSeats = draw;
  draw();
}

function bookings() {
  const list = load();
  app.innerHTML = "<h1>My bookings</h1>" + (list.map(b => `
    <section class="theatre"><h3>${b.title}</h3>
      <p>${b.theatre} · ${b.date} · ${b.time}<br>Seats ${b.seats.join(", ")} · ₹${b.total}<br>ID ${b.id}</p>
      <button data-cancel="${b.id}">Cancel booking</button></section>`).join("") || "<p>No bookings yet.</p>");
}

app.addEventListener("click", e => {
  const id = e.target.dataset.cancel;
  if (!id || !confirm("Cancel this booking?")) return;
  withLock(() => {
    if (save(load().filter(b => b.id !== id))) { bookings(); say("Booking cancelled."); }
  });
});

function route() {
  const [, page, id, t, date, time] = location.hash.split("/");
  const m = MOVIES.find(x => x.id === id);
  app.oninput = null;
  redrawSeats = null;
  say("");
  if (page === "movie" && m) movie(m);
  else if (page === "seats" && m && THEATRES[t] && TIMES.includes(time) && /^\d{4}-\d{2}-\d{2}$/.test(date)) seatsPage(m, Number(t), date, time);
  else if (page === "bookings") bookings();
  else home();
}
window.addEventListener("hashchange", () => { route(); app.focus(); });
window.addEventListener("storage", () => redrawSeats ? redrawSeats() : route());
route();
