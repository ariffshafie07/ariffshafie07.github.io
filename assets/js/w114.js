(function () {
  "use strict";
  var main = document.getElementById("main");
  if (!main || !main.querySelector(".quick-home")) return;

  var views = {
    home: [".hero", ".quick-home", ".featured-home"],
    apps: ["#apps", "#inside", "#download"],
    tools: ["#tools"],
    services: ["#services"],
    faq: ["#faq"],
    contact: ["#contact"],
    studio: ["#studio"],
    "install-app": ["#install-app"]
  };
  var sections = Array.from(main.children).filter(function (node) { return node.tagName === "SECTION"; });

  function render(navigate) {
    var id = location.hash.slice(1);
    var view = id === "inside" || id === "download" ? "apps" : id;
    if (!Object.prototype.hasOwnProperty.call(views, view)) view = "home";
    document.documentElement.dataset.w114View = view;
    sections.forEach(function (section) {
      section.hidden = !views[view].some(function (selector) { return section.matches(selector); });
    });
    if (!navigate && view === "home") return;
    var target = document.getElementById(id);
    if (target && !target.hidden) {
      target.scrollIntoView({ behavior: "instant" });
      if (navigate) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
      if (navigate) main.focus({ preventScroll: true });
    }
  }

  window.addEventListener("hashchange", function () { render(true); });
  document.addEventListener("click", function (event) {
    var link = event.target.closest('a[href="/"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash === "#home" || !location.hash) render(true);
    else location.hash = "home";
  });
  render(false);
}());
