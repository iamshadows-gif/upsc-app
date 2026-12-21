import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { EDITION_EN_ID } from "../mocks/fixtures";
import { renderApp, setViewport } from "../test/utils";

const PHONE = 375;
const DESKTOP = 1440;

describe("Responsive layout behaviour", () => {
  it("puts the PYQ filters behind a toggle on a phone", async () => {
    setViewport(PHONE);
    const user = userEvent.setup();
    renderApp({ route: "/pyqs" });
    await screen.findByRole("heading", { name: "Previous Year Questions" });

    const toggle = screen.getByRole("button", { name: "Filter questions" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText("Year")).not.toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Year")).toBeVisible();
    expect(screen.getByLabelText("Exam type")).toBeVisible();
  });

  it("keeps the PYQ filters open on a desktop", async () => {
    setViewport(DESKTOP);
    renderApp({ route: "/pyqs" });
    await screen.findByRole("heading", { name: "Previous Year Questions" });
    expect(screen.queryByRole("button", { name: "Filter questions" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Year")).toBeVisible();
  });

  it("exposes exactly one navigation landmark and one link per destination at both sizes", async () => {
    setViewport(PHONE);
    const phone = renderApp();
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Progress" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /^Revision/ })).toHaveLength(1);
    phone.unmount();

    setViewport(DESKTOP);
    renderApp();
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Progress" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /^Revision/ })).toHaveLength(1);
  });

  it("collapses the edition filters on a phone and re-expands them on a desktop", async () => {
    setViewport(PHONE);
    const user = userEvent.setup();
    renderApp({ route: `/edition/${EDITION_EN_ID}` });
    expect(await screen.findByText("How the repo rate affects borrowing")).toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: "Filters" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText("Search headlines")).not.toBeVisible();

    await user.click(toggle);
    expect(screen.getByLabelText("Search headlines")).toBeVisible();

    setViewport(DESKTOP);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument());
    expect(screen.getByLabelText("Search headlines")).toBeVisible();
  });

  it("keeps the upload and practice controls usable at both sizes", async () => {
    setViewport(PHONE);
    const first = renderApp();
    expect(await screen.findByText(/never read or uploaded/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Process PDF" })).toBeVisible();
    expect(document.querySelector(".dropzone")).toBeInTheDocument();
    first.unmount();

    setViewport(DESKTOP);
    renderApp({ route: `/article/art_en_repo/practice` });
    expect(await screen.findByText("Question 1 of 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit answer" })).toBeVisible();
  });
});
