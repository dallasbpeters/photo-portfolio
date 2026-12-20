import { type ReactNode, useState } from "react";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { SocialCalendar } from "./calendar/SocialCalendar";

/**
 * The Social posts page's two views of the same posts: the list to work
 * on them, and the calendar of when each goes out. The tab is kept in the
 * address (#calendar), so a reload or a shared link opens the same one.
 */

type Tab = "posts" | "calendar";

const tabFromHash = (): Tab =>
  window.location.hash === "#calendar" ? "calendar" : "posts";

export function SocialPostsTabs({
  kitId,
  list,
  onChange,
  posts,
}: {
  kitId: string;
  /** The Posts tab: the page's list, as it was. */
  list: ReactNode;
  onChange: (post: GuidePost, next: GuidePost) => Promise<void>;
  posts: GuidePost[];
}) {
  const [tab, setTab] = useState<Tab>(tabFromHash);

  const show = (next: Tab) => {
    setTab(next);
    const { pathname, search } = window.location;
    window.history.replaceState(
      null,
      "",
      `${pathname}${search}${next === "calendar" ? "#calendar" : ""}`
    );
  };

  /** From the calendar: the post's row, brought into view. */
  const open = (key: string) => {
    show("posts");
    window.setTimeout(() => {
      const row = document.querySelector(
        `[data-post-key="${CSS.escape(key)}"]`
      );
      row?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  return (
    <Tabs
      onValueChange={(next) => show(next === "calendar" ? "calendar" : "posts")}
      value={tab}
    >
      <TabsList>
        <TabsTrigger value="posts">Posts</TabsTrigger>
        <TabsTrigger value="calendar">Calendar</TabsTrigger>
      </TabsList>
      <TabsContent value="posts">
        <div className="social-page__panel">{list}</div>
      </TabsContent>
      <TabsContent value="calendar">
        {tab === "calendar" ? (
          <SocialCalendar
            kitId={kitId}
            onChange={onChange}
            onOpen={open}
            posts={posts}
          />
        ) : null}
      </TabsContent>
    </Tabs>
  );
}
