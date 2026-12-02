(function initMSBSecureTileActions(){
  const actions = {
    tasks: () => window.showTab?.("tasks"),
    agenda: () => window.showTab?.("agenda"),
    study: () => window.showTab?.("study"),
    voice: () => window.showTab?.("voice"),
    "calendar-focus": () => document.getElementById("calendarDatePicker")?.focus()
  };
  const activate = element => {
    const action = element?.getAttribute("data-msb-action");
    if (action && actions[action]) actions[action]();
  };
  document.addEventListener("click", event => {
    const element = event.target.closest?.("[data-msb-action]");
    if (element) activate(element);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const element = event.target.closest?.('[data-msb-action][role="button"]');
    if (!element) return;
    event.preventDefault();
    activate(element);
  });
})();
