/**
 * The Simple title bar's project name: "HPB - Hawaiʻi Pidgin Bible — Working Draft" while it fits,
 * the full name cut short with an ellipsis as the title bar narrows, and the short name alone once
 * too little of the full name would show to be worth reading.
 */
import { ToolbarCompoundLabel } from 'platform-bible-react';
import { useLayoutEffect, useRef, useState } from 'react';

/** The least room, in pixels, the full name keeps after the short name before it is dropped. */
const MIN_FULL_NAME_WIDTH_PX = 72;

/**
 * How much more room than {@link MIN_FULL_NAME_WIDTH_PX} the full name needs to come back, so a
 * width that hovers at the threshold does not flip the label back and forth.
 */
const RETURN_MARGIN_PX = 8;

const SEPARATOR = ' - ';

export function TitleBarProjectName({
  shortName,
  fullName,
}: {
  shortName: string;
  fullName: string;
}) {
  const boxRef = useRef<HTMLSpanElement>(
    // React's ref API requires `null` as the initial value for DOM refs.
    // eslint-disable-next-line no-null/no-null
    null,
  );
  const shortSizerRef = useRef<HTMLSpanElement>(
    // React's ref API requires `null` as the initial value for DOM refs.
    // eslint-disable-next-line no-null/no-null
    null,
  );
  const separatorSizerRef = useRef<HTMLSpanElement>(
    // React's ref API requires `null` as the initial value for DOM refs.
    // eslint-disable-next-line no-null/no-null
    null,
  );
  const [isShortNameOnly, setIsShortNameOnly] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const shortSizer = shortSizerRef.current;
    const separatorSizer = separatorSizerRef.current;
    if (!box || !shortSizer || !separatorSizer) return undefined;
    const measure = () => {
      const { width } = box.getBoundingClientRect();
      // A hidden title bar (or one not laid out yet) measures 0: keep the form it has.
      if (width <= 0) return;
      const roomForFullName =
        width -
        shortSizer.getBoundingClientRect().width -
        separatorSizer.getBoundingClientRect().width;
      setIsShortNameOnly((wasShortNameOnly) =>
        wasShortNameOnly
          ? roomForFullName < MIN_FULL_NAME_WIDTH_PX + RETURN_MARGIN_PX
          : roomForFullName < MIN_FULL_NAME_WIDTH_PX,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // The names' own widths change when the font loads or the theme's size changes.
    observer.observe(shortSizer);
    return () => observer.disconnect();
  }, [shortName, fullName]);

  return (
    <span ref={boxRef} className="tw:relative tw:flex tw:min-w-0 tw:flex-1 tw:items-center">
      {/* Always the whole label, invisible, so the box asks the title bar for the same width
          whichever form shows: what is measured never depends on what the measurement chose. */}
      <span
        aria-hidden
        className="tw:invisible tw:block tw:min-w-0 tw:overflow-hidden tw:whitespace-pre"
      >
        <span ref={shortSizerRef} className="tw:inline-block">
          {shortName}
        </span>
        <span ref={separatorSizerRef} className="tw:inline-block tw:whitespace-pre">
          {SEPARATOR}
        </span>
        {fullName}
      </span>
      <span
        className={`tw:absolute tw:inset-0 tw:flex tw:min-w-0 tw:items-center ${
          isShortNameOnly ? 'tw:justify-center' : ''
        }`}
      >
        <ToolbarCompoundLabel
          primary={shortName}
          secondary={fullName}
          separator={SEPARATOR}
          showSecondary={!isShortNameOnly}
          fullText={`${shortName}${SEPARATOR}${fullName}`}
        />
      </span>
    </span>
  );
}
