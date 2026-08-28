(function () {
  "use strict";

  var STORAGE_PREFIX = "weeknotes:";
  var NOTES_KEY = STORAGE_PREFIX + "notes";
  var VIEW_KEY = STORAGE_PREFIX + "view";
  var weekOffset = 0; // 0 = current week, negative = past, positive = future

  // ---------- View ----------
  var view = (function () {
    var h = location.hash;
    if (h === "#notes" || h === "#todos") return h.slice(1);
    try {
      var s = localStorage.getItem(VIEW_KEY);
      if (s === "notes" || s === "todos") return s;
    } catch (e) {}
    return "todos";
  })();

  // ---------- Date helpers (Monday-start weeks) ----------
  function getMonday(date) {
    var d = new Date(date);
    var day = (d.getDay() + 6) % 7; // 0 = Monday
    d.setDate(d.getDate() - day);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function getISOWeek(monday) {
    var d = new Date(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    var weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return { year: d.getUTCFullYear(), week: weekNo };
  }

  function weekKey(date) {
    var m = getMonday(date);
    var iso = getISOWeek(m);
    return iso.year + "-W" + (iso.week < 10 ? "0" + iso.week : iso.week);
  }

  function weekRangeLabel(monday) {
    var sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    var opt = { month: "short", day: "numeric" };
    return monday.toLocaleDateString(undefined, opt) + " – " + sunday.toLocaleDateString(undefined, opt);
  }

  // ---------- Storage ----------
  function loadWeek(key) {
    try {
      var raw = localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveWeek(key, items) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(items));
    } catch (e) {}
  }

  function loadNotes() {
    try {
      var raw = localStorage.getItem(NOTES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveNotes(items) {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(items));
    } catch (e) {}
  }

  // ---------- DOM refs ----------
  var todosView = document.getElementById("todosView");
  var notesView = document.getElementById("notesView");
  var tabTodos = document.querySelector('[data-view="todos"]');
  var tabNotes = document.querySelector('[data-view="notes"]');

  var listEl = document.getElementById("list");
  var emptyEl = document.getElementById("empty");
  var weekLabelEl = document.getElementById("weekLabel");
  var weekRangeEl = document.getElementById("weekRange");
  var countEl = document.getElementById("count");

  var notesListEl = document.getElementById("notesList");
  var notesEmptyEl = document.getElementById("notesEmpty");
  var notesInput = document.getElementById("notesAddInput");

  function currentKey() {
    var base = new Date();
    base.setDate(base.getDate() + weekOffset * 7);
    return weekKey(base);
  }

  // ---------- Rendering ----------
  function renderTodos() {
    var key = currentKey();
    var monday = getMonday((function () {
      var d = new Date();
      d.setDate(d.getDate() + weekOffset * 7);
      return d;
    })());

    var iso = getISOWeek(monday);
    weekLabelEl.textContent = "Week " + iso.week + " · " + iso.year;
    weekRangeEl.textContent = weekRangeLabel(monday);

    var items = loadWeek(key);
    listEl.innerHTML = "";

    if (items.length === 0) {
      emptyEl.classList.remove("hidden");
    } else {
      emptyEl.classList.add("hidden");
    }

    var doneCount = 0;
    items.forEach(function (item, idx) {
      if (item.done) doneCount++;

      var li = document.createElement("li");
      li.className = "item" + (item.done ? " done" : "");

      var check = document.createElement("input");
      check.type = "checkbox";
      check.className = "check";
      check.checked = !!item.done;
      check.setAttribute("aria-label", "Mark done");
      check.addEventListener("change", function () {
        toggle(idx);
      });

      var text = document.createElement("span");
      text.className = "text";
      text.textContent = item.text;

      var del = document.createElement("button");
      del.className = "del";
      del.type = "button";
      del.innerHTML = "&times;";
      del.setAttribute("aria-label", "Delete task");
      del.addEventListener("click", function () {
        removeTodo(idx);
      });

      li.appendChild(check);
      li.appendChild(text);
      li.appendChild(del);
      listEl.appendChild(li);
    });

    countEl.textContent = items.length ? doneCount + " / " + items.length + " done" : "";
  }

  function renderNotes() {
    var items = loadNotes();
    notesListEl.innerHTML = "";

    if (items.length === 0) {
      notesEmptyEl.classList.remove("hidden");
    } else {
      notesEmptyEl.classList.add("hidden");
    }

    items.forEach(function (item, idx) {
      var li = document.createElement("li");
      li.className = "item";

      var text = document.createElement("span");
      text.className = "text";
      text.textContent = item.text;

      var del = document.createElement("button");
      del.className = "del";
      del.type = "button";
      del.innerHTML = "&times;";
      del.setAttribute("aria-label", "Delete note");
      del.addEventListener("click", function () {
        removeNote(idx);
      });

      li.appendChild(text);
      li.appendChild(del);
      notesListEl.appendChild(li);
    });
  }

  function render() {
    if (view === "notes") renderNotes();
    else renderTodos();
  }

  function showView(v) {
    if (v !== "notes" && v !== "todos") return;
    view = v;
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
    if (location.hash !== "#" + v) {
      history.replaceState(null, "", "#" + v);
    }
    todosView.classList.toggle("hidden", v !== "todos");
    notesView.classList.toggle("hidden", v !== "notes");
    if (v === "todos") {
      tabTodos.setAttribute("aria-current", "page");
      tabNotes.removeAttribute("aria-current");
    } else {
      tabNotes.setAttribute("aria-current", "page");
      tabTodos.removeAttribute("aria-current");
    }
    render();
  }

  // ---------- Mutations ----------
  function mutateTodos(fn) {
    var key = currentKey();
    var items = loadWeek(key);
    fn(items);
    saveWeek(key, items);
    renderTodos();
  }

  function addTodo(text) {
    text = text.trim();
    if (!text) return;
    mutateTodos(function (items) {
      items.push({ text: text, done: false });
    });
  }

  function toggle(idx) {
    mutateTodos(function (items) {
      if (items[idx]) items[idx].done = !items[idx].done;
    });
  }

  function removeTodo(idx) {
    mutateTodos(function (items) {
      items.splice(idx, 1);
    });
  }

  function addNote(text) {
    text = text.trim();
    if (!text) return;
    var items = loadNotes();
    items.push({ text: text });
    saveNotes(items);
    renderNotes();
  }

  function removeNote(idx) {
    var items = loadNotes();
    items.splice(idx, 1);
    saveNotes(items);
    renderNotes();
  }

  function shiftWeek(delta) {
    weekOffset += delta;
    renderTodos();
  }

  // ---------- Events ----------
  document.getElementById("addForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = document.getElementById("addInput");
    addTodo(input.value);
    input.value = "";
    input.focus();
  });

  document.getElementById("notesAddForm").addEventListener("submit", function (e) {
    e.preventDefault();
    addNote(notesInput.value);
    notesInput.value = "";
    notesInput.focus();
  });

  // Ctrl/Cmd+Enter to save from textarea (Enter alone inserts newline)
  notesInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      addNote(notesInput.value);
      notesInput.value = "";
    }
  });

  document.getElementById("prev").addEventListener("click", function () { shiftWeek(-1); });
  document.getElementById("next").addEventListener("click", function () { shiftWeek(1); });
  document.getElementById("thisWeek").addEventListener("click", function () {
    weekOffset = 0;
    renderTodos();
  });

  tabTodos.addEventListener("click", function () { showView("todos"); });
  tabNotes.addEventListener("click", function () { showView("notes"); });

  window.addEventListener("hashchange", function () {
    var h = location.hash.slice(1);
    if (h === "todos" || h === "notes") showView(h);
  });

  // Swipe left/right to change weeks (only on todos view)
  var touchStartX = 0;
  var touchStartY = 0;
  var touchActive = false;
  var todosContent = document.getElementById("todosContent");

  todosContent.addEventListener("touchstart", function (e) {
    if (view !== "todos") return;
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchActive = true;
  }, { passive: true });

  todosContent.addEventListener("touchend", function (e) {
    if (view !== "todos") return;
    if (!touchActive) return;
    touchActive = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchStartX;
    var dy = t.clientY - touchStartY;
    // Require a clearly horizontal swipe and ignore vertical scrolling.
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) shiftWeek(1);   // swipe left -> next week
      else shiftWeek(-1);         // swipe right -> previous week
    }
  }, { passive: true });

  // Keyboard arrows for desktop testing (only on todos)
  document.addEventListener("keydown", function (e) {
    if (view !== "todos") return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.key === "ArrowLeft") shiftWeek(-1);
    if (e.key === "ArrowRight") shiftWeek(1);
  });

  // ---------- Service worker ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").catch(function () {});
    });
  }

  // Initial render with correct view
  showView(view);
})();
