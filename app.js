(function () {
  "use strict";

  var STORAGE_PREFIX = "weeknotes:";
  var weekOffset = 0; // 0 = current week, negative = past, positive = future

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

  // ---------- Rendering ----------
  var listEl = document.getElementById("list");
  var emptyEl = document.getElementById("empty");
  var weekLabelEl = document.getElementById("weekLabel");
  var weekRangeEl = document.getElementById("weekRange");
  var countEl = document.getElementById("count");

  function currentKey() {
    var base = new Date();
    base.setDate(base.getDate() + weekOffset * 7);
    return weekKey(base);
  }

  function render() {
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
        remove(idx);
      });

      li.appendChild(check);
      li.appendChild(text);
      li.appendChild(del);
      listEl.appendChild(li);
    });

    countEl.textContent = items.length ? doneCount + " / " + items.length + " done" : "";
  }

  function mutate(fn) {
    var key = currentKey();
    var items = loadWeek(key);
    fn(items);
    saveWeek(key, items);
    render();
  }

  function add(text) {
    text = text.trim();
    if (!text) return;
    mutate(function (items) {
      items.push({ text: text, done: false });
    });
  }

  function toggle(idx) {
    mutate(function (items) {
      if (items[idx]) items[idx].done = !items[idx].done;
    });
  }

  function remove(idx) {
    mutate(function (items) {
      items.splice(idx, 1);
    });
  }

  function shiftWeek(delta) {
    weekOffset += delta;
    render();
  }

  // ---------- Events ----------
  document.getElementById("addForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = document.getElementById("addInput");
    add(input.value);
    input.value = "";
    input.focus();
  });

  document.getElementById("prev").addEventListener("click", function () { shiftWeek(-1); });
  document.getElementById("next").addEventListener("click", function () { shiftWeek(1); });
  document.getElementById("thisWeek").addEventListener("click", function () {
    weekOffset = 0;
    render();
  });

  // Swipe left/right to change weeks (horizontal swipe on the content area)
  var touchStartX = 0;
  var touchStartY = 0;
  var touchActive = false;
  var content = document.querySelector(".content");

  content.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchActive = true;
  }, { passive: true });

  content.addEventListener("touchend", function (e) {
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

  // Keyboard arrows for desktop testing
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowLeft") shiftWeek(-1);
    if (e.key === "ArrowRight") shiftWeek(1);
  });

  // ---------- Service worker ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").catch(function () {});
    });
  }

  render();
})();
