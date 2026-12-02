import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";

interface Props
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: string;
  onCommit: (value: string) => void;
  delay?: number;
}

/** Local text state; commits to the parent after `delay` ms of silence. */
export function DebouncedInput({ value, onCommit, delay = 400, ...rest }: Props) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [committed, setCommitted] = useState(value);
  const timer = useRef<number | undefined>(undefined);

  // External change (Clear all, navbar search): adopt it. Our own commits are skipped.
  if (value !== seen) {
    setSeen(value);
    if (value !== committed) {
      setText(value);
      setCommitted(value);
    }
  }

  useEffect(() => window.clearTimeout(timer.current), [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleChange = (next: string) => {
    setText(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setCommitted(next);
      onCommit(next);
    }, delay);
  };

  return <input {...rest} value={text} onChange={(e) => handleChange(e.target.value)} />;
}
