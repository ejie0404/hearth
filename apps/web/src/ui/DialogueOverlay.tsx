import { useEffect, useRef } from "react";
import { gameRuntime, portraitOutfitIdx, type HudSnapshot } from "../engine/gameRuntime.js";
import { getLegacy } from "../legacy/globals.js";

function PortraitView({
  spec,
  talking,
}: {
  spec: unknown;
  talking: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const legacy = getLegacy();
    if (legacy.renderCharacterPortrait) {
      legacy.renderCharacterPortrait(canvas, spec, "neutral", { talking });
    }
  }, [spec, talking]);

  return <canvas ref={ref} width={256} height={256} className="portrait-canvas" />;
}

export function DialogueOverlay({ snap }: { snap: HudSnapshot }) {
  const d = snap.dialogue;
  if (!d) return null;

  const legacy = getLegacy();
  const text = d.lines[d.index] || "";
  const atLastLine = d.index + 1 >= d.lines.length;
  const hasChoices = atLastLine && Boolean(d.choices && d.choices.length > 0);
  const npcChar = d.npcId ? legacy.CHARACTERS.find((c) => c.id === d.npcId) || null : null;

  const portraitIdx = portraitOutfitIdx(snap.outfitIdx);
  const playerSpec = {
    ...(legacy.farmerPortraitSpec ? legacy.farmerPortraitSpec(snap.gender, portraitIdx) : {}),
    portraitKey: `farmer_${snap.gender}_${portraitIdx}`,
    outfit: portraitIdx,
  };

  const isPlayerSpeaking = d.speaker === "player";
  const isNpcSpeaking = d.speaker === "npc" && Boolean(npcChar);

  return (
    <div
      className="dialogue-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !hasChoices) gameRuntime.advanceDialogue();
      }}
    >
      <div className="dialogue-stage">
        {npcChar && (
          <div className="dialogue-portraits-row">
            {/* Player Portrait — single nameplate ONLY (never "Your Turn" badge) */}
            <div className={`portrait-card ${isPlayerSpeaking ? "active" : "dimmed"}`}>
              <PortraitView spec={playerSpec} talking={isPlayerSpeaking} />
              <div className="portrait-nameplate">{snap.playerName}</div>
            </div>

            {/* NPC Portrait — single nameplate ONLY (never duplicated on the dialogue box) */}
            <div className={`portrait-card ${isNpcSpeaking ? "active" : "dimmed"}`}>
              <PortraitView spec={npcChar} talking={isNpcSpeaking} />
              <div className="portrait-nameplate">
                {d.npcName}
                {d.maxHearts > 0 ? ` · ♥${d.hearts}` : ""}
              </div>
            </div>
          </div>
        )}

        <div
          className="dialogue-box"
          onClick={() => {
            if (!hasChoices) gameRuntime.advanceDialogue();
          }}
        >
          {/* Only show box header when there is NO portrait plate (narrator/signpost) so a speaker name NEVER renders twice */}
          {!npcChar && <div className="dialogue-narrator-title">{d.npcName}</div>}

          <p className="dialogue-text">{text}</p>

          {hasChoices && d.choices ? (
            <div className="dialogue-choices" onClick={(e) => e.stopPropagation()}>
              {d.choices.map((ch, i) => (
                <button key={i} className="choice-btn" onClick={() => gameRuntime.chooseDialogue(i)}>
                  {ch.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="dialogue-footer">
              <span>[Space / E / Click to continue]</span>
              <button
                className="hud-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  gameRuntime.closeDialogue();
                }}
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
