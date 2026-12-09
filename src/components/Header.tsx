export function Header() {
  return (
    <header className="app-header">
      <div className="header-logo">
        <h1>FRAMR</h1>
        <span className="logo-badge">Studio</span>
      </div>
      <div className="header-left">
        <span className="logo-icon">
          <i className="fa-solid fa-crop-simple" aria-hidden="true"></i>
        </span>
        <span className="header-subtitle">Fine Art Borders &amp; Matte Exporter</span>
      </div>
      <div className="header-controls">
        <a
          href="https://github.com/azideu/framr"
          target="_blank"
          rel="noopener noreferrer"
          className="icon-btn"
          title="View Framr on GitHub"
          aria-label="GitHub Repository"
        >
          <i className="fa-brands fa-github" aria-hidden="true"></i>
        </a>
      </div>
    </header>
  );
}
