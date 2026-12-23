import { useServer } from "../lib/server";

/** A small rally that plays while the server wakes up, so saved results are never mistaken for live ones. */
export default function ServerNote() {
  const { status, saved } = useServer();
  const text = {
    waking: saved
      ? ["These are saved results.", "The live server is waking up, about 30 seconds."]
      : ["Waking up the live server.", "It takes about 30 seconds."],
    live: ["Game on.", "You're seeing live results."],
    down: saved
      ? ["These are saved results.", "The live server isn't answering right now."]
      : ["The live server isn't answering.", "Try again in a few minutes."],
  }[status];

  return (
    <div className={`server server--${status}`} role="status">
      {text && (
        <>
          <span className="rally" aria-hidden="true">
            <i className="rally__bat" />
            <i className="rally__net" />
            <i className="rally__bat" />
            <i className="rally__x"><i className="rally__ball" /></i>
          </span>
          <span><strong>{text[0]}</strong> {text[1]}</span>
        </>
      )}
    </div>
  );
}
