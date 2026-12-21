import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp, setPrefersDark } from "../test/utils";
import { STORAGE_KEYS } from "./storage";

const root = () => document.documentElement;

describe("Themes", () => {
  it("follows the OS preference by default", () => {
    setPrefersDark(true);
    renderApp();
    expect(root().dataset.theme).toBe("dark");
    expect(root().style.colorScheme).toBe("dark");
  });

  it("honours an explicit saved theme over the OS preference", () => {
    window.localStorage.setItem(STORAGE_KEYS.theme, "light");
    setPrefersDark(true);
    renderApp();
    expect(root().dataset.theme).toBe("light");
  });

  it("switches between light, dark and system and persists the choice", async () => {
    const user = userEvent.setup();
    renderApp();
    expect(root().dataset.theme).toBe("light");

    await user.click(screen.getByRole("button", { name: "Dark theme" }));
    expect(root().dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe("dark");
    expect(screen.getByRole("button", { name: "Dark theme" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Light theme" }));
    expect(root().dataset.theme).toBe("light");
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe("light");

    await user.click(screen.getByRole("button", { name: "Match system theme" }));
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe("system");
    expect(screen.getByRole("button", { name: "Match system theme" })).toHaveAttribute("aria-pressed", "true");

    // Following the system means the OS flip is picked up live.
    setPrefersDark(true);
    await waitFor(() => expect(root().dataset.theme).toBe("dark"));
    setPrefersDark(false);
    await waitFor(() => expect(root().dataset.theme).toBe("light"));
  });

  it("keeps the theme switch available on phones and desktops", () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 360 });
    renderApp();
    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /theme/i })).toHaveLength(3);
  });
});
