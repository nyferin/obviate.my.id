if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelector(".logo svg")?.pauseAnimations();
}

document.addEventListener("DOMContentLoaded", () => {
  const dialog = document.querySelector("#about-dialog");

  if (!dialog) {
    return;
  }

  const documentElement = document.documentElement;
  const aboutHeader = document.querySelector(".about-header");

  if (aboutHeader) {
    const updateHeaderState = () => {
      aboutHeader.classList.toggle("is-scrolled", window.scrollY > 0);
    };

    window.addEventListener("scroll", updateHeaderState, { passive: true });
    updateHeaderState();
  }

  document.querySelectorAll(".copy-handle").forEach((button) => {
    const status = button.querySelector(".copy-handle-status");
    let timer;

    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copyFrom ? document.querySelector(button.dataset.copyFrom).textContent : button.dataset.copy);
        status.textContent = "Copied";
      } catch {
        status.textContent = "Copy failed";
      }

      clearTimeout(timer);
      timer = setTimeout(() => {
        status.textContent = "";
      }, 1500);
    });
  });

  const cards = [...document.querySelectorAll(".about-card")];
  const pages = [...dialog.querySelectorAll(".about-dialog-page")];
  const closeButton = dialog.querySelector(".about-dialog-close");
  const dialogShell = dialog.querySelector(".about-dialog-shell");
  const dialogHeaderKicker = dialog.querySelector(".about-dialog-header-kicker");
  let lastTrigger;

  const positionTabletDialog = () => {
    if (!dialog.open || !window.matchMedia("(min-width: 701px) and (max-width: 1100px)").matches) {
      dialogShell.style.removeProperty("--about-dialog-lift");
      return;
    }

    dialogShell.style.setProperty("--about-dialog-lift", "0px");

    const rootFontSize = parseFloat(getComputedStyle(documentElement).fontSize);
    const dialogRect = dialog.getBoundingClientRect();
    const shellRect = dialogShell.getBoundingClientRect();
    const availableLift = Math.max(0, (shellRect.top - dialogRect.top) * 2);
    const lift = Math.min(15 * rootFontSize, availableLift);

    dialogShell.style.setProperty("--about-dialog-lift", `-${lift}px`);
  };

  window.addEventListener("resize", positionTabletDialog);


  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const page = pages.find((item) => item.dataset.section === card.dataset.dialog);

      if (!page) {
        return;
      }

      pages.forEach((item) => item.classList.toggle("is-active", item === page));

      lastTrigger = card;
      dialogHeaderKicker.textContent = card.dataset.dialogTitle;
      documentElement.classList.add("about-dialog-open");
      aboutHeader?.classList.add("is-dialog-open");
      dialog.showModal();
      positionTabletDialog();
      closeButton.focus();
    });
  });

  closeButton.addEventListener("click", () => {
    dialog.close();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) {
      return;
    }

    dialog.close();

    // The modal makes the bottom bar inert on phones: pass the tap on to the link under it.
    if (window.matchMedia("(max-width: 700px)").matches) {
      document.elementFromPoint(event.clientX, event.clientY)?.closest(".about-header a")?.click();
    }
  });

  dialog.addEventListener("close", () => {
    documentElement.classList.remove("about-dialog-open");
    aboutHeader?.classList.remove("is-dialog-open");
    dialogShell.style.removeProperty("--about-dialog-lift");
    lastTrigger?.focus();
  });

  const pgpDialog = document.querySelector("#pgp-dialog");
  document.querySelector("[data-open-pgp]")?.addEventListener("click", () => pgpDialog.showModal());
  pgpDialog?.addEventListener("click", (event) => {
    if (event.target === pgpDialog || event.target.closest("[data-close-pgp]")) {
      pgpDialog.close();
    }
  });
});
