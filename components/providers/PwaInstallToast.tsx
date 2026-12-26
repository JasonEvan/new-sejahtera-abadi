"use client";

import { useEffect } from "react";
import { toast } from "sonner";

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const toastId = "pwa-install";
const dismissalKey = "pwa-install-dismissed";

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(dismissalKey) === "1";
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    sessionStorage.setItem(dismissalKey, "1");
  } catch {
    // The toast is still limited to once per page if storage is blocked.
  }
}

export default function PwaInstallToast() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    let shown = false;
    let installed = false;

    function onAvailable(rawEvent: Event) {
      if (standalone.matches || installed) return;

      rawEvent.preventDefault();
      if (shown || wasDismissed()) return;
      shown = true;

      const event = rawEvent as InstallPromptEvent;
      toast("Pasang Sejahtera Abadi", {
        id: toastId,
        description: "Buka langsung dari layar utama.",
        position: "bottom-center",
        duration: Infinity,
        action: {
          label: "Pasang",
          onClick: async () => {
            try {
              const { outcome } = await event.prompt();
              if (outcome === "dismissed") rememberDismissal();
            } catch {
              toast.error("Dialog pemasangan tidak bisa dibuka.");
            }
          },
        },
        cancel: { label: "Nanti", onClick: rememberDismissal },
      });
    }

    function onInstalled() {
      installed = true;
      if (shown) toast.dismiss(toastId);
    }

    window.addEventListener("beforeinstallprompt", onAvailable);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onAvailable);
      window.removeEventListener("appinstalled", onInstalled);
      if (shown) toast.dismiss(toastId);
    };
  }, []);

  return null;
}
