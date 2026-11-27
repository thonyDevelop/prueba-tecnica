import styles from './BrandMark.module.css';

/** Barras de un código de barras estilizado: [x, ancho]. */
const BARS: ReadonlyArray<readonly [number, number]> = [
  [3, 2],
  [7, 1],
  [10, 3],
  [15, 1],
  [18, 2],
  [22, 1],
  [25, 3],
];

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  /** Muestra el nombre junto al símbolo. */
  withName?: boolean;
}

export function BrandMark({ tone = 'dark', withName = true }: BrandMarkProps) {
  return (
    <span className={`${styles.brand} ${styles[tone]}`}>
      <svg
        className={styles.symbol}
        viewBox="0 0 32 32"
        width="32"
        height="32"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" className={styles.tile} />
        {BARS.map(([x, w], i) => (
          <rect
            key={x}
            x={x + 0.5}
            y={8}
            width={w}
            height={i === 2 ? 16 : 14}
            rx={0.4}
            className={i === 2 ? styles.accentBar : styles.bar}
          />
        ))}
      </svg>
      {withName ? (
        <span className={styles.name}>
          Catálogo <strong>UPC</strong>
        </span>
      ) : (
        <span className="visually-hidden">Catálogo UPC</span>
      )}
    </span>
  );
}
