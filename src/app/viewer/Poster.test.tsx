import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Poster } from "./Poster";

it("is an image with an accessible description", () => {
  render(<Poster />);
  expect(screen.getByRole("img", { name: /woven reed vase/i })).toBeInTheDocument();
});
