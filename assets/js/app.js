/* Maryam — chapters, navigation, and the song */
(function () {
  "use strict";

  var PAGES = ["index.html", "story.html", "details.html", "small-things.html", "newyear.html", "song.html"];
  var index = parseInt(document.body.dataset.page || "0", 10) || 0;

  /* ---------- navigation ---------- */
  var nav = document.querySelector(".nav");
  if (nav) {
    var prev = index > 0
      ? '<a class="nav__prev" href="' + PAGES[index - 1] + '"><span aria-hidden="true">→</span> السابق</a>'
      : '<a hidden>السابق</a>';
    var next = index < PAGES.length - 1
      ? '<a class="nav__next" href="' + PAGES[index + 1] + '">التالي <span aria-hidden="true">←</span></a>'
      : '<a class="nav__next" href="' + PAGES[0] + '">من الأول </a>';
    var dots = "";
    for (var d = 0; d < PAGES.length; d++) {
      dots += '<a class="dot' + (d === index ? " on" : "") + '" href="' + PAGES[d] +
        '" aria-label="صفحة ' + (d + 1) + '"' + (d === index ? ' aria-current="page"' : "") + "></a>";
    }
    nav.innerHTML = '<span class="nav__side">' + prev + "</span>" +
      '<span class="dots">' + dots + "</span>" +
      '<span class="nav__side">' + next + "</span>";
  }

  var progress = document.querySelector(".progress");
  if (progress) progress.style.width = ((index + 1) / PAGES.length * 100) + "%";

  /* swipe + keys */
  var startX = null, startY = null;
  document.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    var dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0 && index < PAGES.length - 1) location.href = PAGES[index + 1];
    if (dx > 0 && index > 0) location.href = PAGES[index - 1];
  }, { passive: true });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" && index < PAGES.length - 1) location.href = PAGES[index + 1];
    if (e.key === "ArrowRight" && index > 0) location.href = PAGES[index - 1];
  });

  /* ---------- the song page ---------- */
  var audio = document.querySelector("[data-audio]");
  if (!audio) return;

  var player = document.querySelector(".player");
  var playBtn = document.querySelector("[data-play]");
  var bar = document.querySelector(".bar");
  var fill = document.querySelector(".bar__fill");
  var curEl = document.querySelector("[data-cur]");
  var durEl = document.querySelector("[data-dur]");
  var hint = document.querySelector("[data-hint]");
  var empty = document.querySelector("[data-empty]");

  var DIR = "اغنيه/";
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

  function isAudio(name) {
    return /\.(mp3|m4a|aac|ogg|oga|wav|opus|flac|mp4|m4b)$/i.test(name);
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "—";
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    var str = m + ":" + (s < 10 ? "0" : "") + s;
    return str.replace(/[0-9]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩"[+c]; });
  }

  function found(src) {
    audio.src = src;
    audio.load();
    attemptPlay();
  }

  function showEmpty() {
    if (empty) empty.hidden = false;
    if (hint) hint.hidden = true;
    if (player) player.style.opacity = ".45";
  }

  /* 1. the index the workflow writes, 2. GitHub's own listing, 3. likely names
     The listing is treated as authoritative when it answers: an empty folder means
     "no song yet", not "keep guessing", so a quiet page makes no failed requests. */
  function findSong() {
    var manifest = encodeURI(DIR + "index.json") + "?v=" + Date.now();
    return fetch(manifest, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var files = data && data.files ? data.files.filter(isAudio) : [];
        if (files.length) return DIR + files[0];
        return fromGithubApi();
      })
      .catch(fromGithubApi);
  }

  function fromGithubApi() {
    var host = location.hostname;
    if (!/\.github\.io$/i.test(host)) return tryNames();
    var owner = host.split(".")[0];
    var repo = (location.pathname.split("/").filter(Boolean)[0] || "");
    if (!owner || !repo) return tryNames();
    var url = "https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + encodeURIComponent("اغنيه");
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("listing unavailable")); })
      .then(function (list) {
        if (!Array.isArray(list)) return null;
        var names = list.map(function (x) { return x.name; }).filter(isAudio).sort();
        return names.length ? DIR + names[0] : null;
      })
      .catch(tryNames);
  }

  function tryNames() {
    var guesses = ["song.mp3", "اغنيه.mp3", "اغنية.mp3", "music.mp3", "track.mp3", "song.m4a", "اغنيه.m4a"];
    var i = 0;
    function step() {
      if (i >= guesses.length) return Promise.resolve(null);
      var candidate = DIR + guesses[i++];
      return fetch(encodeURI(candidate), { method: "HEAD" })
        .then(function (r) { return r.ok ? candidate : step(); })
        .catch(step);
    }
    return step();
  }

  function attemptPlay() {
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function () {
        if (hint) hint.hidden = false;
        document.addEventListener("click", firstTap, { once: true });
      });
    }
  }

  function firstTap(e) {
    if (e.target.closest("a, .bar")) return;
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
  }

  if (playBtn) {
    playBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
      else audio.pause();
    });
  }

  audio.addEventListener("play", function () {
    if (player) player.classList.add("is-playing");
    if (playBtn) playBtn.innerHTML = ICON_PAUSE;
    if (hint) hint.hidden = true;
  });
  audio.addEventListener("pause", function () {
    if (player) player.classList.remove("is-playing");
    if (playBtn) playBtn.innerHTML = ICON_PLAY;
  });
  audio.addEventListener("loadedmetadata", function () { if (durEl) durEl.textContent = fmt(audio.duration); });
  audio.addEventListener("timeupdate", function () {
    if (!audio.duration) return;
    if (fill) fill.style.width = (audio.currentTime / audio.duration * 100) + "%";
    if (curEl) curEl.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener("error", showEmpty);

  if (bar) {
    bar.addEventListener("click", function (e) {
      if (!audio.duration) return;
      var rect = bar.getBoundingClientRect();
      var ratio = (e.clientX - rect.left) / rect.width;
      audio.currentTime = Math.min(Math.max(ratio, 0), 1) * audio.duration;
    });
  }

  findSong().then(function (src) {
    if (src) found(src);
    else showEmpty();
  });
})();
