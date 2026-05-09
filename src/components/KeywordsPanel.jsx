// src/components/KeywordsPanel.jsx
import styles from './KeywordsPanel.module.css'

export function KeywordsPanel({ keywords }) {
  if (!keywords.length) {
    return (
      <div className={styles.empty}>
        <p>Faça uma busca primeiro para ver as palavras-chave em alta.</p>
      </div>
    )
  }

  const max = keywords[0]?.count || 1

  return (
    <div className={styles.root}>
      <div className={styles.cloud}>
        {keywords.map(({ word, count }) => {
          const size = 0.8 + (count / max) * 1.4
          return (
            <span
              key={word}
              className={styles.keyword}
              style={{ fontSize: `${size}rem`, opacity: 0.5 + (count / max) * 0.5 }}
            >
              {word}
              <small className={styles.count}>{count}</small>
            </span>
          )
        })}
      </div>

      <div className={styles.table}>
        <h3 className={styles.tableTitle}>Top 20 palavras-chave</h3>
        <div className={styles.rows}>
          {keywords.slice(0, 20).map(({ word, count }, i) => (
            <div key={word} className={styles.row}>
              <span className={styles.rank}>#{i + 1}</span>
              <span className={styles.word}>{word}</span>
              <div className={styles.bar}>
                <div
                  className={styles.barFill}
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
              <span className={styles.count2}>{count}x</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
