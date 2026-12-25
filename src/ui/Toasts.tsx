import { Toast } from "./useToasts";

const Toasts: React.FC<{ items: Toast[] }> = ({ items }) => (
  <div className="toasts" role="status" aria-live="polite">
    {items.map((t) => (
      <div key={t.id} className="toast">
        {t.text}
      </div>
    ))}
  </div>
);

export default Toasts;
