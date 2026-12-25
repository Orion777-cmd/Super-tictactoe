import { useCallback, useState } from "react";

export interface Toast {
  id: number;
  text: string;
}

let nextId = 1;

export function useToasts(duration = 3500) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback(
    (text: string) => {
      const id = nextId++;
      setItems((list) => [...list.slice(-2), { id, text }]);
      setTimeout(
        () => setItems((list) => list.filter((t) => t.id !== id)),
        duration
      );
    },
    [duration]
  );
  return { items, push };
}
