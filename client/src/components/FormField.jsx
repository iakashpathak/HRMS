import { cloneElement, isValidElement, useId } from "react";

// Label + control + inline error, wired together for screen readers.
export default function FormField({ label, error, hint, children, as = "input", ...props }) {
  const id = useId();
  const Control = as;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const controlProps = {
    id,
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
    className: `input ${error ? "input-error" : ""}`,
  };
  const control = typeof children === "function"
    ? children(controlProps)
    : isValidElement(children)
      ? cloneElement(children, {
          id: children.props.id || id,
          "aria-invalid": children.props["aria-invalid"] ?? !!error,
          "aria-describedby": children.props["aria-describedby"] || describedBy,
          className: [children.props.className || "input", error && "input-error"].filter(Boolean).join(" "),
        })
      : children || <Control {...controlProps} {...props} />;

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {control}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
