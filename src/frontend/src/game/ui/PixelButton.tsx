import type { ButtonHTMLAttributes } from "react";

type Variant = "ember" | "ghost";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  variant?: Variant;
  preserveFocus?: boolean;
}

const noop = () => undefined;
function blurButton(event: { currentTarget: HTMLButtonElement }) {
  event.currentTarget.blur();
}

type Click = NonNullable<Props["onClick"]>;
const blurAfterClick = new WeakMap<Click, Click>();

function withBlur(onClick: Click): Click {
  let wrapped = blurAfterClick.get(onClick);
  if (!wrapped) {
    wrapped = (event) => {
      onClick(event);
      blurButton(event);
    };
    blurAfterClick.set(onClick, wrapped);
  }
  return wrapped;
}

/** Pixel-styled button. Drops focus after a click so Space/E keep driving the game, not the button. */
export function PixelButton({
  variant = "ember",
  className = "",
  onClick,
  preserveFocus = false,
  ...rest
}: Props) {
  const skin = variant === "ember" ? "pixel-btn" : "pixel-btn-ghost";
  return (
    <button
      type="button"
      className={`${skin} pointer-events-auto select-none px-4 py-2 text-sm disabled:cursor-not-allowed ${className}`}
      onClick={
        preserveFocus
          ? (onClick ?? noop)
          : onClick
            ? withBlur(onClick)
            : blurButton
      }
      {...rest}
    />
  );
}
