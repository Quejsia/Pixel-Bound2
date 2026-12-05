export default function GameOverScreen({ score, wave, isNewHighScore, onRestart, onMenu }) {
  return (
    <div className="overlay gameover-overlay">
      <h1 className="title">GAME OVER</h1>
      {isNewHighScore && <p className="new-best">★ NEW HIGH SCORE ★</p>}
      <div className="gameover-stats">
        <div><span className="hud-stat-label">WAVE REACHED</span><strong>{wave}</strong></div>
        <div><span className="hud-stat-label">SCORE</span><strong>{score}</strong></div>
      </div>
      <div className="pause-actions">
        <button className="btn-primary" onClick={onRestart}>PLAY AGAIN</button>
        {onMenu && <button className="btn-secondary" onClick={onMenu}>MAIN MENU</button>}
      </div>
    </div>
  )
}
