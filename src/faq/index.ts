// The one FAQ: the apps' "Talk to Minty" FAQ panel (../contact/FaqPanel.tsx) and minty-www's
// /resources/faq both read this list, so the two never differ (user, 2026-12-08). Every answer was
// checked against the code on 2026-12-08 (minty-petty-cash-web/-api, minty-payment-request-web/-api,
// minty-accounts-api, minty-subscription-api, minty_shared.policy). Change an answer when the
// product changes, not before: a promise here is a promise to a customer.
//
// The Chinese (zh-hk) is ./zh-hk.ts, keyed by the same ids (user, 2026-12-09); `faqIn(language)`
// gives either language's list. Plain data: minty-www keeps deep-linking `/resources/faq?faqId=<id>`, so never change
// an existing `id`. Copy rules (src/faq/__tests__/faq.test.ts): money as "HKD 1,234.50", never a
// dollar sign; no "daily closing"; button names exactly as the apps write them.

export type ListItem = string | { strong: string; text: string };

/** The roles table's columns, in order. */
export const ROLES = ["CASHIER", "SHOP MANAGER", "ACCOUNTANT", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

/** One row of the roles table. */
export type PermissionRow = { name: string; roles: Record<Role, boolean> };

/** The blocks an answer is made of. */
export type FaqBlock =
  | { type: "p"; text: string }
  | { type: "p-strong"; text: string }
  | { type: "ul"; items: ListItem[] }
  | { type: "ol"; items: string[] }
  | { type: "permissions-table"; permissions: PermissionRow[] };

/** In-app grouping (the chat's FAQ panel). */
export type FaqGroup = "petty-cash" | "payment-request" | "xero" | "account";

export const FAQ_GROUPS: { id: FaqGroup; title: string }[] = [
  { id: "petty-cash", title: "Petty Cash" },
  { id: "payment-request", title: "Payment Request" },
  { id: "xero", title: "Xero" },
  { id: "account", title: "Your account & subscription" },
];

export interface FaqItem {
  id: string;
  /** The website's tabs. */
  category: "beginner" | "intermediate" | "accountant";
  group: FaqGroup;
  question: string;
  wide?: boolean;
  body: FaqBlock[];
}

const everyone: Record<Role, boolean> = {
  CASHIER: true,
  "SHOP MANAGER": true,
  ACCOUNTANT: true,
  ADMIN: true,
};
const managersUp: Record<Role, boolean> = {
  CASHIER: false,
  "SHOP MANAGER": true,
  ACCOUNTANT: true,
  ADMIN: true,
};
const accountantsUp: Record<Role, boolean> = {
  CASHIER: false,
  "SHOP MANAGER": false,
  ACCOUNTANT: true,
  ADMIN: true,
};

export const FAQ: FaqItem[] = [
  // ---- Petty Cash -------------------------------------------------------------------------------
  {
    id: "not-finished",
    category: "beginner",
    group: "petty-cash",
    question: "I didn't finish today's closing. Is that okay?",
    body: [
      {
        type: "p",
        text: "Yes. Save & Exit keeps the day as a draft, and Continue Report on the dashboard opens it at the step you left. Each step is saved when you press Save & Next or Save & Exit, so save before you close the page. Finish that day before you start the next one.",
      },
    ],
  },
  {
    id: "closing-time",
    category: "beginner",
    group: "petty-cash",
    question: "Do I have to close at the same time every day?",
    body: [
      {
        type: "p",
        text: "No. Close whenever your day ends. Minty picks the date for you: each day's report is for the day after your last submitted one.",
      },
    ],
  },
  {
    id: "skip-day",
    category: "beginner",
    group: "petty-cash",
    question: "What happens if I skip a day?",
    body: [
      {
        type: "p",
        text: "Minty keeps your days in order, so a missed day waits for you. The next report you start is for that day, with its opening cash carried over from the day before. Catch up one day at a time and you're back on track.",
      },
    ],
  },
  {
    id: "exact-numbers",
    category: "beginner",
    group: "petty-cash",
    question: "Do the numbers need to be exact?",
    body: [
      {
        type: "p",
        text: "Every cent counts, but small differences happen. If your count is short or over, add a short reason and carry on. The difference is kept with the day, and it goes to Xero as its own entry.",
      },
    ],
  },
  {
    id: "dont-match",
    category: "beginner",
    group: "petty-cash",
    question: "What if the numbers don't match?",
    body: [
      {
        type: "p",
        text: "Minty shows the cash it expects next to the cash you counted. Check the sales, the expenses and the deposit you entered. If it still doesn't match, add the reason and submit. You can reopen your latest day later with Edit Report.",
      },
    ],
  },
  {
    id: "change-numbers",
    category: "beginner",
    group: "petty-cash",
    question: "Can Minty change my numbers without me knowing?",
    body: [
      {
        type: "p",
        text: "No. Minty only adds up what you enter: it carries yesterday's closing cash forward as today's opening balance and works out the totals. It never changes a figure you typed, and every publish to Xero is listed in the report's History with who did it.",
      },
    ],
  },
  {
    id: "no-receipt",
    category: "beginner",
    group: "petty-cash",
    question: "What if I don't have a receipt?",
    body: [
      {
        type: "p",
        text: "Every expense needs one: a photo or a PDF (JPEG, PNG, HEIC or PDF, up to 10 MB). If the paper receipt is lost, attach whatever shows the spend, such as the supplier's invoice or a signed note of what was bought, for how much and when.",
      },
    ],
  },
  {
    id: "same-day-upload",
    category: "beginner",
    group: "petty-cash",
    question: "Do receipts have to be uploaded on the same day?",
    body: [
      {
        type: "p",
        text: "Each expense gets its receipt when you add it, and an expense can't be saved without one. To swap a receipt later: while the day is a draft, change the expense on the Expenses step; for your latest submitted day, use Edit Report; for an older day, open its report and use Edit Details.",
      },
    ],
  },
  {
    id: "something-off",
    category: "beginner",
    group: "petty-cash",
    question: "Will I get in trouble if something is off?",
    body: [
      {
        type: "p",
        text: "No. A difference isn't a mistake, it's a record. Minty asks for the reason so you and your accountant can see what happened.",
      },
    ],
  },
  {
    id: "one-closing-a-day",
    category: "intermediate",
    group: "petty-cash",
    question: "Can I do more than one closing a day?",
    body: [
      {
        type: "p",
        text: "No. One report covers a shop's whole day. If several people handle the drawer, they all work on that day's report: anyone on the team can continue the draft. If two people save the same step, Minty tells the second one who saved it first.",
      },
    ],
  },
  {
    id: "fix-a-day",
    category: "intermediate",
    group: "petty-cash",
    question: "I made a mistake in a closing. Can I fix it?",
    body: [
      { type: "p", text: "Yes." },
      {
        type: "ul",
        items: [
          {
            strong: "Your latest day",
            text: "can be reopened with Edit Report, changed and submitted again.",
          },
          {
            strong: "An older submitted day",
            text: "can have its details corrected with Edit Details, on its report or on its Opening, Expenses and Cash Count pages: the reason for a difference, where added cash came from, and an expense's description, supplier, account or receipt. Amounts don't change there.",
          },
          {
            strong: "Who can",
            text: "a cashier fixes only the days they started; a shop manager, accountant or admin can fix anyone's.",
          },
        ],
      },
      {
        type: "p",
        text: "If the day is already in Xero, publish it again so Xero matches.",
      },
    ],
  },
  {
    id: "report-statuses",
    category: "intermediate",
    group: "petty-cash",
    question: "What do the statuses on my reports mean?",
    body: [
      {
        type: "ul",
        items: [
          { strong: "Draft:", text: "started, not submitted yet." },
          { strong: "Submitted:", text: "the day is done in Minty and not in Xero yet." },
          { strong: "Published:", text: "the day is in Xero." },
          {
            strong: "Updated:",
            text: "the day changed after it was published. Publish it again so Xero matches.",
          },
          {
            strong: "Publish failed:",
            text: "Xero didn't take it. The report's History lists what to fix.",
          },
        ],
      },
    ],
  },
  {
    id: "share-with-accountant",
    category: "intermediate",
    group: "petty-cash",
    question: "Can I show a closing to someone outside Minty?",
    body: [
      {
        type: "p",
        text: "Yes. Use Share on a submitted day's report to get a read-only link that needs no sign-in. It works for 30 days, and sharing the same day again renews it.",
      },
    ],
  },
  {
    id: "user-permissions",
    category: "accountant",
    group: "petty-cash",
    question: "Why do different users see different things in Minty?",
    wide: true,
    body: [
      {
        type: "p",
        text: "Minty gives each person a role, so each sees and does only what their job needs.",
      },
      {
        // minty_shared.policy's PERMISSION_RULES and minty-petty-cash-api core/policy.py (2026-12-08).
        type: "permissions-table",
        permissions: [
          { name: "Prepare and submit a closing", roles: everyone },
          { name: "See every closing in the shop", roles: everyone },
          { name: "Edit or delete a closing you started", roles: everyone },
          { name: "Edit or delete anyone's closing", roles: managersUp },
          { name: "Delete a closing that's in Xero", roles: accountantsUp },
          { name: "Invite people to the company", roles: managersUp },
          { name: "Sales method and expense code settings", roles: accountantsUp },
          { name: "Publish to Xero", roles: accountantsUp },
          { name: "Connect and disconnect Xero", roles: accountantsUp },
        ],
      },
    ],
  },

  // ---- Payment Request --------------------------------------------------------------------------
  {
    id: "payment-request-what",
    category: "beginner",
    group: "payment-request",
    question: "What is a payment request?",
    body: [
      {
        type: "p",
        text: "A supplier bill your company needs to pay: who, how much, what for, the invoice date and the due date, with the invoice attached. Save it as a draft or send it, and it shows as Payment Requested until payments are recorded, then Partially Paid or Paid. An accountant or admin can return it to be fixed.",
      },
    ],
  },
  {
    id: "payment-request-files",
    category: "beginner",
    group: "payment-request",
    question: "What files can I attach to a payment request?",
    body: [
      {
        type: "p",
        text: "PDF, JPEG, PNG, HEIC or HTML, up to 10 MB each. Spreadsheets aren't accepted. A request needs its invoice attached before it can be published to Xero.",
      },
    ],
  },
  {
    id: "payment-request-partial",
    category: "intermediate",
    group: "payment-request",
    question: "They only paid part of the bill. How do I record that?",
    body: [
      {
        type: "p",
        text: "Use Record Payment and enter the amount that was paid, with the bank slip if you have one. The request shows as Partially Paid until the rest is recorded, and Minty won't let payments go over what's owed. An accountant or admin records payments.",
      },
    ],
  },
  {
    id: "payment-request-wrong",
    category: "intermediate",
    group: "payment-request",
    question: "I raised the wrong payment request. How do I cancel it?",
    body: [
      {
        type: "p",
        text: "A draft can be deleted. Once a request has been sent, use Void from its menu: it stays on the list as Voided and can't be changed. A paid or partly paid request needs an accountant or admin.",
      },
    ],
  },
  {
    id: "payment-request-xero",
    category: "accountant",
    group: "payment-request",
    question: "How do payment requests get to Xero?",
    body: [
      {
        type: "p",
        text: "An accountant or admin publishes a request, and it lands in Xero as a bill with its attachments. Publishing again updates the same bill. Payments are recorded in Minty only; their bank slips are attached to the bill in Xero.",
      },
    ],
  },

  // ---- Xero -------------------------------------------------------------------------------------
  {
    id: "xero-optional",
    category: "beginner",
    group: "xero",
    question: "Do I need Xero to use Minty?",
    body: [
      {
        type: "p",
        text: "No. When you set up your company, choose Use Minty independently and keep your accounts in Minty. You can connect Xero later, and Minty helps you match your accounts to it.",
      },
    ],
  },
  {
    id: "xero-connect",
    category: "intermediate",
    group: "xero",
    question: "How do I connect Minty to Xero?",
    body: [
      {
        type: "ol",
        items: [
          "Open your company's Settings and go to Integration.",
          "Press Connect to Xero.",
          "Sign in to Xero and allow access for the organization you want.",
        ],
      },
      {
        type: "p",
        text: "Only an accountant or admin can connect. Sign in to Xero with your own login, the same email address as your Minty account. One Xero organization can be connected to only one company.",
      },
    ],
  },
  {
    id: "xero-disconnect",
    category: "intermediate",
    group: "xero",
    question: "What happens if I disconnect Xero?",
    body: [
      {
        type: "p",
        text: "In Settings, under Integration, an accountant or admin can press Disconnect from Xero. Minty keeps your accounts and contacts, and you keep working in Minty, but nothing is published to Xero until you reconnect.",
      },
    ],
  },
  {
    id: "xero-currency",
    category: "accountant",
    group: "xero",
    question: "Does my company's currency have to match Xero's?",
    body: [
      {
        type: "p",
        text: "Yes. When you connect, Minty checks your Xero organization's base currency. If it isn't your company's currency, Minty doesn't connect and tells you what to change: set your company's currency in Settings, under General, or connect an organization that uses yours. While you're connected, the company's currency is locked.",
      },
    ],
  },
  {
    id: "publish-to-xero",
    category: "accountant",
    group: "xero",
    question: "How do I publish a day to Xero?",
    body: [
      {
        type: "p",
        text: "Once a day is submitted, an accountant or admin presses Publish to Xero, on the day's Submitted page or in Report History. It shows as Published when Xero has it. If it shows Publish failed, the report's History lists what to fix; fix it and publish again.",
      },
    ],
  },
  {
    id: "export-ledger",
    category: "accountant",
    group: "xero",
    question: "Can I export to Xero or another accounting system?",
    wide: true,
    body: [
      { type: "p-strong", text: "Minty publishes each submitted day straight to Xero:" },
      {
        type: "ul",
        items: [
          "the cash added to the drawer;",
          "the day's sales, as one sales invoice;",
          "every expense, with its receipt attached;",
          "the deposit;",
          "any difference in the count.",
        ],
      },
      {
        type: "p",
        text: "For anything else, use CSV in Report History to download your submitted days, up to a year at a time: the Cash Movement Report (date, account code, amount, description and reference) or the Petty Cash Report (each day's figures with its sales and expenses). There is no QuickBooks connection.",
      },
    ],
  },
  {
    id: "edit-published",
    category: "accountant",
    group: "xero",
    question: "What if I change a day that's already in Xero?",
    wide: true,
    body: [
      {
        type: "p",
        text: "Change it with Edit Report (your latest day) or Edit Details (an older day). Your changes reach Xero only when you publish the day again; until then it shows as Updated. Publishing again updates the same entries in Xero instead of adding new ones.",
      },
      {
        type: "p",
        text: "Deleting a day that's in Xero takes its entries out of Xero too, and only an accountant or admin can do it. If Xero won't let an entry go, Minty keeps the day and lists what to sort out in Xero first. For a day Minty has no record of sending, its entries stay in Xero for you to remove there.",
      },
    ],
  },

  // ---- Your account & subscription --------------------------------------------------------------
  {
    id: "more-than-one-shop",
    category: "beginner",
    group: "account",
    question: "I have more than one shop. How do I keep them apart?",
    body: [
      {
        type: "p",
        text: "Set up each shop as its own company in Minty. Each company has its own days, team, settings and Xero connection, and you switch between them from your list of companies.",
      },
    ],
  },
  {
    id: "invite-team",
    category: "intermediate",
    group: "account",
    question: "How do I invite my staff?",
    body: [
      {
        type: "p",
        text: "In your company's Settings, go to Users and press Invite. Enter their name and email address, choose their role and send the invitation. A shop manager, accountant or admin can invite people.",
      },
    ],
  },
  {
    id: "free-trial",
    category: "beginner",
    group: "account",
    question: "How does the free trial work?",
    body: [
      {
        type: "p",
        text: "Each module starts with a 30-day free trial, and no card is needed. When a trial ends without a subscription, that module switches off; an admin can subscribe in Settings, under Module & Subscription.",
      },
    ],
  },
  {
    id: "monitoring-shop",
    category: "beginner",
    group: "account",
    question: "Is Minty monitoring or controlling my shop?",
    body: [
      {
        type: "p",
        text: "No. Minty doesn't connect to your till, card terminal or bank. It only holds what your team enters, and only the people you invite to your company can see it.",
      },
    ],
  },
  {
    id: "customer-support",
    category: "beginner",
    group: "account",
    question: "When should I contact support?",
    body: [
      {
        type: "p",
        text: "Whenever the numbers don't add up, a screen doesn't do what you expect, or you're not sure how to set something up. In Minty, tap the cat at the bottom right of the page and choose Talk to Minty, or email us at hello@dailyminty.com. We reply within one business day.",
      },
    ],
  },
];

export { FAQ_ZH_HK, type FaqText } from "./zh-hk";
import { FAQ_ZH_HK } from "./zh-hk";

/** The languages the FAQ is written in. */
export type FaqLanguage = "en" | "zh-hk";

/**
 * The FAQ in one language: the same items, order, tabs, groups and roles-table ticks, with that
 * language's question and answer. A missing translation is an error, never English in its place
 * (`faq.test.ts` holds every id to both languages).
 */
export function faqIn(language: FaqLanguage): FaqItem[] {
  if (language === "en") return FAQ;
  return FAQ.map((item) => {
    const text = FAQ_ZH_HK[item.id];
    if (!text) throw new Error(`@minty/shared/faq: no ${language} text for "${item.id}"`);
    return { ...item, question: text.question, body: text.body };
  });
}
