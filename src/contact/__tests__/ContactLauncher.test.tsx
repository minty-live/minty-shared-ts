// The "Talk to Minty" cat: its pop-up, the page's extra actions, and the scripted chat that ends in
// the app's `send` - opened straight on Contact Support (no main-topics page, user 2026-12-08), asking
// name, email, company, topic (rows in the chat) and message, each checked as typed; then a
// review where any answer can be edited before Send. Each app's own wiring - its fetch to Flask,
// its toast - is tested in that app.

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { installFakeHost, type FakeHost } from "../../../test/fakeHost";
import { _setViewerLoaderForTests } from "../../lib/viewer";
import { SidebarProvider } from "../../sidebar/Sidebar";
import type { Look } from "../../sidebar/looks";
import {
  BOOKING_URL,
  CONTACT_ASSETS,
  CONTACT_LOOK,
  ContactLauncher,
  MESSAGE_MAX,
  TOPICS,
  type ContactAction,
  type ContactLauncherProps,
  contactFormData,
  useContactActions,
  useContactTip,
} from "../index";
import { _resetContactActionsForTests } from "../actions";
import { FAQ, FAQ_GROUPS, type FaqGroup } from "../../faq";
import { TUCKED_KEY, _resetTuckedForTests } from "../tucked";

// jsdom has no canvas: the shared pdf.js viewer is stood in for, as each app's tests do
vi.mock("../../filePreview/PdfPreview", () => ({
  PdfJsCanvasPreview: ({ src, title }: { src: string; title: string }) => (
    <div data-testid="pdf-viewer" data-src={src}>
      {title}
    </div>
  ),
}));

/** The old "+" spot on minty-web's entity list, where the cat and its tab sit (owner, 2026-12-08). */
const SPOT = "bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-6 sm:right-8 lg:right-10";

let host: FakeHost;
let send: Mock<ContactLauncherProps["send"]>;
let notify: Mock<ContactLauncherProps["notify"]>;

function show({
  look = "classic",
  actions,
  hidden,
}: { look?: Look; actions?: ContactAction[]; hidden?: boolean } = {}) {
  return render(
    <SidebarProvider look={look}>
      <ContactLauncher send={send} notify={notify} actions={actions} hidden={hidden} />
    </SidebarProvider>,
  );
}

type View = ReturnType<typeof within>;

const cat = () => screen.findByRole("button", { name: "Talk to Minty" });
const chat = () => screen.getByRole("dialog", { name: "Talk to Minty" });

async function openChat() {
  await userEvent.click(await cat());
  await userEvent.click(screen.getByRole("menuitem", { name: "Talk to Minty" }));
  return within(chat());
}

/** "Talk to Minty" opens straight on Contact Support (user, 2026-12-08). */
const openSupport = openChat;

/** Type `value` into the box labelled `label` and send it as the answer. */
async function answer(view: View, label: string, value: string) {
  const box = view.getByLabelText(label);
  await userEvent.clear(box);
  if (value) await userEvent.type(box, value);
  await userEvent.click(view.getByRole("button", { name: /^(Send|Save) answer$/ }));
}

/** Every question answered: the view is at the review. */
async function toReview(message = "My report won't open.") {
  const view = await openSupport();
  await answer(view, "Your name", "Olive Vine");
  await answer(view, "Your email", "olive@test.com");
  await answer(view, "Your entity", "Olive Tree Cafe");
  await userEvent.click(view.getByRole("button", { name: "Technical issue" }));
  await answer(view, "Your message", message);
  return view;
}

const reviewValue = (view: View, label: string) => {
  const list = view.getByLabelText("Your answers");
  const term = within(list).getByText(label, { selector: "dt" });
  return term.nextElementSibling?.textContent;
};

beforeEach(() => {
  host = installFakeHost({ app: "minty-web" });
  host.setToken("t1");
  host.setEntity("e-company-a", "Company A Limited");
  _setViewerLoaderForTests(() =>
    Promise.resolve({ name: "Olive Vine", initials: "OV", email: "olive@test.com" }),
  );
  send = vi.fn<ContactLauncherProps["send"]>();
  notify = vi.fn<ContactLauncherProps["notify"]>();
  _resetContactActionsForTests();
  _resetTuckedForTests();
  localStorage.clear();
  // the cat starts tucked (owner, 2026-11-11); these tests start from one brought out
  localStorage.setItem(TUCKED_KEY, "0");
});

describe("the cat", () => {
  it("is not drawn for someone signed out", async () => {
    host.setToken("");
    show();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
  });

  it("is not drawn on a page that hides it", async () => {
    show({ hidden: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
  });

  it("shows the still cat at once, the animated one once it has loaded, the still one under reduced motion", async () => {
    // jsdom loads no images: a stand-in Image whose load the test fires by hand
    const preload: { src: string; onload: (() => void) | null } = { src: "", onload: null };
    vi.stubGlobal(
      "Image",
      class {
        set onload(handler: (() => void) | null) {
          preload.onload = handler;
        }
        set src(value: string) {
          preload.src = value;
        }
      },
    );
    show();
    const button = await cat();
    const img = button.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/contact/minty-cat.webp");
    expect(preload.src).toBe("/contact/minty-cat-animated.webp");
    act(() => preload.onload?.());
    expect(img.getAttribute("src")).toBe("/contact/minty-cat-animated.webp");
    vi.unstubAllGlobals();

    const still = button.querySelector("source")!;
    expect(still.getAttribute("srcset")).toBe("/contact/minty-cat.webp");
    expect(still.getAttribute("media")).toBe("(prefers-reduced-motion: reduce)");
    expect([...CONTACT_ASSETS]).toEqual(
      expect.arrayContaining(["/contact/minty-cat.webp", "/contact/minty-cat-animated.webp"]),
    );
  });

  it("opens a pop-up with a greeting and Talk to Minty, which Escape closes back onto the cat", async () => {
    show();
    const button = await cat();
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu");
    expect(menu).toHaveClass("animate-minty-rise");
    expect(within(menu).getByText("Hi! How can I help?")).toBeInTheDocument();
    const talk = within(menu).getByRole("menuitem", { name: "Talk to Minty" });
    expect(talk).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("lists the page's actions first, moves between them with the arrows, and runs the one picked", async () => {
    const create = vi.fn();
    show({ actions: [{ id: "create", label: "Create entity", icon: "add", onSelect: create }] });
    await userEvent.click(await cat());
    const items = screen.getAllByRole("menuitem");
    // the close (Tuck Minty away) is last, so the first line still takes focus
    expect(items.map((i) => i.textContent || i.getAttribute("aria-label"))).toEqual([
      "Create entity",
      "Talk to Minty",
      "Book a call",
      "FAQ",
      "Tuck Minty away",
    ]);
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[2]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[3]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[4]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[0]).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    expect(create).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

/** Open the cat's pop-up and press its close, which tucks the cat away. */
async function tuckAway() {
  await userEvent.click(await cat());
  await userEvent.click(screen.getByRole("menuitem", { name: "Tuck Minty away" }));
}

/** jsdom lays nothing out: make `el` report a content height and a visible height. */
function stubHeights(el: HTMLElement, scrollHeight: number, clientHeight?: number) {
  Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => scrollHeight });
  if (clientHeight !== undefined) {
    Object.defineProperty(el, "clientHeight", { configurable: true, get: () => clientHeight });
  }
}

describe("tucking the cat away", () => {
  const tab = () => screen.findByRole("button", { name: "Bring Minty back" });
  const clearance = () => document.body.querySelector("[data-minty-cat-clearance]");
  const html = document.documentElement;

  beforeEach(() => {
    // a page taller than the screen, unless a test says otherwise
    stubHeights(html, window.innerHeight + 600);
    return () => {
      delete (html as { scrollHeight?: number }).scrollHeight;
    };
  });

  it("leaves room for itself at the end of a page that scrolls, as tall as the cat", async () => {
    show();
    await cat();
    await waitFor(() => expect(clearance()).not.toBeNull());
    const room = clearance()!;
    expect(room.parentElement).toBe(document.body);
    expect(room).toHaveAttribute("aria-hidden", "true");
    expect(room.className).toContain(
      "h-[calc(6rem_+_max(1.5rem,env(safe-area-inset-bottom))_+_0.5rem)]",
    );
    expect(room.className).toContain("sm:h-[calc(7rem_+_");
  });

  it("leaves no room on a page that fits the screen (one that scrolls inside itself)", async () => {
    stubHeights(html, window.innerHeight);
    show();
    await cat();
    await new Promise((r) => setTimeout(r, 50));
    expect(clearance()).toBeNull();
  });

  it("leaves the room inside the app's scroll wrapper, measured by the wrapper when it scrolls", async () => {
    stubHeights(html, window.innerHeight);
    const scroller = document.createElement("div");
    scroller.id = "app-scroll-root";
    scroller.style.overflowY = "auto";
    stubHeights(scroller, 2000, 700);
    document.body.appendChild(scroller);
    try {
      show();
      await cat();
      await waitFor(() => expect(clearance()).not.toBeNull());
      const room = clearance()!;
      expect(room.parentElement).toBe(scroller);
    } finally {
      scroller.remove();
    }
  });

  it("draws no room for a page that hides the cat", async () => {
    show({ hidden: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(clearance()).toBeNull();
  });

  it("tucks away to a round tab on the cat's own spot, focused, with a smaller room - and the tab brings it back", async () => {
    show();
    await tuckAway();
    const edge = await tab();
    expect(edge).toHaveFocus();
    // the thinking cat (owner, 2026-11-11), mirrored on the right edge so its "?" faces the page
    expect(edge.querySelector("img")).toHaveAttribute("src", "/contact/minty-tab-right.webp");
    // drawn whole inside the tab, never pushed past the screen's edge: its "?" sits at the right
    expect(edge.querySelector("img")!.getAttribute("class")).not.toMatch(/translate-x/);
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
    // on the old "+" spot, never on the screen's edge (owner, 2026-12-08)
    expect(edge.className).toContain(SPOT);
    expect(edge.className).toContain("rounded-full");
    expect(edge.className).not.toMatch(/(^|\s)right-0(\s|$)|rounded-l-2xl|border-r-0/);
    await waitFor(() => expect(clearance()!.className).toContain("h-[calc(3.5rem_+_"));
    expect(localStorage.getItem(TUCKED_KEY)).toBe("1");

    // bringing it back opens its pop-up too (owner, 2026-11-11), the first line focused
    await userEvent.click(edge);
    await cat();
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Talk to Minty" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Bring Minty back" })).toBeNull();
    expect(localStorage.getItem(TUCKED_KEY)).toBe("0");
  });

  it("starts tucked in a browser that has never brought it out (owner, 2026-11-11)", async () => {
    localStorage.clear();
    show();
    expect(await tab()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
    await userEvent.click(await tab());
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    expect(localStorage.getItem(TUCKED_KEY)).toBe("0");
  });

  it("starts tucked when this browser cannot read storage", async () => {
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    try {
      show();
      expect(await tab()).toBeInTheDocument();
    } finally {
      read.mockRestore();
    }
  });

  it("stays tucked on the next page of this browser", async () => {
    localStorage.setItem(TUCKED_KEY, "1");
    show();
    expect(await tab()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
  });

  it("is the pop-up's close, shown with the pop-up only - Escape still just closes the pop-up", async () => {
    show();
    const button = await cat();
    expect(screen.queryByRole("menuitem", { name: "Tuck Minty away" })).toBeNull();
    await userEvent.click(button);
    const close = within(screen.getByRole("menu")).getByRole("menuitem", {
      name: "Tuck Minty away",
    });
    expect(close).toHaveAttribute("title", "Tuck Minty away");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Bring Minty back" })).toBeNull();
  });

  it("still tucks when this browser refuses to save it, for this page only", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const save = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    show();
    await tuckAway();
    expect(await tab()).toBeInTheDocument();
    expect(error).toHaveBeenCalledWith(
      "[contact] the cat's tucked state was not saved",
      expect.any(Error),
    );
    save.mockRestore();
    error.mockRestore();
  });

  it("puts the tab beside the 280px rail when the sidebar has one", async () => {
    localStorage.setItem(TUCKED_KEY, "1");
    render(
      <SidebarProvider look="v2" rail>
        <ContactLauncher send={send} notify={notify} />
      </SidebarProvider>,
    );
    expect((await tab()).className).toContain("xl:right-[calc(280px+2.5rem)]");
  });
});

describe("the cat's place (owner, 2026-12-08)", () => {
  /** The fixed box that holds the cat (its pop-up opens out of it). */
  const box = async () => (await cat()).parentElement!;

  it("sits on the spot the entity list's old + held, at the screen's bottom right", async () => {
    show();
    const held = await box();
    expect(held.className).toContain(SPOT);
    expect(held.getAttribute("style")).toBeNull();
  });

  it("sits beside the 280px rail when the sidebar has one", async () => {
    render(
      <SidebarProvider look="v2" rail>
        <ContactLauncher send={send} notify={notify} />
      </SidebarProvider>,
    );
    expect((await box()).className).toContain("xl:right-[calc(280px+2.5rem)]");
  });

  it("cannot be dragged: a press that moves leaves it where it is, remembers nothing, and still opens the pop-up", async () => {
    show();
    const button = await cat();
    expect(button.className).not.toMatch(/touch-none|cursor-grabbing/);
    fireEvent.pointerDown(button, { button: 0, pointerId: 1, clientX: 900, clientY: 700 });
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerUp(button, { pointerId: 1, clientX: 300, clientY: 200 });
    expect((await box()).getAttribute("style")).toBeNull();
    await userEvent.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(localStorage.getItem("minty-cat-place")).toBeNull();
  });

  it("ignores a place an older version remembered: the spot, the pop-up and chat on the right", async () => {
    localStorage.setItem("minty-cat-place", JSON.stringify({ right: 900, bottom: 200 }));
    show();
    expect((await box()).className).toContain(SPOT);
    await userEvent.click(await cat());
    expect(screen.getByRole("menu").className).toContain("right-0");
    await userEvent.click(screen.getByRole("menuitem", { name: "Talk to Minty" }));
    expect(chat().className).toContain("sm:right-6");
    await userEvent.keyboard("{Escape}");
    await tuckAway();
    const tabbed = await screen.findByRole("button", { name: "Bring Minty back" });
    expect(tabbed.className).toContain(SPOT);
    expect(tabbed.getAttribute("style")).toBeNull();
  });

  it("offers no Move line", async () => {
    show();
    await userEvent.click(await cat());
    expect(screen.queryByRole("menuitem", { name: /Move Minty/ })).toBeNull();
  });
});

const CREATE: ContactAction[] = [
  { id: "create", label: "Create entity", icon: "add", href: "/entity/create" },
];

function PageWithCreate() {
  useContactActions(CREATE);
  return <p>The entity list</p>;
}

describe("a page's own lines", () => {
  it("appear while the page is mounted, as a link, and go when it unmounts", async () => {
    const view = render(
      <SidebarProvider look="classic">
        <PageWithCreate />
        <ContactLauncher send={send} notify={notify} />
      </SidebarProvider>,
    );
    await userEvent.click(await cat());
    const create = screen.getByRole("menuitem", { name: "Create entity" });
    expect(create.tagName).toBe("A");
    expect(create).toHaveAttribute("href", "/entity/create");
    expect(
      screen.getAllByRole("menuitem").map((i) => i.textContent || i.getAttribute("aria-label")),
    ).toEqual(["Create entity", "Talk to Minty", "Book a call", "FAQ", "Tuck Minty away"]);

    view.rerender(
      <SidebarProvider look="classic">
        <ContactLauncher send={send} notify={notify} />
      </SidebarProvider>,
    );
    expect(screen.queryByRole("menuitem", { name: "Create entity" })).toBeNull();
  });
});

const TIP = "Count the cash in your petty cash box at the start of that day and enter it here.";

function PageWithTip() {
  useContactTip(TIP);
  return <p>Opening Balance</p>;
}

function showWithTip(withTip = true) {
  return render(
    <SidebarProvider look="classic">
      {withTip ? <PageWithTip /> : null}
      <ContactLauncher send={send} notify={notify} />
    </SidebarProvider>,
  );
}

const bubble = () => screen.queryByRole("note", { name: "Minty says" });

describe("a page's tip, said by Minty (user, 2026-12-21)", () => {
  it("is open on arrival beside the cat, with no close of its own", async () => {
    showWithTip();
    await cat();
    expect(bubble()).toHaveTextContent(TIP);
    expect(within(bubble()!).queryByRole("button")).toBeNull();
  });

  it("points at the tab when the cat is tucked, and the cat stays tucked", async () => {
    localStorage.setItem(TUCKED_KEY, "1");
    showWithTip();
    await screen.findByRole("button", { name: "Bring Minty back" });
    expect(bubble()).toHaveTextContent(TIP);
    expect(screen.queryByRole("button", { name: "Talk to Minty" })).toBeNull();
  });

  it("gives way to the usual pop-up when the cat is pressed, and comes back when it closes", async () => {
    showWithTip();
    await userEvent.click(await cat());
    expect(screen.getByRole("menu", { name: "Minty" })).toBeInTheDocument();
    expect(bubble()).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(bubble()).toHaveTextContent(TIP);
  });

  it("the tab brings the cat out with the usual pop-up, in the tip's place", async () => {
    localStorage.setItem(TUCKED_KEY, "1");
    showWithTip();
    await userEvent.click(await screen.findByRole("button", { name: "Bring Minty back" }));
    expect(screen.getByRole("menu", { name: "Minty" })).toBeInTheDocument();
    expect(bubble()).toBeNull();
  });

  it("hides while the chat is open", async () => {
    showWithTip();
    await openChat();
    expect(bubble()).toBeNull();
  });

  it("goes when the page that said it unmounts, and no page means no bubble", async () => {
    const view = showWithTip();
    await cat();
    expect(bubble()).not.toBeNull();
    view.rerender(
      <SidebarProvider look="classic">
        <ContactLauncher send={send} notify={notify} />
      </SidebarProvider>,
    );
    expect(bubble()).toBeNull();
  });
});

describe("the chat", () => {
  beforeEach(() => {
    show();
  });

  it("opens straight on Contact Support - no main topics, no way back to them (user, 2026-12-08)", async () => {
    const view = await openChat();
    const log = view.getByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(
      within(log).getByText("Hi Olive! I'll take a few details so the team can reply."),
    ).toBeInTheDocument();
    expect(view.queryByRole("group", { name: "Main topics" })).toBeNull();
    expect(view.queryByRole("button", { name: "Contact Support" })).toBeNull();
    expect(view.queryByRole("button", { name: "Back to topics" })).toBeNull();
  });

  it("heads the chat with the headset cat, round, from the app's public/", async () => {
    const view = await openChat();
    const avatar = within(view.getByRole("banner")).getByRole("presentation");
    expect(avatar).toHaveAttribute("src", "/contact/minty-support.webp");
    expect(avatar).toHaveClass("rounded-full");
    expect([...CONTACT_ASSETS]).toContain("/contact/minty-support.webp");
  });

  it("asks for the name first", async () => {
    const view = await openSupport();
    expect(view.getByText("Contact Support", { selector: "header p" })).toBeInTheDocument();
    expect(view.getByText("First, what's your name?")).toBeInTheDocument();
    expect(view.getByLabelText("Your name")).toHaveFocus();
    // the app knows the name: one tap answers it
    expect(view.getByRole("button", { name: "Olive Vine" })).toBeInTheDocument();
  });

  it("asks name, email, company, topic and message in turn, then reviews and sends them", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    const view = await openSupport();

    await userEvent.click(view.getByRole("button", { name: "Olive Vine" }));
    expect(view.getByText("Thanks, Olive! What email should we reply to?")).toBeInTheDocument();
    expect(view.getByLabelText("Your email")).toHaveFocus();
    // the account's email is a one-tap answer, as the name was
    await userEvent.click(view.getByRole("button", { name: "olive@test.com" }));

    expect(view.getByText("Which entity is this about?")).toBeInTheDocument();
    await userEvent.click(view.getByRole("button", { name: "Company A Limited" }));

    expect(view.getByText("What do you need help with?")).toBeInTheDocument();
    const topics = within(view.getByRole("log")).getByRole("group", { name: "Topics" });
    const rows = within(topics).getAllByRole("button");
    expect(rows.map((r) => r.textContent)).toEqual([...TOPICS]);
    expect(topics).toHaveClass("grid-cols-2");
    expect(rows[0]).toHaveFocus();
    await userEvent.click(within(topics).getByRole("button", { name: "Technical issue" }));

    expect(view.getByText("Tell me a little more. What's happening?")).toBeInTheDocument();
    await answer(view, "Your message", "My report won't open.");

    expect(
      view.getByText("Here's what I'll send. Change anything before it goes."),
    ).toBeInTheDocument();
    expect(reviewValue(view, "Name")).toBe("Olive Vine");
    expect(reviewValue(view, "Email")).toBe("olive@test.com");
    expect(reviewValue(view, "Entity")).toBe("Company A Limited");
    expect(reviewValue(view, "Topic")).toBe("Technical issue");
    expect(reviewValue(view, "Message")).toBe("My report won't open.");
    const sendButton = view.getByRole("button", { name: "Send" });
    expect(sendButton).toHaveFocus();
    expect(send).not.toHaveBeenCalled();

    await userEvent.click(sendButton);
    expect(send).toHaveBeenCalledWith({
      name: "Olive Vine",
      email: "olive@test.com",
      company: "Company A Limited",
      topic: "Technical issue",
      message: "My report won't open.",
      files: [],
      app: "minty-web",
      entity: "e-company-a",
    });
    expect(
      await view.findByText(/Sent! We'll reply to olive@test.com, usually within one business day/),
    ).toBeInTheDocument();
    expect(notify).toHaveBeenCalledWith("Message sent. We'll reply by email.", "success");
    expect(view.getByRole("button", { name: "Ask something else" })).toHaveFocus();
    expect(view.queryByRole("button", { name: /^Edit / })).toBeNull();
  });

  it("checks the email as it is typed, when it is left, and when it is sent", async () => {
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    const box = view.getByLabelText("Your email");

    // a non-English character: dropped at once, and the hint says why
    await userEvent.type(box, "올리브");
    expect(box).toHaveValue("");
    expect(
      view.getByText("Email can only contain English letters, numbers and symbols."),
    ).toBeInTheDocument();

    // half typed: nothing yet while typing, "unfinished" once the box is left
    await userEvent.type(box, "olive@");
    expect(view.queryByText(/looks unfinished/)).toBeNull();
    await userEvent.tab();
    expect(
      view.getByText("This email looks unfinished. Check it reads like name@business.com."),
    ).toBeInTheDocument();
    expect(box).toHaveAttribute("aria-invalid", "true");

    // refused on send, and the question stays
    await userEvent.click(view.getByRole("button", { name: "Send answer" }));
    expect(view.getByText(/looks unfinished/)).toBeInTheDocument();
    expect(view.getByLabelText("Your email")).toBeInTheDocument();

    // markup is not an address either (Flask's rule)
    await answer(view, "Your email", "<svg>@x.co");
    expect(view.getByText(/looks unfinished/)).toBeInTheDocument();

    await answer(view, "Your email", "olive@test.com");
    expect(view.getByText("Which entity is this about?")).toBeInTheDocument();
  });

  it("refuses an empty answer with its sentence, and says at once when one is too long", async () => {
    const view = await openSupport();
    await userEvent.click(view.getByRole("button", { name: "Send answer" }));
    expect(
      view.getByText("Your name is still empty. Add your name to continue."),
    ).toBeInTheDocument();
    expect(view.getByLabelText("Your name")).toHaveFocus();

    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await userEvent.click(view.getByLabelText("Your entity"));
    await userEvent.paste("x".repeat(151));
    expect(
      view.getByText("The entity is over 150 characters. Shorten it to 150 or fewer."),
    ).toBeInTheDocument();

    await answer(view, "Your entity", "Olive Tree Cafe");
    await userEvent.click(view.getByRole("button", { name: "Something else" }));
    await userEvent.click(view.getByLabelText("Your message"));
    await userEvent.paste("x".repeat(MESSAGE_MAX + 1));
    expect(
      view.getByText("The message is over 5,000 characters. Shorten it to 5,000 or fewer."),
    ).toBeInTheDocument();
    expect(view.getByText("5,001 / 5,000")).toBeInTheDocument();
  });

  it("lets any answer be edited from the review, then comes straight back to it", async () => {
    const view = await toReview();

    await userEvent.click(view.getByRole("button", { name: "Edit email" }));
    expect(view.getByText("Sure. What should the email be?")).toBeInTheDocument();
    const box = view.getByLabelText("Your email");
    expect(box).toHaveValue("olive@test.com");
    expect(box).toHaveFocus();
    await answer(view, "Your email", "help@olivetree.test");
    expect(reviewValue(view, "Email")).toBe("help@olivetree.test");

    await userEvent.click(view.getByRole("button", { name: "Edit topic" }));
    expect(view.getByText("Sure. Which topic fits best?")).toBeInTheDocument();
    await userEvent.click(view.getByRole("button", { name: "Billing & pricing" }));
    expect(reviewValue(view, "Topic")).toBe("Billing & pricing");

    await userEvent.click(view.getByRole("button", { name: "Edit message" }));
    await answer(view, "Your message", "It's the invoice.");
    expect(reviewValue(view, "Message")).toBe("It's the invoice.");
    expect(view.getByRole("button", { name: "Send" })).toHaveFocus();
  });

  it("sends no company id when the page has none", async () => {
    host.setEntity("");
    send.mockResolvedValue({});
    const view = await toReview();
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0][0]).not.toHaveProperty("entity");
  });

  it("offers Change topic under the message question, back to the topics with the message and files kept (user, 2026-12-08)", async () => {
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await answer(view, "Your entity", "Olive Tree Cafe");
    expect(view.queryByRole("button", { name: "Change topic" })).toBeNull();
    await userEvent.click(view.getByRole("button", { name: "Technical issue" }));
    await userEvent.type(view.getByLabelText("Your message"), "Half a thought");
    fireEvent.change(chat().querySelector<HTMLInputElement>('input[type="file"]')!, {
      target: { files: [new File(["x"], "error.png", { type: "image/png" })] },
    });

    await userEvent.click(view.getByRole("button", { name: "Change topic" }));
    expect(view.getByText("What do you need help with?")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Getting started" })).toHaveFocus();
    expect(view.getByRole("button", { name: "Technical issue" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(view.getByRole("button", { name: "Billing & pricing" }));

    expect(view.getByLabelText("Your message")).toHaveValue("Half a thought");
    expect(view.getByRole("list", { name: "Attached files" })).toHaveTextContent("error.png");
    expect(within(view.getByRole("log")).getByText("Billing & pricing")).toBeInTheDocument();
  });

  it("starts over in place after a send, with Ask something else", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    const view = await toReview("First question");
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await userEvent.click(await view.findByRole("button", { name: "Ask something else" }));
    expect(view.queryByText("First question")).toBeNull();
    expect(view.getByLabelText("Your name")).toHaveFocus();
  });

  it("shows a refusal as Minty's line with Try again - the answers still editable - and sends again", async () => {
    send.mockRejectedValueOnce(
      new Error("That's a lot of messages in one hour. Try again later, or email us."),
    );
    send.mockResolvedValueOnce({ reply_to: "olive@test.com" });
    const view = await toReview();
    await userEvent.click(view.getByRole("button", { name: "Send" }));

    expect(
      await view.findByText("That's a lot of messages in one hour. Try again later, or email us."),
    ).toBeInTheDocument();
    const retry = view.getByRole("button", { name: "Try again" });
    expect(retry).toHaveFocus();
    expect(view.getByRole("button", { name: "Edit email" })).toBeInTheDocument();
    expect(notify).not.toHaveBeenCalled();

    await userEvent.click(retry);
    expect(await view.findByText(/Sent!/)).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("takes the sentence from a plain { message } refusal too", async () => {
    send.mockRejectedValue({ status: 403, message: "You don't have access to that entity." });
    const view = await toReview();
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    expect(await view.findByText("You don't have access to that entity.")).toBeInTheDocument();
  });

  it("falls back to its own sentence when the error has none", async () => {
    send.mockRejectedValue(new Error(""));
    const view = await toReview();
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    expect(
      await view.findByText("We couldn't send your message just now. Try again in a moment."),
    ).toBeInTheDocument();
  });

  it("keeps the conversation through a close, and starts fresh after a send", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    let view = await toReview("Keep me");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await cat()).toHaveFocus();

    view = await openChat();
    expect(reviewValue(view, "Message")).toBe("Keep me");
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await view.findByText(/Sent!/);
    await userEvent.click(view.getByRole("button", { name: "Close" }));

    view = await openChat();
    expect(view.queryByText("Keep me")).toBeNull();
    expect(view.getByText("First, what's your name?")).toBeInTheDocument();
  });

  it("moves, unless motion is reduced: the window rises, lines pop in, the cat hops when sent", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    const view = await toReview();
    expect(chat()).toHaveClass("animate-minty-rise", "motion-reduce:animate-none");
    expect(view.getByText("First, what's your name?")).toHaveClass(
      "animate-minty-pop",
      "motion-reduce:animate-none",
    );
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await view.findByText(/Sent!/);
    const hop = (await cat()).querySelector("span")!;
    expect(hop).toHaveClass("animate-minty-hop", "motion-reduce:animate-none");
  });
});

describe("Book a call (user, 2026-12-11)", () => {
  it("sits under Talk to Minty and opens minty-www's Bookings page in a new tab", async () => {
    show();
    await userEvent.click(await cat());
    const lines = screen
      .getAllByRole("menuitem")
      .map((item) => item.textContent)
      .filter(Boolean);
    expect(lines.indexOf("Book a call")).toBe(lines.indexOf("Talk to Minty") + 1);
    const book = screen.getByRole("menuitem", { name: "Book a call" });
    expect(book.tagName).toBe("A");
    expect(book).toHaveAttribute("href", BOOKING_URL);
    expect(BOOKING_URL).toBe(
      "https://bookings.cloud.microsoft/book/DailyMintyLimited@oliveandvinehk.com/",
    );
    expect(book).toHaveAttribute("target", "_blank");
    expect(book).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("closes the pop-up when picked", async () => {
    show();
    await userEvent.click(await cat());
    const book = screen.getByRole("menuitem", { name: "Book a call" });
    book.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(book);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("the FAQ (user, 2026-12-08)", () => {
  const groupsIn = (view: View) =>
    view.getAllByRole("heading", { level: 3 }).map((h: HTMLElement) => h.textContent);
  const questionsOf = (group: FaqGroup) =>
    FAQ.filter((item) => item.group === group).map((item) => item.question);

  async function openFaq() {
    await userEvent.click(await cat());
    await userEvent.click(screen.getByRole("menuitem", { name: "FAQ" }));
    return within(screen.getByRole("dialog", { name: "Talk to Minty" }));
  }

  it("is the line after Talk to Minty in the pop-up", async () => {
    show();
    await userEvent.click(await cat());
    const lines = screen
      .getAllByRole("menuitem")
      .map((item) => item.textContent)
      .filter(Boolean);
    expect(lines.slice(-3)).toEqual(["Talk to Minty", "Book a call", "FAQ"]);
  });

  it("opens in Minty's window, grouped, the first question focused", async () => {
    show();
    const view = await openFaq();
    expect(view.getByText("FAQ", { selector: "header p" })).toBeInTheDocument();
    expect(groupsIn(view)).toEqual(FAQ_GROUPS.map((g) => g.title));
    const first = view.getByRole("button", { name: questionsOf(FAQ_GROUPS[0].id)[0] });
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("aria-expanded", "false");
  });

  it("opens one answer at a time", async () => {
    show();
    const view = await openFaq();
    const [a, b] = FAQ.slice(0, 2);
    const qa = view.getByRole("button", { name: a.question });
    const qb = view.getByRole("button", { name: b.question });
    await userEvent.click(qa);
    expect(qa).toHaveAttribute("aria-expanded", "true");
    const answer = document.getElementById(qa.getAttribute("aria-controls")!)!;
    const firstText = a.body[0];
    if (firstText.type === "p") expect(answer).toHaveTextContent(firstText.text);
    await userEvent.click(qb);
    expect(qa).toHaveAttribute("aria-expanded", "false");
    expect(qb).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(qb);
    expect(qb).toHaveAttribute("aria-expanded", "false");
  });

  it("puts the app's own group first: Payment Request in Payment Request", async () => {
    host = installFakeHost({ app: "minty-payment-request-web" });
    host.setToken("t1");
    show();
    const view = await openFaq();
    expect(groupsIn(view)[0]).toBe(FAQ_GROUPS.find((g) => g.id === "payment-request")!.title);
  });

  it("switches to the chat from Still need help, and Escape closes onto the cat", async () => {
    show();
    const view = await openFaq();
    expect(view.getByText("Still need help?")).toBeInTheDocument();
    await userEvent.click(view.getByRole("button", { name: "Talk to Minty" }));
    const support = within(chat());
    expect(support.getByText("First, what's your name?")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await cat()).toHaveFocus();
  });
});

describe("attaching files (user, 2026-12-04)", () => {
  beforeEach(() => {
    show();
  });

  const file = (name: string, size = 1024, type = "") => {
    const f = new File(["x"], name, { type });
    Object.defineProperty(f, "size", { value: size });
    return f;
  };
  const picker = () => chat().querySelector<HTMLInputElement>('input[type="file"]')!;
  const attach = (files: File[]) => fireEvent.change(picker(), { target: { files } });
  const attached = (view: View) =>
    within(view.getByRole("list", { name: "Attached files" }))
      .getAllByRole("listitem")
      .map((li) => li.textContent);

  async function toMessage() {
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await answer(view, "Your entity", "Olive Tree Cafe");
    await userEvent.click(view.getByRole("button", { name: "Technical issue" }));
    return view;
  }

  it("offers a paperclip on the message question only, opening a picker for several files of the allowed kinds", async () => {
    const view = await openSupport();
    expect(view.queryByRole("button", { name: "Attach files" })).toBeNull();
    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await answer(view, "Your entity", "Olive Tree Cafe");
    await userEvent.click(view.getByRole("button", { name: "Technical issue" }));

    const clip = view.getByRole("button", { name: "Attach files" });
    expect(clip).toHaveClass("size-11");
    expect(picker()).toHaveAttribute("multiple");
    expect(picker().accept).toBe(".jpg,.jpeg,.png,.webp,.heic,.heif,.pdf,.xlsx,.xls,.csv,.docx");
    const opened = vi.spyOn(picker(), "click");
    await userEvent.click(clip);
    expect(opened).toHaveBeenCalled();
  });

  it("lists the files picked with their sizes, adds a second pick to the first, and removes one", async () => {
    const view = await toMessage();
    attach([file("error.png", 2048), file("report.pdf", 3 * 1024 * 1024)]);
    expect(attached(view)).toEqual([
      expect.stringContaining("error.png"),
      expect.stringContaining("report.pdf"),
    ]);
    expect(attached(view)[1]).toContain("3.0 MB");
    attach([file("export.xlsx")]);
    expect(attached(view)).toHaveLength(3);
    expect(view.getByText("3 / 5 files")).toBeInTheDocument();

    await userEvent.click(view.getByRole("button", { name: "Remove report.pdf" }));
    expect(attached(view)).toEqual([
      expect.stringContaining("error.png"),
      expect.stringContaining("export.xlsx"),
    ]);
  });

  describe("previewing an attached file (user, 2026-12-08)", () => {
    let made: string[];
    let revoked: string[];
    beforeEach(() => {
      made = [];
      revoked = [];
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: (f: File) => {
          const url = `blob:test/${f.name}/${made.length}`;
          made.push(url);
          return url;
        },
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: (url: string) => revoked.push(url),
      });
    });
    const preview = () => screen.getByRole("dialog", { name: /^Preview of / });

    it("opens a full-screen preview of a photo from its chip, and Close gives the focus back to the chip", async () => {
      const view = await toMessage();
      attach([file("error.png", 143 * 1024, "image/png")]);
      const chip = view.getByRole("button", { name: "Preview error.png" });
      await userEvent.click(chip);

      expect(preview()).toHaveAttribute("aria-modal", "true");
      const img = within(preview()).getByRole("img", { name: "error.png" });
      expect(img).toHaveAttribute("src", made[0]);
      expect(within(preview()).getByText("143.0 KB")).toBeInTheDocument();
      const close = within(preview()).getByRole("button", { name: "Close preview" });
      expect(close).toHaveFocus();

      await userEvent.click(close);
      expect(screen.queryByRole("dialog", { name: /^Preview of / })).toBeNull();
      expect(revoked).toEqual(made);
      expect(chip).toHaveFocus();
      // the chat and its file are untouched
      expect(chat()).toBeInTheDocument();
      expect(attached(view)).toHaveLength(1);
    });

    it("closes on Escape without closing the chat", async () => {
      const view = await toMessage();
      attach([file("error.png", 2048, "image/png")]);
      await userEvent.click(view.getByRole("button", { name: "Preview error.png" }));
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("dialog", { name: /^Preview of / })).toBeNull();
      expect(chat()).toBeInTheDocument();
    });

    it("draws a photo picked with no type by its name, and a PDF through the shared pdf.js viewer", async () => {
      const view = await toMessage();
      attach([file("scan.JPG", 2048), file("report.pdf", 3 * 1024 * 1024)]);
      await userEvent.click(view.getByRole("button", { name: "Preview scan.JPG" }));
      expect(within(preview()).getByRole("img", { name: "scan.JPG" })).toBeInTheDocument();
      await userEvent.keyboard("{Escape}");

      await userEvent.click(view.getByRole("button", { name: "Preview report.pdf" }));
      expect(within(preview()).queryByRole("img")).toBeNull();
      const pdf = await within(preview()).findByTestId("pdf-viewer");
      expect(pdf).toHaveAttribute("data-src", made[1]);
      expect(pdf).toHaveTextContent("report.pdf");
    });

    it("keeps a spreadsheet, CSV or Word file attachment only - no preview on its chip", async () => {
      const view = await toMessage();
      attach([file("export.xlsx"), file("list.csv"), file("letter.docx")]);
      expect(attached(view)).toHaveLength(3);
      expect(view.queryByRole("button", { name: /^Preview / })).toBeNull();
      expect(view.getByRole("button", { name: "Remove export.xlsx" })).toBeInTheDocument();
    });

    it("says so when the browser cannot draw the photo (an iPhone HEIC outside Safari)", async () => {
      const view = await toMessage();
      attach([file("IMG_0001.HEIC", 2048)]);
      await userEvent.click(view.getByRole("button", { name: "Preview IMG_0001.HEIC" }));
      fireEvent.error(within(preview()).getByRole("img", { name: "IMG_0001.HEIC" }));
      expect(
        within(preview()).getByText("This photo can't be shown here. It will still be sent."),
      ).toBeInTheDocument();
    });

    it("keeps Remove as its own control on the chip", async () => {
      const view = await toMessage();
      attach([file("a.png", 2048, "image/png")]);
      await userEvent.click(view.getByRole("button", { name: "Remove a.png" }));
      expect(screen.queryByRole("dialog", { name: /^Preview of / })).toBeNull();
      expect(view.queryByRole("list", { name: "Attached files" })).toBeNull();
    });
  });

  describe("pasting a screenshot into the message box (user, 2026-12-08)", () => {
    const paste = (files: File[], text = "") =>
      fireEvent.paste(chat().querySelector("textarea")!, {
        clipboardData: { files, getData: (t: string) => (t === "text/plain" ? text : "") },
      });

    it("attaches it as a numbered 'Pasted image', after the files already there", async () => {
      const view = await toMessage();
      attach([file("error.png")]);
      paste([file("image.png", 2048, "image/png")]);
      paste([file("image.png", 4096, "image/png")]);
      expect(attached(view)).toEqual([
        expect.stringContaining("error.png"),
        expect.stringContaining("Pasted image 1.png"),
        expect.stringContaining("Pasted image 2.png"),
      ]);
      expect(view.getByRole("button", { name: "Preview Pasted image 2.png" })).toBeInTheDocument();
      // numbered on from the highest, so a removed one is never named twice
      await userEvent.click(view.getByRole("button", { name: "Remove Pasted image 1.png" }));
      paste([file("image.png", 2048, "image/png")]);
      expect(attached(view)[2]).toContain("Pasted image 3.png");
    });

    it("keeps the limits of a pick", async () => {
      const view = await toMessage();
      // a real 11 MB file: the pasted one is renamed, which copies its bytes, not a faked size
      paste([new File([new Uint8Array(11 * 1024 * 1024)], "image.png", { type: "image/png" })]);
      expect(
        view.getByText("These files are over 10 MB together. Remove one or attach smaller files."),
      ).toBeInTheDocument();
      expect(view.queryByRole("list", { name: "Attached files" })).toBeNull();
    });

    it("leaves a paste that carries text to the box (cells copied with a picture of themselves)", async () => {
      const view = await toMessage();
      paste([file("image.png", 2048, "image/png")], "A1	B1");
      expect(view.queryByRole("list", { name: "Attached files" })).toBeNull();
    });
  });

  it("refuses a pick past five files, past 10 MB together, of another kind, or empty - keeping what was there", async () => {
    const view = await toMessage();
    attach([file("a.png")]);

    attach(["b", "c", "d", "e", "f"].map((n) => file(`${n}.png`)));
    expect(view.getByText("That's more than 5 files. Attach 5 or fewer.")).toBeInTheDocument();
    expect(attached(view)).toHaveLength(1);

    attach([file("big.pdf", 10 * 1024 * 1024)]);
    expect(
      view.getByText("These files are over 10 MB together. Remove one or attach smaller files."),
    ).toBeInTheDocument();

    attach([file("setup.exe")]);
    expect(
      view.getByText(
        "setup.exe can't be attached. Attach photos, PDFs, spreadsheets, CSV or Word files.",
      ),
    ).toBeInTheDocument();

    attach([file("blank.csv", 0)]);
    expect(view.getByText("blank.csv is empty. Attach the file again.")).toBeInTheDocument();
    expect(attached(view)).toHaveLength(1);

    // a good pick clears the sentence
    attach([file("b.jpg")]);
    expect(view.queryByText(/is empty/)).toBeNull();
    expect(attached(view)).toHaveLength(2);
  });

  it("shows the files under the message, reviews them with their own Edit, and sends them", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    const view = await toMessage();
    const png = file("error.png");
    const pdf = file("report.pdf");
    attach([png, pdf]);
    await answer(view, "Your message", "See attached.");

    expect(view.getByText("Attached: error.png, report.pdf")).toBeInTheDocument();
    expect(reviewValue(view, "Files")).toBe("error.png\nreport.pdf");

    await userEvent.click(view.getByRole("button", { name: "Edit files" }));
    expect(view.getByLabelText("Your message")).toHaveValue("See attached.");
    await userEvent.click(view.getByRole("button", { name: "Remove error.png" }));
    await userEvent.click(view.getByRole("button", { name: "Save answer" }));
    expect(reviewValue(view, "Files")).toBe("report.pdf");

    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0][0].files).toEqual([pdf]);
  });

  it("reviews None when nothing is attached, and starts the next chat with no files", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    let view = await toMessage();
    attach([file("error.png")]);
    await answer(view, "Your message", "First");
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await userEvent.click(await view.findByRole("button", { name: "Ask something else" }));

    view = within(chat());
    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await answer(view, "Your entity", "Olive Tree Cafe");
    await userEvent.click(view.getByRole("button", { name: "Technical issue" }));
    expect(view.queryByRole("list", { name: "Attached files" })).toBeNull();
    await answer(view, "Your message", "Second");
    expect(reviewValue(view, "Files")).toBe("None");
  });
});

describe("contactFormData", () => {
  it("puts every answer in a form, each file as a files part, and the company only when there is one", () => {
    const a = new File(["a"], "a.png");
    const b = new File(["b"], "b.pdf");
    const form = contactFormData({
      name: "Olive Vine",
      email: "olive@test.com",
      company: "Olive Tree Cafe",
      topic: "Technical issue",
      message: "Hi",
      files: [a, b],
      app: "minty-web",
      entity: "e-1",
    });
    expect(form.get("name")).toBe("Olive Vine");
    expect(form.get("email")).toBe("olive@test.com");
    expect(form.get("company")).toBe("Olive Tree Cafe");
    expect(form.get("topic")).toBe("Technical issue");
    expect(form.get("message")).toBe("Hi");
    expect(form.get("app")).toBe("minty-web");
    expect(form.get("entity")).toBe("e-1");
    expect(form.getAll("files").map((f) => (f as File).name)).toEqual(["a.png", "b.pdf"]);

    const none = contactFormData({
      name: "O",
      email: "o@x.com",
      company: "C",
      topic: "Something else",
      message: "m",
      files: [],
      app: "minty-web",
    });
    expect(none.has("entity")).toBe(false);
    expect(none.getAll("files")).toEqual([]);
  });
});

describe("without the viewer's email", () => {
  // like the company: offered only when the app knows it (onboarding's hand-off carries none)
  it("offers no email to tap when the app does not know it", async () => {
    _setViewerLoaderForTests(() => Promise.resolve({ name: "Olive Vine", initials: "OV" }));
    show();
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    expect(view.getByLabelText("Your email")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: /@/ })).toBeNull();
  });

  it("asks the app's loadEmail once the chat opens - never before - and offers its answer", async () => {
    _setViewerLoaderForTests(() => Promise.resolve({ name: "Olive Vine", initials: "OV" }));
    const loadEmail = vi.fn(() => Promise.resolve("olive@wizard.test"));
    render(
      <SidebarProvider look="classic">
        <ContactLauncher send={send} notify={notify} loadEmail={loadEmail} />
      </SidebarProvider>,
    );
    await cat();
    expect(loadEmail).not.toHaveBeenCalled();

    let view = await openChat();
    await answer(view, "Your name", "Olive Vine");
    expect(await view.findByRole("button", { name: "olive@wizard.test" })).toBeInTheDocument();

    // once a page: opening the chat again asks nothing new
    await userEvent.keyboard("{Escape}");
    view = await openChat();
    expect(loadEmail).toHaveBeenCalledTimes(1);
  });

  it("offers nothing, and says so on the console, when loadEmail fails", async () => {
    _setViewerLoaderForTests(() => Promise.resolve({ name: "Olive Vine", initials: "OV" }));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const loadEmail = vi.fn(() => Promise.reject(new Error("offline")));
    render(
      <SidebarProvider look="classic">
        <ContactLauncher send={send} notify={notify} loadEmail={loadEmail} />
      </SidebarProvider>,
    );
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(view.queryByRole("button", { name: /@/ })).toBeNull();
    expect(view.getByLabelText("Your email")).toBeInTheDocument();
  });

  it("does not call loadEmail when the viewer already has one", async () => {
    const loadEmail = vi.fn(() => Promise.resolve("other@x.test"));
    render(
      <SidebarProvider look="classic">
        <ContactLauncher send={send} notify={notify} loadEmail={loadEmail} />
      </SidebarProvider>,
    );
    await openSupport();
    expect(loadEmail).not.toHaveBeenCalled();
  });
});

describe.each<Look>(["classic", "v2"])("the %s look", (look) => {
  it("dresses the cat, the pop-up and the chat in its own classes", async () => {
    show({ look });
    const button = await cat();
    expect(button.className).toContain(CONTACT_LOOK[look].cat);
    await userEvent.click(button);
    expect(screen.getByRole("menu").className).toContain(CONTACT_LOOK[look].popup);
    expect(screen.getByRole("menuitem", { name: "Tuck Minty away" }).className).toContain(
      CONTACT_LOOK[look].close,
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Talk to Minty" }));
    expect(chat().className).toContain(CONTACT_LOOK[look].window);
  });
});

describe("the message, kept in this browser (auto-save, 2026-11-20)", () => {
  const jwt = (claims: object) => `x.${btoa(JSON.stringify(claims)).replace(/=+$/, "")}.y`;

  beforeEach(() => {
    host.setToken(jwt({ user_id: "u-olive", entity_id: "e-1" }));
  });

  async function toMessage() {
    const view = await openSupport();
    await answer(view, "Your name", "Olive Vine");
    await answer(view, "Your email", "olive@test.com");
    await answer(view, "Your entity", "Olive Tree Cafe");
    await userEvent.click(view.getByRole("button", { name: "Technical issue" }));
    return view;
  }

  it("puts back a message typed before the page went away, without asking", async () => {
    const first = show();
    let view = await toMessage();
    await userEvent.type(view.getByLabelText("Your message"), "The report total is wrong");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    first.unmount();

    show();
    view = await toMessage();
    await waitFor(() =>
      expect(view.getByLabelText("Your message")).toHaveValue("The report total is wrong"),
    );
    expect(view.queryByText(/unsaved changes/)).toBeNull();
    expect(view.queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("is gone once the message is sent", async () => {
    send.mockResolvedValue({ reply_to: "olive@test.com" });
    const first = show();
    const view = await toMessage();
    await answer(view, "Your message", "Please call me");
    await userEvent.click(view.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    first.unmount();
    expect(Object.keys(window.localStorage).filter((k) => k.startsWith("minty:draft:"))).toEqual(
      [],
    );
  });
});
