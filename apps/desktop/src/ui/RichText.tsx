import { Fragment } from 'react';

const EMPHASIS = /\*\*(.+?)\*\*/g;

/** Bolds the `**marked**` parts of a message, so translators keep a sentence in one piece. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(EMPHASIS);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <b key={index} className="font-semibold text-fg">
            {part}
          </b>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
