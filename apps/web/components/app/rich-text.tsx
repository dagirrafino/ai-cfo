/** Shows text with **figures** in bold. Nothing else is interpreted. */
export function RichText({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <p key={i} className={i ? 'mt-2.5' : undefined}>
      {line.split('**').map((part, j) =>
        j % 2 ? (
          <strong key={j} className="font-semibold">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </p>
  ));
}
