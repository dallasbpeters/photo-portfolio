import { useDrafts, useProfile } from "./drafts/store";
import { type Route, useRoute } from "./route";
import { Desk } from "./screens/Desk";
import { Published } from "./screens/Published";
import { Voice } from "./screens/Voice";
import { Wire } from "./screens/Wire";
import { useBrief } from "./stories/source";

/** The frame every screen sits in: the side nav, the top bar, the screen. */

const NAV: { label: string; route: Route; screens: Route["screen"][] }[] = [
  { label: "The Wire", route: { screen: "wire" }, screens: ["wire"] },
  {
    label: "The Desk",
    route: { screen: "desk", storyId: null },
    screens: ["desk", "draft"],
  },
  {
    label: "Published",
    route: { screen: "published" },
    screens: ["published"],
  },
  { label: "My Voice", route: { screen: "voice" }, screens: ["voice"] },
];

const hrefFor = (route: Route) =>
  route.screen === "desk" ? "#/desk" : `#/${route.screen}`;

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const today = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  weekday: "short",
  year: "numeric",
}).format(new Date());

export function App() {
  const route = useRoute();
  const brief = useBrief();
  const drafts = useDrafts();
  const profile = useProfile();
  const open = drafts.filter((d) => d.status !== "posted").length;
  return (
    <div className="app">
      <nav aria-label="Main" className="nav">
        <a className="nav__brand" href="#/wire">
          Unruly
          <br />
          <span>Authors</span>
        </a>
        <ul className="nav__list">
          {NAV.map((item) => (
            <li key={item.label}>
              <a
                aria-current={
                  item.screens.includes(route.screen) ? "page" : undefined
                }
                className="nav__link"
                href={hrefFor(item.route)}
              >
                {item.label}
                {item.label === "The Desk" && open > 0 ? (
                  <span className="nav__count">{open}</span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
        <p className="nav__foot">An Unruly Chain product</p>
      </nav>
      <div className="main">
        <header className="bar">
          <span>
            {today} · {profile.topics[0] ?? "Your topics"} ·{" "}
            {brief.loading ? "…" : brief.stories.length} stories
          </span>
          <a className="bar__who" href="#/voice">
            <span>{profile.name}</span>
            <span aria-hidden className="avatar">
              {initials(profile.name)}
            </span>
          </a>
        </header>
        {route.screen === "wire" ? <Wire brief={brief} /> : null}
        {route.screen === "desk" || route.screen === "draft" ? (
          <Desk brief={brief} route={route} />
        ) : null}
        {route.screen === "published" ? <Published /> : null}
        {route.screen === "voice" ? <Voice /> : null}
      </div>
    </div>
  );
}
