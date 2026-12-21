import { useEffect, useState } from "react";
import type { Entry } from "../../shared/schema";
import type { ChatTurn } from "../book/journey/askGuide";
import { AGENT_URL } from "../book/journey/askGuide";
import { GuideChat } from "../book/journey/GuideChat";
import { RobotBobby, RobotHead } from "./art";
import type { Upgrades } from "./voyage";

/** The robot host, as far as the agent is concerned. */
const ROBOT = { id: "robot", name: "Robot" };

/**
 * Robot Bobby in the bottom-right corner. He says a line now and then; clicking him (or his
 * speech bubble) opens a small chat window above him, so the scene stays in view.
 */
export function CornerGuide({
  handle,
  first,
  email,
  entry,
  line,
  upgrades,
  turns,
  setTurns,
}: {
  handle: string;
  first: string;
  email?: string;
  entry: Entry;
  line: string;
  upgrades: Upgrades;
  turns: ChatTurn[];
  setTurns: (fn: (t: ChatTurn[]) => ChatTurn[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const canChat = Boolean(AGENT_URL);

  // A new line always shows, even if the last one was dismissed.
  useEffect(() => setQuiet(false), [line]);

  const toggle = () => {
    if (!canChat) return setQuiet((q) => !q);
    setOpen((o) => !o);
  };

  return (
    <div className={`corner-guide ${open ? "chatting" : ""}`}>
      {open && (
        <div className="corner-chat">
          <GuideChat
            handle={handle}
            guide={ROBOT}
            entry={entry}
            first={first}
            email={email}
            turns={turns}
            setTurns={setTurns}
            onClose={() => setOpen(false)}
            avatar={<RobotHead size={34} />}
            greeting={line}
          />
        </div>
      )}
      {!open && !quiet && line && (
        <button type="button" className="vy-bubble corner-bubble" key={line} onClick={toggle}>
          {line}
          {canChat && <span className="corner-bubble-reply">Reply ›</span>}
        </button>
      )}
      <button
        type="button"
        className="corner-robot"
        onClick={toggle}
        aria-expanded={canChat ? open : undefined}
        aria-label={canChat ? (open ? `Close the chat with Robot ${first}` : `Chat with Robot ${first}`) : `Robot ${first}`}
      >
        <RobotBobby pose="wave" upgrades={upgrades} size={120} />
        {upgrades.level > 0 && <span className="corner-level">Lv {upgrades.level}</span>}
      </button>
    </div>
  );
}
