import { useEffect, useRef } from "react";

const GLYPHS =
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜ0123456789XO";

// Falling-glyph background. It draws on a canvas at a low frame rate, pauses
// when the tab is hidden, and doesn't run at all for reduced-motion users.
const MatrixRain: React.FC<{ density?: number }> = ({ density = 1 }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const size = 16;
    let columns: number[] = [];
    let frame = 0;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.ceil(window.innerWidth / size);
      columns = Array.from({ length: count }, () =>
        Math.random() < 0.5 * density ? Math.random() * -60 : -9999
      );
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (++frame % 3 !== 0 || document.hidden) return; // ~20fps is plenty
      ctx.fillStyle = "rgba(2, 6, 4, 0.12)";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = `${size - 2}px "JetBrains Mono", monospace`;
      for (let i = 0; i < columns.length; i++) {
        const y = columns[i];
        if (y < -1000) {
          if (Math.random() < 0.002 * density) columns[i] = 0;
          continue;
        }
        const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        ctx.fillStyle = Math.random() < 0.04 ? "#ffb000" : "#00ff9c";
        ctx.globalAlpha = 0.9;
        ctx.fillText(ch, i * size, y * size);
        ctx.globalAlpha = 1;
        columns[i] =
          y * size > window.innerHeight && Math.random() > 0.97 ? -9999 : y + 1;
      }
    };

    resize();
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [density]);

  return <canvas ref={ref} className="rain" aria-hidden="true" />;
};

export default MatrixRain;
