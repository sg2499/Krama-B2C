"use client";

import { COMING_SKILL_IDS, CURRENT_SKILL_ID, TITLES, UP_NEXT_SKILL_ID, findSkill } from "./sample/course";
import { useHome } from "./store";
import { todayJob } from "./today";

/** Today's one job, for every page that shows it: Today, Learn and a chapter. */
export function useTodayJob() {
  const { today, nextOf, prefs, records, stoppedOn } = useHome();
  const { skill } = findSkill(CURRENT_SKILL_ID)!;
  const job = todayJob({
    today,
    prefs,
    records,
    stoppedOn,
    titles: TITLES,
    current: { id: skill.id, title: skill.title },
    upNext: { id: UP_NEXT_SKILL_ID, title: TITLES[UP_NEXT_SKILL_ID]! },
  });
  return { job, skill, next: nextOf(skill.id), coming: COMING_SKILL_IDS.map((id) => ({ id, title: TITLES[id]! })) };
}
