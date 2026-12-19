import { useEffect, useMemo, useRef, useState } from "react";
import { gameRuntime, portraitOutfitIdx, type HudSnapshot } from "../engine/gameRuntime.js";
import { getLegacy } from "../legacy/globals.js";
import { SpriteIcon } from "./SpriteIcon.js";

function PortraitView({
  spec,
  expression,
  talking,
}: {
  spec: unknown;
  expression: string;
  talking: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const legacy = getLegacy();
    const render = legacy.renderCharacterPortrait;
    if (!render) return;

    const expr = expression || "neutral";
    render(canvas, spec, expr, { talking, now: performance.now() });

    if (!talking && expr === "neutral") return;

    let rafId = 0;
    let lastFrame = performance.now();
    const frameInterval = 1000 / 24;

    const tick = (now: number) => {
      if (now - lastFrame >= frameInterval) {
        lastFrame = now;
        render(canvas, spec, expr, { talking, now });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [spec, expression, talking]);

  return <canvas ref={ref} width={256} height={256} className="portrait-canvas" />;
}

export function DialogueOverlay({ snap }: { snap: HudSnapshot }) {
  const d = snap.dialogue;
  const legacy = getLegacy();
  const currentLine = d ? d.lines[d.index] : null;
  const fullText = currentLine?.text || "";
  const npcChar = d?.npcId ? legacy.CHARACTERS.find((c) => c.id === d.npcId) || null : null;
  const activeSpeaker = currentLine?.speaker || d?.speaker;
  const npcVoicePitch = npcChar?.voicePitch ?? 0.98;
  const [shown, setShown] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState(0);

  useEffect(() => {
    setShown(0);
    if (!fullText) return;
    let count = 0;
    const id = window.setInterval(() => {
      count = Math.min(fullText.length, count + 2);
      setShown(count);
      if (count % 4 === 0 && fullText[count - 1]?.trim()) {
        gameRuntime.playTalkBlip(activeSpeaker === "player" ? 1.15 : npcVoicePitch);
      }
      if (count >= fullText.length) window.clearInterval(id);
    }, 26);
    return () => window.clearInterval(id);
  }, [fullText, d?.index, d?.npcId, d?.speaker, activeSpeaker, npcVoicePitch]);

  useEffect(() => {
    setSelectedChoice(0);
  }, [d?.index, d?.npcId, d?.choices?.length]);

  const isTyping = shown < fullText.length;
  const atLastLine = Boolean(d && d.index + 1 >= d.lines.length);
  const hasChoices = Boolean(d && !isTyping && atLastLine && d.choices && d.choices.length > 0);

  useEffect(() => {
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const k = e.key.toLowerCase();

      if (k === "escape") {
        e.preventDefault();
        gameRuntime.closeDialogue();
        return;
      }

      if (k === " " || k === "e" || k === "enter") {
        e.preventDefault();
        if (e.repeat) return;
        if (isTyping) {
          setShown(fullText.length);
        } else if (hasChoices && d.choices) {
          gameRuntime.chooseDialogue(selectedChoice);
        } else {
          gameRuntime.advanceDialogue();
        }
        return;
      }

      if (hasChoices && d.choices && d.choices.length > 0) {
        const len = d.choices.length;
        if (k === "arrowdown" || k === "s" || k === "arrowright" || k === "d") {
          e.preventDefault();
          setSelectedChoice((prev) => (prev + 1) % len);
          return;
        }
        if (k === "arrowup" || k === "w" || k === "arrowleft" || k === "a") {
          e.preventDefault();
          setSelectedChoice((prev) => (prev - 1 + len) % len);
          return;
        }
        const num = Number(k);
        if (Number.isInteger(num) && num >= 1 && num <= Math.min(9, len)) {
          e.preventDefault();
          gameRuntime.chooseDialogue(num - 1);
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d, isTyping, hasChoices, selectedChoice, fullText.length]);

  const portraitIdx = portraitOutfitIdx(snap.outfitIdx);
  const playerSpec = useMemo(
    () => ({
      ...(legacy.farmerPortraitSpec ? legacy.farmerPortraitSpec(snap.gender, portraitIdx) : {}),
      portraitKey: `farmer_${snap.gender}_${portraitIdx}`,
      outfit: portraitIdx,
    }),
    [legacy, snap.gender, portraitIdx]
  );

  if (!d || !currentLine) return null;

  const isPlayerSpeaking = activeSpeaker === "player";
  const isNpcSpeaking = activeSpeaker === "npc" && Boolean(npcChar);
  const npcExpr = currentLine.expression || "neutral";
  const playerExpr = currentLine.playerExpression || (isPlayerSpeaking ? "happy" : "neutral");
  const relBadge = d.relationship === "married" ? " 💍" : d.relationship === "dating" ? " ✦" : "";
  const filledHearts = Math.max(0, Math.min(d.maxHearts, d.hearts));

  const handleAdvanceClick = () => {
    if (isTyping) {
      setShown(fullText.length);
      return;
    }
    if (!hasChoices) gameRuntime.advanceDialogue();
  };

  const pointerClass = isPlayerSpeaking
    ? "pointer-left"
    : isNpcSpeaking
    ? "pointer-right"
    : "";

  return (
    <div
      className="dialogue-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAdvanceClick();
      }}
    >
      <div className="dialogue-stage">
        {(isPlayerSpeaking || isNpcSpeaking) && (
          <div className="dialogue-portraits-row">
            {isPlayerSpeaking && (
              <div className="portrait-card player-slot active">
                <PortraitView spec={playerSpec} expression={playerExpr} talking={isTyping} />
                <div className="portrait-nameplate">{snap.playerName}</div>
              </div>
            )}

            {isNpcSpeaking && npcChar && (
              <div className="portrait-card npc-slot active">
                <PortraitView spec={npcChar} expression={npcExpr} talking={isTyping} />
                <div className="portrait-nameplate npc">
                  <span className="name-main">{d.npcName}</span>
                  {d.npcRole && <span className="name-role">{d.npcRole}</span>}
                  {d.maxHearts > 0 && (
                    <span className="name-hearts" title={`${d.hearts}/${d.maxHearts} Hearts`}>
                      {"♥".repeat(filledHearts)}
                      <span className="hearts-dim">{"♡".repeat(Math.max(0, d.maxHearts - filledHearts))}</span>
                      {relBadge}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className={`dialogue-box ${pointerClass}`} onClick={handleAdvanceClick}>
          {!npcChar && <div className="dialogue-narrator-title">{d.npcName}</div>}

          <p className="dialogue-text">{fullText.slice(0, shown)}</p>

          {hasChoices && d.choices ? (
            <div className="dialogue-choices-wrap" onClick={(e) => e.stopPropagation()}>
              <div className="dialogue-choices">
                {d.choices.map((ch, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`choice-btn ${selectedChoice === i ? "selected" : ""} ${ch.kind ? `kind-${ch.kind}` : ""}`}
                    onMouseEnter={() => setSelectedChoice(i)}
                    onClick={() => gameRuntime.chooseDialogue(i)}
                  >
                    <span className="choice-key">{i + 1}</span>
                    {ch.itemId && <SpriteIcon itemId={ch.itemId} size={20} ready={snap.ready} />}
                    <span className="choice-label">{ch.label}</span>
                    {ch.sublabel && <span className="choice-sub">{ch.sublabel}</span>}
                  </button>
                ))}
              </div>
              <div className="dialogue-footer" style={{ marginTop: 8 }}>
                <span className="dialogue-hint">[↑↓ / 1–{Math.min(9, d.choices.length)}] Choose · [Space / E] Confirm · [Esc] Close</span>
              </div>
            </div>
          ) : (
            <div className="dialogue-footer">
              <div className="dialogue-progress">
                {d.lines.length > 1 && (
                  <span className="dialogue-dots" aria-label={`Line ${d.index + 1} of ${d.lines.length}`}>
                    {d.lines.map((_, i) => (
                      <span key={i} className={`dialogue-dot ${i === d.index ? "active" : i < d.index ? "done" : ""}`} />
                    ))}
                  </span>
                )}
                <span className="dialogue-hint">
                  {isTyping ? "[Space / E / Click] Reveal text" : "[Space / E / Click] Continue"}
                  {!isTyping && <span className="dialogue-caret"> ▾</span>}
                </span>
              </div>
              <button
                type="button"
                className="hud-btn"
                style={{ padding: "4px 10px", fontSize: 11.5 }}
                onClick={(e) => {
                  e.stopPropagation();
                  gameRuntime.closeDialogue();
                }}
              >
                Close [Esc]
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
