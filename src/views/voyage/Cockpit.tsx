/** Inside the ship: the big window onto space. Robot Bobby sits in the corner; the console sits on top. */
export function Cockpit() {
  return (
    <div className="cockpit">
      <div className="cockpit-window">
        <div className="vy-stars drifting" />
        <div className="cockpit-earth" />
        <div className="cockpit-frame" />
      </div>
      <div className="cockpit-dash">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="cockpit-light" style={{ animationDelay: `${(i * 0.37) % 2}s` }} />
        ))}
      </div>
    </div>
  );
}
