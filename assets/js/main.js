import { initApp } from "./app.js";

// Start only after the HTML has been parsed. jQuery and its validation plugin are loaded beforehand.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => initApp());
} else {
  initApp();
}
