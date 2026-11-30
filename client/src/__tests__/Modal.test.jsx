import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";

describe("Modal visibility", () => {
  it("does not render a closed modal or lock page scrolling", () => {
    document.body.style.overflow = "";
    render(
      <Modal isOpen={false} title="Apply for Leave" onClose={() => {}}>
        <form>Leave form</form>
      </Modal>
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("opens and closes with the isOpen prop", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen={false} title="Apply for Leave" onClose={onClose}>
        <form>Leave form</form>
      </Modal>
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <Modal isOpen title="Apply for Leave" onClose={onClose}>
        <form>Leave form</form>
      </Modal>
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();

    rerender(
      <Modal isOpen={false} title="Apply for Leave" onClose={onClose}>
        <form>Leave form</form>
      </Modal>
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps a closed confirmation dialog hidden", () => {
    render(
      <ConfirmDialog
        isOpen={false}
        title="Cancel Leave"
        message="Cancel this request?"
        onConfirm={() => {}}
        onClose={() => {}}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
