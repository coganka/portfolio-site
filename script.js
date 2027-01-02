const $ = (selector) => document.querySelector(selector);
const menu = $(".menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  $("#nav").classList.toggle("open", open);
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#nav").classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
$(".filters").hidden = false;
const filters = document.querySelectorAll("[data-filter]");
filters.forEach(
  (button) =>
    (button.onclick = () => {
      filters.forEach((item) =>
        item.setAttribute("aria-pressed", String(item === button)),
      );
      const value = button.dataset.filter;
      document.querySelectorAll("[data-platform]").forEach((card) => {
        card.hidden = value !== "all" && card.dataset.platform !== value;
      });
    }),
);
