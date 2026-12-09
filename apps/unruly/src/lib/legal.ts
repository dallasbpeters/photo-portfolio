/**
 * The Terms of Service and the Privacy Policy, as words. Written from what
 * the app actually does, so a change in what it stores or who it shares
 * with is a change here too. Plain data, read by the /terms and /privacy
 * pages.
 */

export const PROVIDER = "Unruly Chain";
export const CONTACT = "privacy@unruly-authors.com";
export const GOVERNING_LAW = "North Carolina, USA";
/** When these words last changed. */
export const EFFECTIVE = "8 December 2026";

export interface LegalSection {
  heading: string;
  /** One paragraph per string. */
  paragraphs: string[];
  /** Points, shown as a list after the paragraphs. */
  points?: string[];
}

export const PRIVACY: LegalSection[] = [
  {
    heading: "Who we are",
    paragraphs: [
      `Unruly Authors (unruly-authors.com) is provided by ${PROVIDER} ("we", "us"). This policy says what we collect when you use it, why, who else handles it, and what you can ask us to do with it.`,
    ],
  },
  {
    heading: "What we collect",
    paragraphs: ["What you give us, and what we need to run the app:"],
    points: [
      "Your account: your name, your email address and a password. The password is stored only as a one-way hash; we can't read it.",
      "If you sign in with Discord or Google: your name, email address, picture and account id there, which they share when you allow it. We don't get your password or anything else from those accounts.",
      "My Voice: your role, your topics, past posts you paste in so drafts sound like you, words you never want in a post, and news feeds you add.",
      "Your drafts: the posts you write, edit, send for review and mark as posted, and which story each came from.",
      "Your team: the team you belong to and whether you own it. When an owner invites someone, we keep that person's name and email address, and the sign-up code, until the invite is used or runs out (14 days).",
      "Billing: for a team's owner, the plan, the number of seats and the subscription's status. Card details go to Stripe and never reach us.",
      "Integrations: the Slack, Microsoft Teams or webhook addresses you or your team's owner connect, and which updates each receives. Slack and Teams addresses are stored encrypted.",
      "The Claude connector: when you connect your own Claude, we keep a record of that connection and its sign-in tokens (stored only as hashes), and when each was last used.",
      "Usage: the pages you visit and what you do in the app (for example, that a draft was made or a post marked as posted), and technical details of errors, so we can see what works and fix what doesn't.",
    ],
  },
  {
    heading: "How we use it",
    paragraphs: [
      "To run Unruly Authors for you: to sign you in, show your team's stories and your own feeds, write and check drafts, send the emails you'd expect (a welcome, an invite, a password link, a post sent for review or back to you), bill your team, and tell the tools you connect what happens.",
      "We don't sell your information, and we don't use it for advertising. We don't post anything to LinkedIn or anywhere else for you: you press Post yourself.",
    ],
  },
  {
    heading: "Who else handles it",
    paragraphs: [
      "A few services run parts of Unruly Authors for us, and handle your information only to do that:",
    ],
    points: [
      "Vercel, which hosts the app.",
      "Neon, which hosts its database.",
      "Stripe, which takes payment for a team's plan.",
      "Resend, which sends the app's emails.",
      "PostHog, which records how the app is used and the errors it hits.",
    ],
  },
  {
    heading: "What you choose to share",
    paragraphs: [
      "Some of what you do sends information where you ask it to go:",
    ],
    points: [
      "A Slack channel, Microsoft Teams channel or webhook you or your team's owner connect receives the updates chosen for it: a post's text, its story and who wrote it, or that someone joined.",
      "Your own Claude, once you connect it, can read your Wire, My Voice and your drafts, and save drafts to your Desk. What Claude does with them is governed by your agreement with Anthropic.",
      "Finding feeds sends the words you search for to Substack and Feedly, and reads the feeds you add from their own sites.",
      "Your team's owner sees your name, your email address and how many posts you have. Anyone reviewing your team's posts sees the posts you send for review.",
    ],
  },
  {
    heading: "Stories",
    paragraphs: [
      "The stories on your Wire come from sources your team's owner sets up, and from feeds you add. They belong to their publishers. A team's stories are seen only by that team.",
    ],
  },
  {
    heading: "Cookies",
    paragraphs: [
      "We use a cookie to keep you signed in, and our analytics service keeps an identifier in your browser so it can tell visits apart. Clearing them signs you out.",
    ],
  },
  {
    heading: "How long we keep it",
    paragraphs: [
      "Your account, profile and drafts stay until you delete them or ask us to delete your account. A team's stories sent to its webhook are kept to the newest 1,000. Invites last 14 days. A Claude connection's tokens last an hour (sign-in) and 30 days (to stay connected), unless you disconnect it first. We keep billing records for as long as the law requires.",
    ],
  },
  {
    heading: "Your rights",
    paragraphs: [
      `You can see and change most of what we hold in the app itself. You can also ask us for a copy of your information, to correct it, or to delete it, by writing to ${CONTACT}. Depending on where you live, you may have more rights over your information; ask, and we'll help.`,
    ],
  },
  {
    heading: "Security",
    paragraphs: [
      "Everything goes over an encrypted connection. Passwords and sign-in tokens are stored only as hashes, and connection secrets are stored encrypted. No system is perfectly secure; if something goes wrong that affects you, we'll tell you.",
    ],
  },
  {
    heading: "Children",
    paragraphs: [
      "Unruly Authors is for people at work. It isn't meant for anyone under 16, and we don't knowingly collect their information.",
    ],
  },
  {
    heading: "Changes",
    paragraphs: [
      "If we change this policy, we'll update the date at the top. If the change matters to how we use your information, we'll tell you before it applies.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: [`Questions about this policy: ${CONTACT}.`],
  },
];

export const TERMS: LegalSection[] = [
  {
    heading: "The agreement",
    paragraphs: [
      `These terms are an agreement between you and ${PROVIDER} ("we", "us") for your use of Unruly Authors (unruly-authors.com). By making an account or using the app, you agree to them. If you use it for a company, you agree to them for that company too.`,
    ],
  },
  {
    heading: "Your account",
    paragraphs: [
      "Give us your real name and an email address you use. Keep your password to yourself; you're responsible for what's done with your account. Tell us at once if you think someone else is using it.",
    ],
  },
  {
    heading: "Teams",
    paragraphs: [
      "Unruly Authors is used in teams. The person who starts a team and pays for it is its owner. The owner invites people, can take them off the team, sets where the team's stories come from, and sets the team's integrations. An owner is responsible for who they invite and for the team's plan.",
      "Joining a team with a sign-up code puts you on that team. Its owner can see your name, your email address and how many posts you have.",
    ],
  },
  {
    heading: "Plans and payment",
    paragraphs: [
      "A team's plan is paid by card through Stripe, per seat: one seat for each member who isn't blocked. When people join or leave, the seats follow, and Stripe charges or credits the difference for the time left in the period. The price, the billing period and any free trial are shown on the Pricing page and at checkout.",
      "Plans renew until cancelled. The owner can cancel, change the card or see invoices from the Team page; a cancelled plan runs to the end of the period it was paid for. Fees already paid aren't refunded, except where the law says otherwise. If a payment fails, the team may lose access until it's paid.",
    ],
  },
  {
    heading: "Your posts",
    paragraphs: [
      "What you write is yours. You give us the permission we need to store it, show it to you and your team, and send it where you ask (a reviewer, a connected channel, your Claude) — and nothing more.",
      "Unruly Authors helps you write; it doesn't post for you. You decide what to post, where and under your name, and you're responsible for it. The checks, trust stamps and bias notes are a guide, not a guarantee that a story or a post is accurate.",
    ],
  },
  {
    heading: "Stories and other people's content",
    paragraphs: [
      "Stories on the Wire belong to their publishers. Use them as you would any article you read: quote fairly, name the source, and don't copy them wholesale.",
      "Music in a brand kit is licensed for that brand's use only. Don't download it or use it anywhere else.",
    ],
  },
  {
    heading: "Connected services",
    paragraphs: [
      "You can connect other services: Slack, Microsoft Teams, webhooks, your own Claude, LinkedIn and Substack through their own sites. Each is governed by its own terms, and we aren't responsible for them. When you connect one, you're asking us to send it what it's set up to receive.",
    ],
  },
  {
    heading: "What you mustn't do",
    paragraphs: ["Don't use Unruly Authors to:"],
    points: [
      "break the law, or post anything defamatory, misleading or that infringes someone else's rights;",
      "get into accounts, teams or data that aren't yours, or test or work around our security;",
      "overload the app, scrape it, or resell access to it;",
      "send spam through it, or pass off someone else's words or identity as your own.",
    ],
  },
  {
    heading: "Ending it",
    paragraphs: [
      "You can stop using Unruly Authors at any time, and ask us to delete your account. We can suspend or close an account or a team that breaks these terms, or that would put the app or others at risk; where we can, we'll tell you first and give you a chance to put it right.",
    ],
  },
  {
    heading: "The service as it is",
    paragraphs: [
      'We work to keep Unruly Authors running and correct, but we provide it "as is", without promises that it will always be available, free of errors, or right for your purpose.',
      "As far as the law allows, we aren't liable for indirect or consequential losses, lost profits or lost data, and our total liability to you for any claim is limited to what your team paid us in the 12 months before it.",
    ],
  },
  {
    heading: "Changes",
    paragraphs: [
      "We may change these terms. We'll update the date at the top, and tell you before a change that matters takes effect. Using Unruly Authors after that means you accept the new terms.",
    ],
  },
  {
    heading: "Law",
    paragraphs: [
      `These terms are governed by the laws of ${GOVERNING_LAW}. Any dispute is for the state and federal courts in North Carolina, unless the law where you live says otherwise.`,
    ],
  },
  {
    heading: "Contact",
    paragraphs: [`Questions about these terms: ${CONTACT}.`],
  },
];
