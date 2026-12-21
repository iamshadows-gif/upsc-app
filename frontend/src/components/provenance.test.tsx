import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeMock, renderApp, REPO_EN } from "../test/utils";

describe("Authentic PYQ vs AI-generated practice", () => {
  it("labels verified PYQs and never presents them as AI output", async () => {
    renderApp({ client: makeMock(["pyq_preview"]), route: `/article/${REPO_EN}/pyqs` });
    const cards = await screen.findAllByRole("article");
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(within(card).getByText(/✓ Verified/)).toBeInTheDocument();
      expect(within(card).queryByText("AI-generated")).not.toBeInTheDocument();
    }
    expect(
      screen.getByRole("region", { name: "Authentic PYQs and AI practice, always labelled" }),
    ).toBeInTheDocument();
  });

  it("labels generated practice as AI and never as a verified PYQ", async () => {
    renderApp({ route: `/article/${REPO_EN}/practice` });
    await screen.findByText("Question 1 of 5");
    const question = document.querySelector(".question") as HTMLElement;
    expect(within(question).getByText("AI-generated")).toBeInTheDocument();
    expect(within(question).queryByText(/✓ Verified/)).not.toBeInTheDocument();
    expect(screen.getByText("Generated practice. Not a past exam question.")).toBeInTheDocument();
  });

  it("separates the two on the question-bank detail screen", async () => {
    renderApp({ route: "/pyqs" });
    await screen.findByRole("heading", { name: "Previous Year Questions" });
    const legend = screen.getByRole("region", { name: "Authentic PYQs and AI practice, always labelled" });
    expect(within(legend).getByText("✓ Verified")).toBeInTheDocument();
    expect(within(legend).getByText("AI-generated")).toBeInTheDocument();
  });
});
