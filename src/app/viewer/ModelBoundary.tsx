"use client";

import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  onError: (message: string) => void;
};

/** Catches a model that fails to parse, so the page can fall back to the default. */
export class ModelBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // Deliberately no logging of the error text: it can contain the file name.
    this.props.onError(
      error instanceof Error && /draco|meshopt|decoder/i.test(error.message)
        ? "That model uses compression this viewer could not decode."
        : "That file could not be read as a 3D model.",
    );
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
