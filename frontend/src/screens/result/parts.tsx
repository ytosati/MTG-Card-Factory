// Small parts shared by the Result screen's sections: the tracked rubric and the message of a refused change.
import type { ReactNode } from "react";

import { StarGlyph } from "../../components/Marks";
import { Notice } from "../../components/Notice";
import type { ChangeProblem } from "./changes";
import { resultCopy as copy } from "./copy";
import styles from "./ResultView.module.css";

/** A small tracked heading led by its star, for the parts around the card. */
export function Rubric({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className={styles.rubric}>
      <StarGlyph size={8} className={styles.rubricStar} />
      {children}
    </h2>
  );
}

/** A change that was refused or failed, beside the action that asked for it, with the setting to fix when named. */
export function ProblemNotice({ problem }: { problem: ChangeProblem }) {
  return (
    <div className={styles.problem}>
      <Notice tone={problem.tone} title={problem.title ?? undefined}>
        <p>{problem.message}</p>
        {problem.setting !== null && (
          <p>
            {copy.settingLabel} <code>{problem.setting}</code>
            {copy.checkOnStatusBefore} <a href="#/status">{copy.statusLink}</a>
            {copy.checkOnStatusAfter}
          </p>
        )}
      </Notice>
    </div>
  );
}
