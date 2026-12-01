/**
 * T'N'T GYM LJUBLJANA - AUTOMATIC UPDATE DETECTION
 * Checks /version.json on page load, every 5 minutes, and on tab visibilitychange.
 * Reloads automatically on mismatch unless the user has typed into a booking/trial form,
 * in which case it displays a Slovenian refresh banner instead.
 */

(function () {
  "use strict";

  var VERSION_URL = "/version.json";
  var CHECK_INTERVAL_MS = 5 * 60 * 1000;
  var RELOAD_COOLDOWN_MS = 60 * 1000;
  var RELOAD_GUARD_KEY = "tnt_version_reload_guard";
  var WINDOW_NAME_PREFIX = "__tnt_reload_guard__:";
  var BANNER_ID = "versionUpdateBanner";
  var FORM_SELECTOR = "#bookingForm, #generalContactForm";
  var TYPABLE_SELECTOR =
    'input[name="ime_in_priimek"], input[name="telefon"], input[name="email"], textarea[name="sporocilo"]';

  var loadedVersion = getInitialScriptVersion();
  var isChecking = false;
  var userInteractedWithForm = false;

  function getInitialScriptVersion() {
    try {
      var scriptEl =
        document.currentScript ||
        document.querySelector('script[src*="js/version-check.js"]');
      if (!scriptEl) return null;
      var src = scriptEl.getAttribute("src") || "";
      if (!src) return null;
      var url = new URL(src, window.location.href);
      var v = url.searchParams.get("v");
      return v && v.trim() ? v.trim() : null;
    } catch (_) {
      return null;
    }
  }

  function readGuard() {
    try {
      if (window.sessionStorage) {
        var raw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {
      // Fall back to window.name when sessionStorage is blocked
    }

    try {
      if (typeof window.name === "string" && window.name.indexOf(WINDOW_NAME_PREFIX) === 0) {
        return JSON.parse(window.name.slice(WINDOW_NAME_PREFIX.length));
      }
    } catch (_) {
      // Ignore parse errors
    }

    return null;
  }

  function writeGuard(targetVersion) {
    var payload = JSON.stringify({ target: targetVersion, at: Date.now() });
    var saved = false;
    try {
      if (window.sessionStorage) {
        window.sessionStorage.setItem(RELOAD_GUARD_KEY, payload);
        saved = true;
      }
    } catch (_) {
      // Fall back below
    }

    if (!saved) {
      try {
        window.name = WINDOW_NAME_PREFIX + payload;
      } catch (_) {
        // Ignore
      }
    }
  }

  function clearGuard() {
    try {
      if (window.sessionStorage) {
        window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
      }
    } catch (_) {
      // Ignore
    }

    try {
      if (typeof window.name === "string" && window.name.indexOf(WINDOW_NAME_PREFIX) === 0) {
        window.name = "";
      }
    } catch (_) {
      // Ignore
    }
  }

  function canAutoReload(targetVersion) {
    var guard = readGuard();
    if (!guard) return true;
    if (guard.target === targetVersion) return false;
    if (typeof guard.at === "number" && Date.now() - guard.at < RELOAD_COOLDOWN_MS) {
      return false;
    }
    return true;
  }

  function hasAnyLiveTypedValues() {
    try {
      var forms = document.querySelectorAll(FORM_SELECTOR);
      for (var i = 0; i < forms.length; i++) {
        var fields = forms[i].querySelectorAll(TYPABLE_SELECTOR);
        for (var j = 0; j < fields.length; j++) {
          if (fields[j].value && fields[j].value.trim().length > 0) {
            return true;
          }
        }
      }
    } catch (_) {
      // Ignore DOM errors
    }
    return false;
  }

  function hasAnyNonEmptyFormInput(form) {
    try {
      var fields = form.querySelectorAll(
        'input:not(.honeypot):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea'
      );
      for (var i = 0; i < fields.length; i++) {
        if (fields[i].value && fields[i].value.trim().length > 0) {
          return true;
        }
      }
      var checkboxes = form.querySelectorAll('input[type="checkbox"], input[type="radio"]');
      for (var k = 0; k < checkboxes.length; k++) {
        if (checkboxes[k].checked) return true;
      }
    } catch (_) {
      // Ignore
    }
    return false;
  }

  function hasTypedInBookingForm() {
    return userInteractedWithForm || hasAnyLiveTypedValues();
  }

  function initFormTracking() {
    document.addEventListener(
      "input",
      function (e) {
        var target = e.target;
        if (!target || typeof target.closest !== "function") return;
        var form = target.closest(FORM_SELECTOR);
        if (!form) return;
        if (target.classList && target.classList.contains("honeypot")) return;
        if (target.name === "_gotcha" || target.type === "hidden") return;

        userInteractedWithForm = hasAnyNonEmptyFormInput(form);
      },
      true
    );

    document.addEventListener(
      "change",
      function (e) {
        var target = e.target;
        if (!target || typeof target.closest !== "function") return;
        var form = target.closest(FORM_SELECTOR);
        if (!form) return;
        if (target.classList && target.classList.contains("honeypot")) return;
        if (target.name === "_gotcha" || target.type === "hidden") return;

        if (target.tagName === "SELECT" || target.type === "checkbox" || target.type === "radio") {
          userInteractedWithForm = true;
        }
      },
      true
    );

    document.addEventListener(
      "reset",
      function (e) {
        var target = e.target;
        if (!target || typeof target.matches !== "function") return;
        if (target.matches(FORM_SELECTOR)) {
          userInteractedWithForm = false;
        }
      },
      true
    );
  }

  function reloadPage() {
    try {
      window.location.reload();
    } catch (_) {
      // Fail silently
    }
  }

  function showUpdateBanner() {
    try {
      if (!document.body || document.getElementById(BANNER_ID)) return;

      var banner = document.createElement("div");
      banner.id = BANNER_ID;
      banner.className = "version-update-banner";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-live", "polite");

      var textSpan = document.createElement("span");
      textSpan.className = "version-update-text";
      textSpan.textContent = "Na voljo je nova različica – osveži";

      var refreshBtn = document.createElement("button");
      refreshBtn.type = "button";
      refreshBtn.className = "btn btn-primary btn-sm version-update-btn";
      refreshBtn.textContent = "Osveži";
      refreshBtn.addEventListener("click", reloadPage);

      banner.appendChild(textSpan);
      banner.appendChild(refreshBtn);
      document.body.appendChild(banner);
    } catch (_) {
      // Fail silently
    }
  }

  async function checkForUpdate() {
    if (isChecking || typeof fetch !== "function") return;
    isChecking = true;

    try {
      var response = await fetch(VERSION_URL, { cache: "no-store" });
      if (!response || !response.ok) return;

      var data = await response.json();
      var remoteVersion =
        data && typeof data.version === "string" ? data.version.trim() : "";
      if (!remoteVersion) return;

      if (!loadedVersion) {
        loadedVersion = remoteVersion;
        clearGuard();
        return;
      }

      if (remoteVersion === loadedVersion) {
        clearGuard();
        return;
      }

      if (hasTypedInBookingForm()) {
        showUpdateBanner();
        return;
      }

      if (!canAutoReload(remoteVersion)) {
        showUpdateBanner();
        return;
      }

      writeGuard(remoteVersion);
      reloadPage();
    } catch (_) {
      // Fail silently on network or JSON errors
    } finally {
      isChecking = false;
    }
  }

  function start() {
    initFormTracking();
    checkForUpdate();
    window.setInterval(checkForUpdate, CHECK_INTERVAL_MS);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        checkForUpdate();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
